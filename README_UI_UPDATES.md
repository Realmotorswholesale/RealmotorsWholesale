# REAL MOTORS v6 UI updates

Changes in this package:
- Purchase and sales invoice numbers are suggested sequentially from existing invoice records (PUR-#### and SAL-####). The fields remain editable if you need to preserve a supplier/customer reference.
- Purchase and sales invoice history now have search fields.
- Product History uses a live suggestion list from the search field; the old visible product dropdown is removed.
- Existing purchase/sales product search and select flow remains in place; selecting from the product selector fills the saved buy/sell price.
- Existing stock and invoice data are not deleted or reset.

## Payment method SQL
If Sales reports `Invalid payment method`, run `supabase/payment_method_fix.sql` in Supabase SQL Editor. It extends the allowed payment method values without deleting invoices. Test with a small test invoice before live use.

## Important accounting note
Customer/supplier payment panels are separate settlement entries. Before treating account balances as a complete ledger, verify that invoice creation RPCs write the appropriate debit/credit entries and that the account balance views include invoice history. This package does not claim to have migrated historical invoices into the ledger.


## Unified search UI update
- Purchase and Sales invoice product fields now use live autocomplete suggestions. Type part of a product name, SKU, brand, model, or category and click a result.
- Product History uses the same search-and-select pattern; the old product dropdown stays hidden for compatibility with existing history code.
- Search fields throughout the app now share the same dark rounded styling, focus highlight, and spacing.
- Purchase/Sales invoice history search remains live and filters the existing invoice lists.
- Existing database records are not deleted or reset by these front-end changes.
