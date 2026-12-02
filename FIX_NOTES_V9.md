# REAL MOTORS v9 — contact directory display fix

## What was fixed
- Saving an invoice now reuses the first saved contact with the same name instead of creating a new duplicate each time.
- Customer and supplier forms now reject a new contact if that name already exists, and tell the user to search for the saved contact.
- Sales and purchase invoice name fields now offer saved customer/supplier names as autocomplete suggestions.
- Existing duplicate contacts are deliberately not deleted automatically because historical invoices may reference their IDs; review and merge those records carefully if needed.

- Customer and supplier directories now load contacts in pages rather than silently stopping at 1,000 records.
- Search matches customer/supplier code, UUID, name, city, phone, and email.
- If the account-balance view is unavailable, the directory still displays saved contacts and gives a clear error instead of appearing blank.
- Empty search results and genuinely empty directories now show helpful messages.
- JavaScript syntax checked with `node --check`.

## Important Supabase step
This ZIP does not delete or reset any data. Keep your existing inventory and invoices.

For the customer/supplier ID and account columns to work, run:
`supabase/customer_supplier_accounts_upgrade.sql`
in Supabase SQL Editor if you have not already run it successfully. Then reload the app.

This frontend fix cannot create historical account ledger entries for old invoices by guessing payment status. Old invoices may appear in Sales/Purchases history but not contribute to account balances until they are linked to a contact and represented in the account ledger. New sales/purchases should use the contact IDs and ledger flow in the app.

## Files
Replace the files in your current v9 folder with the matching files in this ZIP, or use the whole folder as your updated local copy. Keep the same Supabase project URL/key unless you intentionally change projects.
