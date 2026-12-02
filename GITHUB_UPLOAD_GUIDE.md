# GitHub upload guide

1. Extract `REAL_MOTORS_GITHUB_READY.zip` on your computer.
2. Open the extracted `REAL_MOTORS_GITHUB_READY` folder.
3. Select all items **inside** it (`index.html`, `app.js`, `styles.css`, folders, logo, etc.).
4. Upload those items to the root of your GitHub repository and commit.
5. If enabling GitHub Pages, use repository Settings → Pages and select the `main` branch and `/ (root)`.
6. Open the published website and sign in.

Keep this repository private if possible because it contains the internal app source and product catalogue export. The browser publishable key is not a secret; database access is controlled by Supabase Auth and RLS. Never commit passwords or service-role/secret keys.
