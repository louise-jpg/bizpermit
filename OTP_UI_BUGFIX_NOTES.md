# OTP and Login UI Bug Fixes

This update fixes three issues:

1. OTP expiry bug
   - Fixed MySQL `DATETIME` parsing so 10-minute OTP codes no longer expire immediately.
   - Wrong OTP entries now return the correct "incorrect code" message while the code is still valid.

2. Duplicate alert messages
   - Removed duplicate auth error rendering so login/register/verify/recovery now show only one message.

3. Duplicate Show/Hide buttons
   - Sign-up and reset-password forms now use one shared visibility toggle per password pair instead of showing two separate toggle buttons.

Validation:
- `npm run lint` ✅
- `npm run build` ✅
