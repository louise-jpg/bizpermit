# Fixes Applied

## What was fixed

1. Login and API startup no longer fail when MySQL is unavailable.
   - The server now starts even if MySQL is offline.
   - It automatically falls back to `server/data.json` for local/demo storage.

2. Sign-up no longer gets stuck when OTP email sending fails.
   - If email delivery is unavailable, the backend returns a temporary demo verification code.
   - The login screen auto-fills and shows that code so account verification can continue locally.

3. Project package cleanup.
   - `node_modules` is excluded from the final ZIP.
   - A `.gitignore` file was added.

## Important

After extracting the ZIP, run:

```bash
npm install
npm run dev
```

For production build + server:

```bash
npm install
npm run build
npm run start
```
