# REAL MOTORS — Wholesale Store Management

Internal shop-management web app for REAL MOTORS. This is **not** a public customer storefront.

## Files

- `index.html` — app interface
- `app.js` — app logic and Supabase client configuration
- `styles.css` — styling
- `real-motors-logo.png` — shop logo
- `data/REAL_MOTORS_Inventory_Reordered.csv` — source inventory export (5,388 rows)
- `supabase/first_owner_setup.sql` — owner-role verification/fallback only

## Current backend

This repository is configured for the existing Supabase project `yzmhqecwtwgilbujfpho`.
The database was configured directly in that project, and the current inventory import was completed there.

- 5,388 active products imported
- 26,991 total stock units
- zero-stock catalogue products retained
- RLS enabled on all 13 public application tables
- owner profile for `realmotorsms@gmail.com` verified
- purchase, sales, stock-adjustment and sales-return RPCs installed

**Do not run an old inventory import or reset script.** The live database already contains the current inventory. The CSV in `data/` is a reference/export, not a SQL import script.

## Run locally

Keep `index.html`, `app.js`, `styles.css`, and `real-motors-logo.png` in the same folder. Serve the folder using a local static web server or host it on your chosen static hosting provider. Opening `index.html` directly may work, but a local server is recommended.

## Upload to GitHub

1. Create a repository for REAL MOTORS.
2. Upload the **contents of this folder** to the repository root (not the enclosing ZIP folder).
3. Commit and push.
4. For GitHub Pages, configure the Pages source to the `main` branch and `/ (root)` if your plan/repository settings support Pages.
5. Open the published URL and sign in using the owner account credentials you set in Supabase Auth.

Because this is an internal shop app, prefer a private GitHub repository and restrict repository/hosting access where available. The Supabase publishable key in `app.js` is designed for browser use; never add a Supabase secret/service-role key or account password to this repository.

## Supabase configuration

The project URL and publishable key are already set in `app.js`. Database tables, row-level security, balance views, storage bucket and transaction RPCs have already been configured in the connected project. Do not rerun schema scripts against the live project unless intentionally performing a reviewed migration.

If you need to verify the owner role, run `supabase/first_owner_setup.sql` in the Supabase SQL Editor. It does not create or reset the Auth password.

## Inventory field order

`Name | Part No | Brand | Description | Cost Price | Sales Price | Qty`

Database mapping:

- Name → `products.name`
- Part No → `products.sku`
- Brand → `products.motorcycle_brand`
- Description → `products.motorcycle_model`
- Cost Price → `products.purchase_price`
- Sales Price → `products.selling_price`
- Qty → `products.stock_quantity`

Category and genuine/local classification were not supplied in the workbook and have not been guessed.
