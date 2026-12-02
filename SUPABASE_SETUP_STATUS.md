# REAL MOTORS — Supabase status

Verified against the connected Supabase project on 2026-12-02.

- Project ref: `yzmhqecwtwgilbujfpho`
- Project status: active/healthy at the time checked
- Public application base tables: 13
- Row-level security: enabled on all 13 public application tables
- Transaction RPCs: `adjust_stock`, `create_purchase_invoice`, `create_sales_invoice`, `create_sales_return`
- Customer and supplier balance views: installed
- Profile-photo storage bucket: installed
- Inventory: 5,388 rows imported, 5,388 unique source rows, 26,991 total stock units
- Zero-stock products retained: 4,045
- Repeated part number `3370BAALH01S`: both distinct source rows retained
- Owner Auth user `realmotorsms@gmail.com`: exists; profile role verified as `owner`

The inventory import has already been completed in the live project. Do not run the previous 5,168-row static import file or a reset utility.
