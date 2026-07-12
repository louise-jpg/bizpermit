# BizPermit

BizPermit is a capstone-ready business permit tracking system with owner, staff, and admin workspaces.

## Included in this version

- real Google Sign-In flow support using Google Identity Services + backend ID token verification
- automatic local JSON storage fallback when MySQL is unavailable, so login and sign-up still work for demos
- strong password policy for manual account signup and resets
- automatic email notification engine for submission, status updates, and renewal reminders
- staff view for full applicant form details and business activities
- form auto-clear after successful submission to reduce duplicate entries
- single-origin Node server setup that works better with cloudflared
- compact requirements and fees editing UI

## Default seed accounts after reset

- Owner: `owner@gmail.com` / `Owner@123`
- Staff: `staff@gmail.com` / `Staff@123`
- Admin: `admin@gmail.com` / `Admin@123`

## Start the project

```bash
npm install
npm run build
npm run start
cloudflared tunnel --url http://localhost:4000
```

For development with both frontend and backend together:

```bash
npm install
npm run dev
```

If MySQL is not running, BizPermit now starts anyway and automatically uses `server/data.json` as its local storage backend.

## Real Google Sign-In setup

To enable actual Google Sign-In, create a Google OAuth Web Client in Google Cloud and add the client ID to `.env`:

```bash
GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
```

BizPermit verifies the Google ID token on the backend. Owners can be created automatically on first verified Google login. Staff and admin Google login works when their Gmail already matches a pre-created BizPermit account.

## Automatic email notifications setup

For real automatic email sending, configure Gmail OAuth2 sender credentials in `.env`:

```bash
GOOGLE_CLIENT_ID=your_google_web_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REFRESH_TOKEN=your_google_refresh_token
GMAIL_SENDER_EMAIL=your_sender@gmail.com
MAIL_FROM_NAME=BizPermit
```

If email credentials are not configured yet, the system still logs notification attempts so you can present the automation flow during development.

## Cloudflared note

Use the Node server on port `4000` as the cloudflared target. That way both the website and `/api/*` routes are served from one origin, which helps avoid the 502 proxy issue that can happen when only the Vite frontend is exposed.


## Windows install note

If you extracted an older ZIP and `npm install` fails or `npm run start` says a package cannot be found, use a fresh copy of this ZIP. This package now includes a public-registry `.npmrc` and a sanitized lockfile. If you still hit a local npm issue, delete `node_modules` and `package-lock.json`, then run:

```bash
npm install --registry=https://registry.npmjs.org/
```

## Why React and Node are both here

- React is the frontend UI.
- Node runs the Vite tooling during development and also powers the optional backend API server.
- `node_modules` should not be shared in the project ZIP, so this package is cleaned to let you install dependencies with `npm install` on your machine.
