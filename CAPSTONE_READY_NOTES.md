# Capstone-Ready Notes

This version of BizPermit is prepared for panel presentation and defense with the following upgrades:

- real Google Sign-In support using Google Identity Services and backend ID token verification
- stronger manual account security with password complexity rules
- automated email workflow for submission receipts, status updates, and renewal reminders
- staff-side application details review so evaluators can see the exact applicant data submitted
- cleaner login design aligned to the requested visual mockup
- confirmation modals for save, submit, clear, remove, and logout actions
- single-origin Node deployment flow for cloudflared to reduce `/api/*` proxy errors

## Important deployment note

Google Sign-In and real automated email sending both require your own Google project credentials in `.env`.

Without those credentials:
- the Google login button will stay in "ready to be configured" mode
- notification logs will still be recorded, but real emails will be skipped

## Recommended defense flow

1. Start the server on port `4000`.
2. Expose it through cloudflared.
3. Show owner submission.
4. Show staff review, status update, and automatic email log.
5. Show admin control center and notification monitoring.
