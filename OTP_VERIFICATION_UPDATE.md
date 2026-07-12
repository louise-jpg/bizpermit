# OTP Verification Update

This build switches the owner sign-up flow to a simple **6-digit verification code** flow instead of a persistent account-verified / unverified status.

## What changed
- Owner self-registration now creates the account and emails a 6-digit code.
- The code is required **once** to finish sign-up.
- After the code is entered correctly, the account is ready and the owner is signed in.
- There is **no permanent email_verified account status** in this version.
- Default staff/admin accounts are kept as-is and can still log in normally:
  - `staff@gmail.com` / `Staff@123`
  - `admin@gmail.com` / `Admin@123`

## Notes
- Codes expire after 10 minutes.
- Resend Code generates a fresh 6-digit code.
- Login blocks only if the owner account still has a pending sign-up code.
- Google Sign-In behavior was not changed.
