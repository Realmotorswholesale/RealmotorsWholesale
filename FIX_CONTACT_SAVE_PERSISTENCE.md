# REAL MOTORS — contact save persistence fix

## What changed
- Customer/supplier save now requests the inserted row back from Supabase (`insert(...).select().single()`).
- The UI only shows a success message after a fresh database read confirms the row exists.
- If the row cannot be read after insert, the app reports the Supabase/RLS verification error instead of silently showing success.
- Duplicate-name checks now compare trimmed names case-insensitively, so `REAL MOTORS`, ` real motors `, and `Real Motors` are treated as the same name.
- Duplicate attempts are rejected with the saved contact ID/code and city when available.
- Added an app.js cache-busting query so Chrome is less likely to keep running the older JavaScript.
- `node --check app.js` passed.

## Install
1. Extract this ZIP to a new folder, or back up your existing v9 folder and replace its `app.js` and `index.html` with these versions.
2. Keep your existing Supabase URL and public/publishable anon key.
3. Open `index.html`, sign in, and try adding `REAL MOTORS 2`.
4. Refresh the page. It should still appear if Supabase confirms it was stored.
5. Try adding `REAL MOTORS` again. It should warn that the name already exists.

## If the new message reports RLS/SELECT permission
The app will now show the actual error. In Supabase, check that the authenticated owner has SELECT and INSERT policies on `customers` and `suppliers`, and that the browser is connected to the same project. Do not disable RLS globally and do not delete any tables/data.

## Existing duplicate contacts
This fix prevents new duplicates through the form. It does not automatically delete/merge old duplicate records because existing invoices may reference those IDs. Review those separately before merging.
