# Testing report

Executed locally with Node 24.24, Prisma 6.19, a disposable native PostgreSQL 19 development build on Linux and headless Chromium. Each verification run started from a new database. Repeat the deployment checks on the chosen managed PostgreSQL version before launch.

| Check | Observed result |
|---|---|
| Prisma generate, migrate deploy and seed | Passed. One initial migration. Nine users, five organizations, seven listings and four claims |
| Account scenario | Passed. Anonymous denial, registration, pending donor rejection, invalid file rejection, local document submission, admin approval, role check and logout |
| Reservation and delivery scenario | Passed. Expired and negative requests rejected. Simultaneous 30 KG requests against 50 KG returned 201 and 409. The remaining 20 KG was reserved. Wrong NGO and volunteer denied. Early delivery and excess distribution blocked |
| Account and inventory controls | Passed. Suspension, reactivation, edit ownership, decline, release of reservation and listing cancellation |
| Browser scenario | Passed. Invalid login form, four role logins, mobile admin navigation, creation with map selection, partial claim, pickup notification, assignment update in NGO session, collection, handover, delivery, receipt and partial distribution |
| Vite production build | Passed. Separate dashboard and map chunks |

The browser test uses isolated cookies per role. It runs on the compiled client and the real API. It also checks for page errors and mobile landing-page overflow at 390 px. An early run found a Leaflet zoom callback after unmount. Turning off animated map fitting removed the error on rerun.

Cloudinary delivery, external map tile reliability, hosted CORS and cookies, multi-instance socket routing, load, full accessibility, and disaster recovery remain unverified. Upload testing used a signature fixture in local storage. The browser scenario verifies map controls and map mounting, not third-party tile availability.
