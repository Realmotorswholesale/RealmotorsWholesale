# REAL MOTORS — connected Supabase project

The app's `app.js` is configured for the connected Supabase project.

- Project ref: `yzmhqecwtwgilbujfpho`
- API URL: `https://yzmhqecwtwgilbujfpho.supabase.co`
- Client key: publishable key (`sb_publishable_...`)

The publishable key is intended for browser use. Never replace it with a Supabase secret or legacy service-role key.

## Database configuration applied

The connected project has 13 public application tables, all with row-level security enabled, plus the customer/supplier balance views, profile photo storage bucket, and transactional RPCs for stock adjustment, purchases, sales and returns.

Only authenticated users whose profile role is `owner` or `staff` can access shop records. Other newly created Auth users receive `pending` access. A database trigger is configured to automatically create the profile and assign `owner` to the exact email `realmotorsms@gmail.com`.

## Owner account — provisioned and verified

The connected Supabase tool can apply database migrations, but it does not expose the Supabase Auth Admin API needed to create an email/password user. Create the account in the Dashboard:

1. Open **Authentication → Users → Add user**.
2. Enter `realmotorsms@gmail.com` and choose a fresh, strong, unique password. Avoid reusing a password that has been shared in chat.
3. Create the user (confirm the email in the dashboard if prompted). The trigger assigns the `owner` role automatically.
4. Run `supabase/first_owner_setup.sql` in SQL Editor. Its final query should return exactly one row with `role = owner`.
5. Open the app and sign in using the new credentials.

## Add staff later

Create/invite staff under **Authentication → Users**, then run the staff `UPDATE` example at the bottom of `supabase/first_owner_setup.sql`, replacing the email and display name. Only promote people authorized to use the shop system.

## Inventory import

The latest 5,388-row workbook inventory has already been imported into the connected database. Do not run an older static inventory SQL snapshot. The reordered CSV is included under `data/` for reference.

## Important notes

- Purchase, sales and return RPCs are database-side transactions with stock validation.
- No reset utility is included in this GitHub-ready package.
- The profile photo bucket is already configured.
- Never share database passwords, secret keys, or service-role keys in chat or frontend files.
