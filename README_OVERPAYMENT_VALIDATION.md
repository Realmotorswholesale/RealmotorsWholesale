# Payment amount validation

Updated customer and supplier account payments to check the current outstanding balance before inserting a payment transaction.

- Payment must be greater than zero.
- Customer payment received cannot exceed the customer's balance due.
- Supplier payment made cannot exceed the supplier's payable balance.
- Overpayment shows: `Please enter an amount equal to or lower than the due amount (LKR …).`
- If the balance view cannot be checked, the payment is not recorded.
- Existing product stock, prices, and invoice records are not intentionally modified by this UI code change.

Deploy the updated project files to apply the change. This client-side validation is a safeguard; for strict protection against simultaneous payments from multiple PCs, enforce the same balance check atomically in a Supabase database function/RPC as well.
