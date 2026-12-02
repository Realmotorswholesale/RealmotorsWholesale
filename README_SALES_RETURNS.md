REAL MOTORS — Sales Returns

1. Back up the project.
2. In Supabase Dashboard → SQL Editor, run supabase/sales_returns_setup.sql once.
3. Deploy the updated app files.
4. Open Sales Returns, search the original completed invoice, choose return quantities and a reason, then save.
5. Test with a test invoice before live use.

Return quantities are limited to the sold quantity minus prior returns. Stock is restored atomically and recorded in stock_movements. This page does NOT automatically refund cash or adjust customer account balances; handle refunds/account corrections separately.
