# Authentication and account schema: initial design

`supabase/migrations` is the source of truth for the database. The organization foundation is a forward migration. Apply it to the intended development database before using the updated dashboard.

## User journey

1. A parent signs up with email/password or Google. Students use a guardian-issued invitation to activate a login linked to their learner record. Supabase Auth owns the identity, credentials, verification and session.
2. Email sign-up may require email confirmation. The app must resume onboarding after the confirmation link; it must not treat an unconfirmed response without a session as signed in. Google returns through a PKCE callback.
3. After email/password sign-up or a successful Google sign-in for an account without a profile, the form on the right side of `/signup` switches to profile setup. A short-lived cookie tied to the verified session tracks this step. A Google account with a completed profile goes straight to `/dashboard`. The old `/onboarding` URL redirects to sign-up. An unfinished email/password account can sign in and submit **Continue signup** to resume.
4. Parent onboarding saves the display name and a phone number with country code. During Google onboarding, the server reads the name from the linked Google identity when available. A repeated submission leaves the existing profile intact.
5. Completed accounts go to `/dashboard`. The server verifies the identity and checks the current Code Labs staff membership before showing teacher management. The profile role still guides onboarding and account labels.

## What an administrator can access

The migration gives existing legacy administrators a `school_admin` membership in the first-party Code Labs organization. School administrators can read staff memberships and manage invitations for the organizations they administer. Platform access is a separate grant.

Staff authorization uses active organization memberships. A revoked membership stops passing that check immediately even if the user is still signed in. Legacy teacher records still enforce the session checks for existing teachers.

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

Platform admins sign in from `/login` and complete their authenticator challenge at `/mfa` before the dashboard renders. The server and database enforce the MFA requirement. Use `/account/security` to set up the first authenticator before the bootstrap grant. Run `npm run test:db` to exercise the policies against PostgreSQL with synthetic Supabase Auth fixtures. Browser sign-in and MFA against the development project are separate checks.

### Confirmation and password recovery

Login links to `/forgot-password`. Unconfirmed users can open `/resend-confirmation` from the confirmation message. Both use the existing Supabase Auth callback and email configuration. PKCE links should be opened in the browser that requested them. A successful password recovery exchange opens `/reset-password` for that recovery session. After saving the new password, the user signs in and completes any required MFA again.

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

The migrations enforce role, name and phone-format constraints in Postgres. Row Level Security lets users read their own profile, lets an authorized Code Labs admin read records linked to the legacy teacher directory, and limits ordinary profile inserts to the signed-in user's own parent role. The authenticated role has no profile UPDATE privilege. Teacher and student provisioning use scoped invitations.

### Staff invitations

1. Open **Teachers and staff** from the school dashboard. Code Labs staff administrators use the same section in their workspace.
2. Enter the recipient’s email and choose an allowed role. The dashboard creates a shareable `/invite/[id]` link.
3. The recipient opens the link, signs in or creates an account, and verifies the invited email. Acceptance grants the role stored on the invitation for that organization. The link is single use and expires.

Issue a replacement in **Teachers and staff** for an unaccepted legacy invite. Existing teachers can continue to sign in. The retirement migration removes legacy invitation permissions while retaining teacher records and their session policies.

### Learner records
`public.students` holds learner-specific details. Each row has a stable UUID, a required `class`, a creation timestamp and two optional foreign keys to `public.profiles.id`. The row must have at least one of the two links.

| Learner | `profile_id` | `parent_profile_id` |
| --- | --- | --- |
| Independent student | Own account | `NULL` |
| Child added by a parent | `NULL` | Parent's account |
| Parent-managed child with a login | Own account | Parent's account |

The unique `profile_id` permits one learner row per login. Parent-managed rows require a learner `display_name`. Independent students can use their profile name. Deleting an account with a linked learner requires resolving the link or learner record first.

Row Level Security lets students read their own learner record and active guardians read their linked children's records. `learner_guardians` is the source of truth for guardian access. The migration copies existing parent links there. The legacy `parent_profile_id` field still accepts a parent's own ID on insert and creates the corresponding guardian record. A guardian invitation attaches a student login to an existing learner record after email verification.

## Safeguards and open decisions

- Real child signup remains a product and privacy decision: agree on age, parental approval, jurisdictions and account linking before opening the system to real children. Use development accounts only in the meantime.
- Confirmation and password recovery email delivery, rate limits, and redirect allowlists must be configured and verified. Never put a service-role key in the browser.
- Google requires a Google Cloud project, OAuth consent screen, web OAuth client, authorized origins and Supabase callback URI. Put the client ID and secret in Supabase's Google provider settings, not in the repository. Configure the application callback URL in Supabase's redirect allowlist.
- Restrict redirects to known local paths; test refresh, logout, existing-user login, incomplete onboarding, and unauthorized role/profile changes.
- Drizzle describes application tables and migrations; Supabase Auth's own tables are managed by Supabase. Agree on one migration authority and ensure SQL security policies are version-controlled with schema changes.
