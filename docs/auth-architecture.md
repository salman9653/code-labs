# Authentication and account schema: initial design

`supabase/migrations` is the source of truth for the database. The organization foundation is a forward migration. Apply it to the intended development database before using the updated dashboard.

## User journey

1. A parent or student signs up with email/password or Google. Supabase Auth owns the identity, credentials, verification and session.
2. Email sign-up may require email confirmation. The app must resume onboarding after the confirmation link; it must not treat an unconfirmed response without a session as signed in. Google returns through a PKCE callback.
3. After email/password sign-up or a successful Google sign-in for an account without a profile, the form on the right side of `/signup` switches to profile setup. A short-lived cookie tied to the verified session tracks this step. A Google account with a completed profile goes straight to `/dashboard`. The old `/onboarding` URL redirects to sign-up. An unfinished email/password account can sign in and submit **Continue signup** to resume.
4. The user chooses Parent or Student. During Google onboarding, the server reads the name from the linked Google identity and saves it in `profiles.display_name`. Email/password users enter their name, as do Google users when their identity has no usable name. Students select a class and can skip the phone number. Parents provide a phone number with country code. The form saves the profile and any student record in one transaction. A repeated submission leaves the existing profile intact.
5. Completed accounts go to `/dashboard`. The server verifies the identity and checks the current Code Labs staff membership before showing teacher management. The profile role still guides onboarding and account labels.

## What an administrator can access

The migration gives existing legacy administrators a `school_admin` membership in the first-party Code Labs organization. The current teacher directory belongs to that organization. A school admin elsewhere can read staff memberships only in the school they manage. Platform access is a separate grant.

The dashboard, teacher actions, and teacher table policies use the same database permission. A revoked membership stops passing that check immediately even if the user is still signed in. The legacy profile role remains available for the old onboarding and invitation flows.

### First platform administrator

1. Use the intended development project and a dedicated account whose identity and Auth UUID the operator has verified. The account needs a completed Code Labs profile and a verified Supabase MFA factor.
2. In the database operator's SQL session, use the verified UUID to make the initial grant.

   ```sql
   select private.bootstrap_platform_admin(
     '<verified-auth-user-uuid>'::uuid,
     'Initial platform administrator for Code Labs development'
   );
   ```

3. Verify the grant and the accompanying `platform_admin.bootstrapped` event in `private.audit_events`. The bootstrap accepts one initial grant. Application accounts and the service role cannot call it. User-facing platform data will require a live session that has completed MFA (`aal2`).

The platform dashboard is at `/dashboard/platform` and authenticator setup and verification are at `/account/security`. Run `npm run test:db` to exercise the policies against PostgreSQL with synthetic Supabase Auth fixtures. This checks database authorization. Browser sign-in and MFA against the development project are separate checks.

## Database model

Supabase manages `auth.users` and password records. Application code must not store passwords.

`public.profiles`:

| Column | Purpose |
| --- | --- |
| `id` | UUID primary key and foreign key to `auth.users.id` |
| `display_name` | Required name, with length and whitespace validation |
| `role` | Legacy onboarding and account category: parent, student, teacher, coordinator or admin |
| `phone_number` | Contact number in international format. Optional for students and required for other roles. Unverified. |
| `created_at` | Creation timestamp |

The migrations enforce role, name and phone-format constraints in Postgres. Row Level Security lets users read their own profile, lets an authorized Code Labs admin read records linked to the legacy teacher directory, and limits ordinary profile inserts to the signed-in user's own parent or student role. The authenticated role has no profile UPDATE privilege. Teacher provisioning runs through the server-side invitation flow.

### Teacher invitations

- **Add teacher** inserts one row in `public.teachers`. Row Level Security restricts this legacy directory to administrators of the Code Labs organization. The row has a unique lowercase email, a stable ID, the admin who added it, a creation date, and pending name and phone. Saving a teacher record sends no email.
- **Invite** checks that membership again and asks Supabase Auth to generate an invitation link. Supabase creates an unconfirmed Auth user. The teacher row records the Auth user ID and link creation time. An email that already has a confirmed login requires separate account review.
- **Share teacher invitation** lets the administrator copy the link, open WhatsApp or an email draft, or use the device share menu when available. The link is a one-time credential for the invited account. Share it privately with the intended teacher. Supabase does not send an email for this flow.
- **Accept invitation** verifies Supabase's one-time token. The teacher chooses a password in the linked session, and the server revokes the account's other sessions. A database transaction creates the `teacher` profile, links it to the existing teacher row, and clears the pending name and phone. Postgres allows the activation session and later sessions to read that teacher profile. The invite email stays on the teacher row and the credential stays with Supabase Auth.

#### Enable invitation links

1. In Supabase **Project Settings → API Keys**, get a secret key for Code Labs. Add it as `SUPABASE_SECRET_KEY` in `.env.local` for development or in the deployment's server environment. Restart Code Labs after saving the environment variable. Keep the value out of chat, source control, and public environment variables.
2. Use `NEXT_PUBLIC_APP_URL` to choose the origin for generated links. For local testing, open the shared link on the machine running Code Labs. For external teachers, configure a deployed URL they can reach and add its `/auth/teacher-invite` URL in Supabase **Authentication → URL Configuration**.
3. Add a test teacher with an email you control that has no confirmed Auth user in Code Labs. Click **Invite**, copy the link, and open it in a separate browser profile. Accept the link and set a password. The row should change from **Link created** to **Setting up** to **Active**. The teacher can then sign in from `/login`. Creating a replacement link invalidates the previous link.

`public.students` holds learner-specific details. Each row has a stable UUID, a required `class`, a creation timestamp and two optional foreign keys to `public.profiles.id`. The row must have at least one of the two links.

| Learner | `profile_id` | `parent_profile_id` |
| --- | --- | --- |
| Independent student | Own account | `NULL` |
| Child added by a parent | `NULL` | Parent's account |
| Parent-managed child with a login | Own account | Parent's account |

The unique `profile_id` permits one learner row per login. Parent-managed rows require a learner `display_name`. Independent students can use their profile name. Deleting an account with a linked learner requires resolving the link or learner record first.

Row Level Security lets students read their own learner record and active guardians read their linked children's records. `learner_guardians` is the source of truth for guardian access. The migration copies existing parent links there. The legacy `parent_profile_id` field still accepts a parent's own ID on insert and creates the corresponding guardian record. Direct student signup still creates its profile and learner together. The guardian invitation flow will add student logins to existing learners in a later milestone.

## Safeguards and open decisions

- Real child signup remains a product and privacy decision: agree on age, parental approval, jurisdictions and account linking before opening the system to real children. Use development accounts only in the meantime.
- Confirmation and password recovery email delivery, rate limits, and redirect allowlists must be configured and verified. Never put a service-role key in the browser.
- Google requires a Google Cloud project, OAuth consent screen, web OAuth client, authorized origins and Supabase callback URI. Put the client ID and secret in Supabase's Google provider settings, not in the repository. Configure the application callback URL in Supabase's redirect allowlist.
- Restrict redirects to known local paths; test refresh, logout, existing-user login, incomplete onboarding, and unauthorized role/profile changes.
- Drizzle describes application tables and migrations; Supabase Auth's own tables are managed by Supabase. Agree on one migration authority and ensure SQL security policies are version-controlled with schema changes.
