# Deployment guide

## Database

Create an empty Neon PostgreSQL database and a dedicated application role. Store its direct TLS connection URI as DATABASE_URL in the backend environment. Use a separate staging database. Apply committed migrations from server with the following commands.

```sh
npm ci
npx prisma generate
npx prisma migrate deploy
node prisma/categories.js
```

The categories script is repeatable. Do not run seed.js on any hosted environment. Provision the first administrator once from the server directory with ADMIN_EMAIL and ADMIN_PASSWORD injected through a secret manager. Use a unique random password of 16 to 72 bytes. Remove the two variables afterward. Update the initial administrator profile phone number on sign-in.

```sh
node prisma/admin.js
```

For future changes, generate migrations against an isolated development database using npx prisma migrate dev --name change_name. Review SQL and back up production before deploying. Preserve the custom stock constraints.

## Origin and storage configuration

Use sibling HTTPS hosts under a domain you control, for example app.example.org and api.example.org. The secure HTTP-only cookie uses SameSite=Lax. Unrelated default hosting domains can prevent authenticated cross-site requests. If sibling hosts are unavailable, use a same-origin reverse proxy for both /api and /socket.io with WebSocket support and test cookies. Do not put secrets in Vite variables.

Create a Cloudinary environment. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET only on the backend. The service signs authenticated raw uploads and fetches content after checking access. Verify that your account allows the required raw assets and PDF delivery. Test download with the submitting user and an administrator and denial from a different user. Production refuses uploads without storage settings.

## Render

1. Connect the repository as a Node web service with root server. Use Node 24. Set NODE_ENV to production, CLIENT_URL to https://app.example.org, SERVER_URL to https://api.example.org, plus DATABASE_URL, JWT_SECRET and the three Cloudinary variables. Use actual domains, without trailing slashes.
2. Build with `npm ci && npx prisma generate`. Apply migrations and categories in a release job before starting the service. If a separate job is unavailable, run them from a trusted release terminal using the same deployment variables.
3. Start with `npm start`. The service reads PORT. Set the health path to /api/impact. Use a single instance and confirm one trusted proxy hop for rate limiting.
4. Bind the API domain and confirm HTTPS and Socket.IO connectivity.

## Vercel

Import the client directory as a Vite project. Set VITE_SERVER_URL to the public API origin. Install with npm ci, build with npm run build and serve dist. The included vercel.json supports direct access to client routes. Bind the app domain, redeploy after environment changes and verify deep links.

## Release checks

Sign in with a staging account. Verify refresh and logout, private document access, approval, claim concurrency, proof images, map attribution and notifications in two browsers. Check the actual provider limits for storage, quotas, sleep, idle database connections and cold starts. Free hosting can delay both expiry jobs and notifications. Time checks on writes still apply. Configure monitoring, backup restoration tests, data retention and abuse handling before public use. No public deployment was performed.
