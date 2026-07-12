# Setup notes

## Requirements
- Node.js 20 or newer is recommended.

## Install
```bash
npm install
```

## Run in development
```bash
npm run dev
```

## Run the server only
```bash
npm start
```

## Build the client
```bash
npm run build
```

## Notes
- This ZIP excludes `node_modules`, so a fresh `npm install` is required.
- This ZIP excludes `.env`, so copy values from `.env.example` and update them for your machine if needed.
- Session storage clears when the browser tab or window closes.
- Staff and admin now have a separate **Downloads** menu for CSV exports.
- Staff and admin **Reports** pages now focus on descriptive analytics and graphs.
- The new application form now shows **Upload Documents from my Computer, PC, or Phone** and opens the PDF upload slots after the application type is selected.
