# FoodRescue | Lahore

Free surplus food coordination for donors, NGOs, volunteers and administrators. This repository includes a React app, a separate Express service, the PostgreSQL migration, demo fixtures, integration tests and a browser scenario.

![Demo landing page](docs/home.png)

## Quick start

Use Node.js 24, npm 11, OpenSSL, a running PostgreSQL server and a POSIX shell. Run these commands from the extracted foodrescue directory. The database commands assume a local PostgreSQL administrator named postgres. Set the new role password when prompted, then replace password in server/.env with its URL-encoded value. Keep that file private.

```sh
createuser -U postgres -P rescue
createdb -U postgres -O rescue foodrescue
cp server/.env.example server/.env
cp client/.env.example client/.env
node --input-type=module -e "import fs from 'node:fs';import crypto from 'node:crypto';let f='server/.env';fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('JWT_SECRET=', 'JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
# Edit server/.env to set DATABASE_URL before continuing.
cd server
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed
npm start
```

In another terminal, from foodrescue, run

```sh
cd client
npm ci
npm run dev
```

Open http://localhost:5173 and keep both servers running. Use localhost consistently. Vite must use port 5173 to match CLIENT_URL. Health check at http://localhost:4000/api/impact. There is no root npm package.

## Development accounts

Each uses **RescueDemo!26**. These are fictional and for an isolated local database only. Seeding refuses production, non-local hosts and populated user tables. Seed once. Listings have real deadlines a few hours after seeding. Create new listings when those expire.

| Role | Email |
|---|---|
| Administrator | admin@demo.test |
| Donors | donor@demo.test, donor2@demo.test |
| NGOs | ngo@demo.test, ngo2@demo.test, ngo3@demo.test |
| Volunteers | volunteer@demo.test, volunteer2@demo.test, volunteer3@demo.test |

## Configuration

| Variable | Used for |
|---|---|
| DATABASE_URL | PostgreSQL connection URI |
| JWT_SECRET | Random server-only signing key of at least 32 characters |
| CLIENT_URL | Exact permitted browser origin without trailing slash |
| PORT | API port, defaults to 4000 |
| SERVER_URL | Public service address for deployment reference. Copy its value to VITE_SERVER_URL |
| VITE_SERVER_URL | Client API and Socket.IO origin. No /api suffix |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Server upload credentials. Optional locally, required for production uploads |
| NODE_ENV | Set to production on the deployed server |
| ADMIN_EMAIL, ADMIN_PASSWORD | One-time provisioning only. See deployment guide |

## Checks

Run against a disposable, freshly seeded local database. Tests insert records and change demo accounts. Stop the dev API before running backend tests, then restart it before the browser test. For browser checks use a fresh seed and a Chromium executable. Run each block in foodrescue.

```sh
(cd server && npm test)
(cd client && npm run build)
```

With the API running, replace the Vite dev server with the build preview and run the browser test from another terminal.

```sh
(cd client && npm run preview -- --port 5173)
# Separate terminal
(cd client && CHROME_PATH=/usr/bin/chromium node test.mjs)
```

## Repository guide

- client/src contains public pages, dashboard routes, listing and profile forms, API helpers, maps and styles. client/public contains local photographs. client/test.mjs runs the browser scenario.
- server/src contains index.js for HTTP and Socket.IO, core.js for authorization and transactions, auth.js for accounts and administration, files.js for storage and workflow.js for listings, claims and analytics.
- server/prisma contains schema.prisma, migrations, categories.js, admin.js and seed.js. server/test contains the integration suite.
- docs contains the [overview](docs/01-overview.md), [SRS](docs/02-srs.md), [functions](docs/03-functional.md), [quality requirements](docs/04-quality.md), [architecture](docs/05-architecture.md), [ERD](docs/06-erd.md), [use cases](docs/07-use-cases.md), [activities](docs/08-activity.md), [data flow](docs/09-data-flow.md), [API](docs/10-api.md), [test results](docs/11-testing.md), [deployment](docs/12-deployment.md) and [user guide](docs/13-manual.md).

## Operational limits

Each user belongs to at most one organization. The schema allows multiple members, but registration creates a new organization and there is no invitation UI. Quantities are positive whole numbers. Use grams for fractional kilograms. A claim has one volunteer assignment and one delivery. Proof is optional. There is no reassignment after acceptance. Escalate stalled pickups through support. Expiry blocks unsafe transitions but does not automatically resolve existing claims. A donor declaration cannot verify physical condition. There is no GPS tracking, payment, email verification or password recovery. Admin settings edit the administrator profile. Support is an authenticated report queue. Configure a public contact channel, privacy and retention policies before rollout.

Photos from Unsplash, used for visual context only. [Market](https://images.unsplash.com/photo-1488459716781-31db52582fe9), [produce](https://images.unsplash.com/photo-1542838132-92c53300491e), [bread](https://images.unsplash.com/photo-1549931319-a545dcf3bc73), [salad](https://images.unsplash.com/photo-1512621776951-a57141f2eefd).
