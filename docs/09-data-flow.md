# Data flow

```mermaid
flowchart TD
 Member["Member browser"] -->|Credentials| Auth["Authenticate"]
 Auth -->|Check hash and session version| Users[(Users and organizations)]
 Auth -->|HTTP-only cookie| Member
 Member -->|File bytes| Storage["Validate and store upload"]
 Storage -->|Owner and opaque ID| Assets[(Upload metadata)]
 Member -->|Listing or claim action| Service["Authorize and validate"]
 Users --> Service
 Assets --> Service
 Service -->|Atomic mutation| Records[(Stock, claims and deliveries)]
 Service -->|Received quantity check| Dist[(Distribution records)]
 Service --> Events[(Audit and notices)]
 Events -->|Refresh signal| Member
 Records --> Metrics["Group by role and unit"]
 Dist --> Metrics
 Metrics -->|Counts and quantities| Member
```

One database holds the logical stores shown. Photos are delivered through the service. Private files require another session check. The public impact endpoint exposes counts, while role dashboards use authenticated aggregates.
