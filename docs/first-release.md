# Code Labs first-release setup

Use a development Supabase project and synthetic learners to exercise the pilot. Apply the SQL migrations in `supabase/migrations` in order. Keep the Supabase migration history intact.

## App and email configuration

Keep the following values in your local or deployment environment.

| Variable | Use |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | User sessions and the data API |
| `NEXT_PUBLIC_APP_URL` | Canonical origin for sign-in callbacks and share links |
| `SUPABASE_SECRET_KEY` | Server-side mailbox challenge writes |
| `RESEND_API_KEY` and `CODE_LABS_EMAIL_FROM` | Resend credentials and a verified sender for mailbox verification |
| `CODE_LABS_MAILBOX_SECRET` | An independent random secret of at least 32 characters for hashing mailbox codes |

Verify a sending domain in Resend and set `CODE_LABS_EMAIL_FROM` to an address on that domain. The app uses the Resend API to deliver school roster, staff, and student verification codes. Separately, configure [custom SMTP in Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) for account confirmation emails. Once the sender and SMTP are ready, enable email confirmation and allow the app origin's `/auth/callback` URL in Supabase Auth. Configure Google only if you offer it. Keep server secrets out of public environment variables and source control.

## Bootstrap and run the pilot

1. Create the dedicated operator's Code Labs account and set up an authenticator at `/account/security`. The database operator then grants access using the verified Auth UUID in the [bootstrap procedure](./auth-architecture.md#first-platform-administrator). Use the same login page as every other user, then open **Platform admin** and complete MFA.
2. In the platform dashboard, set the test annual subscription price and the default course commission. A school can have a different commission, including zero. Clearing the override restores the default for new orders. Historical orders keep their snapshots.
3. Enable test checkout only on the development or controlled pilot database using the database operator role.

   ```sql
   update private.pilot_settings set simulated_checkout = true where singleton;
   ```

4. From **For schools**, create a workspace. Its founder is the first school admin. Submit the school for review and approve it as the platform administrator. The school admin can then share the school signup URL, add a roster, and complete the test subscription to publish classes.
5. In **Teachers and staff**, create a teacher invitation and share its `/invite/[id]` link. The recipient signs in and verifies the invited email to accept the role. Add courses, batches, teachers, and sessions. A guardian can verify the roster mailbox, connect a learner, and buy a seat through test checkout. From the family dashboard, they can invite a learner they already manage to activate a student login.

The simulator records test orders and creates an enrollment or annual term. It collects zero money. Existing booked classes remain accessible after a school subscription expires. Cancellation and reschedule notices appear in the family dashboard. Live payments, refunds, settlements, and the Jr Blocks, Blocks, and Coding workspaces are later milestones.

## Verification

Run `npm run test:db` for the isolated PostgreSQL scenarios. The suite uses synthetic Auth fixtures and exercises school isolation, mailbox proof, public and school-only batches, checkout retries and capacity, commission snapshots, and private class access. Exercise actual OAuth, MFA, transactional email delivery, and full pilot account journeys against the intended development project after configuring it.
