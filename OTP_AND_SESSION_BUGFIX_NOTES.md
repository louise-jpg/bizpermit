# OTP and Session Bugfix Notes

This update fixes two issues:

1. Owner self-registration no longer creates a real user record until the 6-digit OTP is verified.
2. The frontend no longer silently falls back to browser-only storage, so deleting a user in MySQL now takes effect in the website after refresh or relogin.

## What changed

- Added a `pending_registrations` MySQL table for OTP sign-up staging.
- Moved app reads and writes back to MySQL for users, applications, content, settings, and notification logs.
- Removed silent browser-store fallback from frontend services.
- Current saved sessions are cleared if the user no longer exists in the backend.
- Default `staff@gmail.com` / `Staff@123` and `admin@gmail.com` / `Admin@123` are auto-restored if missing.

## Important

Create a real `.env` file from `.env.example`, then run:

```bash
npm install
npm run dev
```

If you tested older versions before, clear stale browser data once:

- open the site
- log out
- or clear localStorage for the app origin in DevTools
