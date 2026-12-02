# Payment method fix

If sales invoice shows **Invalid payment method**, open Supabase → SQL Editor and run `supabase/payment_method_fix.sql`.

This migration only adjusts allowed `sales.payment_method` values to include `cash`, `credit`, and `partial`. It preserves existing invoices and stock.

The app calls the existing invoice RPC using `cash` (the currently supported method), then updates the saved invoice row to the selected `credit` or `partial` method. Test with a small test invoice before real transactions.

The Customer Account / Payment and Supplier Payment panels are for recording later settlements against outstanding balances: money received from a customer reduces their balance due; money paid to a supplier reduces the amount payable. They are separate from selecting payment type on a new invoice.
