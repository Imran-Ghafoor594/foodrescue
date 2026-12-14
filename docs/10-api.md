# REST API

Prefix each path with /api. Send application/json except for file uploads. Include the session cookie and, for writes, the configured browser Origin. Successful calls return an object or array. Logout returns 204. Errors use an error string. Typical statuses are 400 for validation, 401 for missing login, 403 for denied access, 404 for missing or uneditable records, 409 for workflow conflicts and 429 for excessive login attempts.

| Method | Path | Request and access |
|---|---|---|
| POST | /auth/register | name, email, phone, password, role DONOR, NGO or VOLUNTEER |
| POST | /auth/login | email, password. Issues session cookie |
| GET | /auth/me | Session profile and organization |
| POST | /auth/logout | Invalidates sessions for account |
| PATCH | /profile | name, phone and optional boolean available |
| POST | /organizations | Donor or NGO submits name, license, document ID, address, lat and lng |
| POST | /files/:kind | Multipart field file, kind image, proof or document. Returns id |
| GET | /files/:id | Binary content. Proof and documents restricted |
| GET | /impact, /categories | Public counts and category list |
| GET | /donations | Public. q, area, category ID, before ISO timestamp, page |
| GET | /donations/:id | Public listing detail |
| GET | /inventory | Donor or admin. q, history=1, page |
| POST | /donations | Verified donor, listing body below |
| PATCH | /donations/:id | Full listing replacement while available and unclaimed |
| DELETE | /donations/:id | Owner cancels available listing |
| POST | /donations/:id/claims | Verified NGO sends quantity in listing unit |
| GET | /claims | Role scope. q, stage, tasks=1, history=1, delivery=1, distributed=1, page |
| GET | /claims/:id | Authorized detail with assignment, delivery and distribution records |
| POST | /claims/:id/:action | See transitions below |
| GET | /analytics | Counts, grouped unit totals and monthly listings for the signed-in role |
| GET | /notifications | User notices by page |
| PATCH | /notifications/:id/read | Mark own notice read |
| POST | /reports | Signed-in user sends message |
| GET | /admin/:list | users, organizations, reports or audit. q, page, volunteers=1, pending=1 |
| PATCH | /admin/users/:id | active boolean for a non-admin |
| PATCH | /admin/organizations/:id | status APPROVED or REJECTED on pending application |
| PATCH | /admin/reports/:id | Empty object resolves a report |

Lists use 25 rows per page, starting at 1. Available donations sort by earliest deadline, then ID. Other paged lists use descending IDs. Send only the flags you want enabled. Use ISO UTC timestamps. Numeric quantities must be integers from 1 through 1,000,000,000. Units are KG, GRAM, LITER, ITEM and PACK.

## Example listing

Adjust dates and category ID before sending.

```json
{
  "title": "Rice packs", "categoryId": 3, "quantity": 24, "unit": "PACK",
  "description": "Sealed portions", "allergens": "Contains milk",
  "prepared": "2026-12-12T08:00:00Z", "deadline": "2026-12-12T10:00:00Z",
  "expiry": "2026-12-12T12:00:00Z", "storage": "Keep refrigerated",
  "address": "Gulberg, Lahore", "lat": 31.52, "lng": 74.35, "declared": true
}
```

Include an optional image ID from a prior upload. A new reservation sends `{"quantity":10}` and returns the claim, including its ID and RESERVED status.

## Actions

| Actor | Action | Body |
|---|---|---|
| NGO | request, cancel, receive | Empty object |
| Available volunteer | accept, decline | Empty object |
| Assigned volunteer | collect, deliver | Optional proof ID in proof |
| Donor | handover | Empty object |
| NGO | distribute | quantity, beneficiaries, optional notes |

Socket.IO connects to the server origin with credentials. A notice event tells the browser to refresh. Clients cannot select a different user room.
