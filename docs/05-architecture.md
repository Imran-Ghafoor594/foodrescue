# System architecture

```mermaid
flowchart TD
  Browser["React, Router and Tailwind"] -->|Axios with cookie| API["Express and Zod"]
  Browser -->|Authenticated connection| Socket["Socket.IO room per user"]
  API --> Services["Role and workflow checks"]
  Services --> Prisma["Prisma transaction"]
  Prisma --> DB[(PostgreSQL)]
  Prisma -->|After commit| Socket
  API --> Files["Upload validation"]
  Files --> Cloud["Cloudinary authenticated raw assets"]
  Browser -->|Leaflet| OSM["OpenStreetMap tiles"]
```

The client uses React Hook Form and Zod for sign-in and registration. Domain forms use native constraints plus server validation. Recharts displays role-scoped listing trends. The same API serves every client. A server-side session check reloads the user's organization and status. Socket events carry a refresh signal. The database remains authoritative if a client misses an event.

Use one service instance for the current in-memory socket rooms and rate limiter. A distributed deployment needs shared room routing and rate limiting.
