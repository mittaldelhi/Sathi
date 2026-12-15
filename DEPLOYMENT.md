# Run Saath locally and deploy through GitHub

## Production updates

The [Sathi repository](https://github.com/mittaldelhi/Sathi) is connected to the Vercel project `sathi`. A push to `main` triggers a production deployment at [sathi-xi-two.vercel.app](https://sathi-xi-two.vercel.app/). Check the Vercel status on the GitHub commit and match its SHA to the current production deployment.

After configuring the database and email settings below, redeploy and check that a signed-out request to `/api/state` returns HTTP 401. A 503 indicates the backend is unavailable. Confirm registration and recovery with a test inbox before inviting members.

## Local review

Use Node 24, run `npm ci`, then `npm start`. Open http://127.0.0.1:3180. Run `npm test` for the account lifecycle regression test. The test creates isolated storage and never sends real email.

Sign in, register and recover a password at /login, /register and /forgot-password. Member workspace data requires a valid session. Existing locally registered members can sign in with their previous passwords. An account created before email verification was introduced has no email verification timestamp.

With no email provider set, locally requested codes are written to **.local/mail-preview.ndjson**. Use the latest code for the matching email and purpose within ten minutes. This file contains active codes and belongs on the development machine. The local login page also has a fictional demo which does not require an email address.

## Vercel configuration

Import this project with the **Other** framework preset, Node 24.x, repository root as the root directory and `public` as the output directory. The static pages and Node function are configured in vercel.json. Vercel serves the API from api/[route].js. The standalone server is the local development entry point.

Create a dedicated Turso database for Preview and a separate one for Production. Set the following values in each Vercel environment. Use server-side environment variables and redeploy when they change.

| Name | Value |
|---|---|
| TURSO_DATABASE_URL | Remote libSQL URL of the database for this environment |
| TURSO_AUTH_TOKEN | Database-scoped token with read/write access and permission to initialise the tables |
| AUTH_CODE_SECRET | Independent random secret of at least 32 characters used to protect email codes |
| RESEND_API_KEY | Sending key for the transactional email provider |
| EMAIL_FROM | Sender address on a domain verified in Resend |

The backend creates its tables and indexes on first access. Local SQLite and developer mail previews are disabled in hosted mode. A fresh remote database starts empty. Local test accounts and sessions do not move to it. Hosted demo sign-in and simulated paid plan grants are disabled.

## Preview acceptance

1. Open the preview in a new browser session and confirm the account page loads. A direct visit to /app must take a signed-out visitor to /login.
2. Register with a test inbox, confirm receipt of the code, complete signup, and save a private profile. Sign out and back in.
3. Redeploy the preview against the same database and confirm the account and profile edits persist.
4. Request a password reset. Check that a used or expired code fails and a second browser session loses access after a successful reset.
5. Confirm production and preview point at different databases, activate backups, test a restore and verify that no sample memberships can be activated in hosted mode.

The hosted acceptance steps require deployment credentials and live email delivery. Local checks cover application behaviour. Before opening real-member discovery, finish profile approval, private photo storage, deletion, support procedures and policy pages in the roadmap.

Implementation references: [Turso TypeScript client](https://docs.turso.tech/sdk/ts/reference), [Vercel Node functions](https://vercel.com/docs/functions/runtimes/node-js), [Resend transactional email](https://resend.com/docs/api-reference/emails/send-email).
