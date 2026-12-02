# REAL MOTORS customer/supplier accounts upgrade

This package combines the latest available REAL MOTORS app.js with the available starter HTML/CSS and adds customer/supplier directory pages, ID-based search, account ledger display, and payment entry UI.

## Before using
1. Back up your current project files. Do not delete products or invoices.
2. Run `supabase/customer_supplier_accounts_upgrade.sql` in Supabase SQL Editor (the user reports this migration has run successfully).
3. Deploy these files to the same Replit project. Keep the existing Supabase URL and publishable/anon key in `app.js`. Never add a service-role key to browser code.
4. Test with a test customer/supplier and small test entries before live accounting.

## Important limitations to verify
- This is based on the latest `app.js` and older starter `index.html` available in the conversation; a matching latest HTML bundle was not supplied.
- Sales invoice creation still uses the existing `create_sales_invoice` RPC. Supplier purchase invoice creation uses `create_purchase_invoice`. These functions must be installed and tested in Supabase.
- Account payment entries are stored in `account_transactions`. Invoice creation does not automatically write invoice debit/credit rows in this package, so balances will not reflect sales/purchases until the invoice RPCs are updated to insert ledger rows. Do not treat the balances as complete accounting until that is implemented and tested.
- Duplicate names are allowed as separate records in the directory form. When creating an invoice, the current invoice flow still matches a contact by name; choose/resolve contacts by ID in a future invoice-form update before relying on duplicate-name customers/suppliers.
- Supplier account totals rely on ledger rows and therefore remain incomplete until invoice RPC integration is finished.

The existing inventory CSV and SQL files are included unchanged. No inventory deletion or reset is performed.
