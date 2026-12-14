# Software requirements specification

## Scope and assumptions

A browser, an HTTPS service in deployment and PostgreSQL are required. Administrators provision accounts for organizational verification by reviewing submissions. Businesses and charities self-register. Volunteers manage availability. Donors make their pickup location public. An NGO provides its address as the delivery destination.

## Acceptance conditions

1. A pending organization can submit credentials but cannot list or reserve food.
2. A listing requires a past or present preparation time, a future collection deadline at or before use-by, a positive integer amount, a unit and a declaration.
3. If two clients compete for 50 KG in requests of 30 KG, at most one succeeds. A subsequent request for 20 KG can succeed.
4. The assigned volunteer collects, the donor confirms, then the volunteer delivers. The NGO confirms receipt independently.
5. Each distribution records amount, beneficiary count, notes and time. Their sum cannot exceed the received claim.
6. Users see their scoped records after signing back in. Administrator actions leave an audit trail.

## External dependencies

The system depends on database availability for authentication and writes. Socket interruptions can delay updates. Addresses remain readable without tile access. Uploads require local write access in development or configured cloud storage in production.
