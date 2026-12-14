# Entity relationship diagram

```mermaid
erDiagram
    Organization o|--o{ User : members
    Organization ||--o{ Donation : offers
    Category ||--o{ Donation : classifies
    Donation ||--o{ Claim : reserves
    Organization ||--o{ Claim : requests
    Claim ||--o| Assignment : schedules
    User o|--o{ Assignment : volunteers
    Assignment ||--o| Delivery : tracks
    Claim ||--o{ Distribution : supplies
    User ||--o{ Notice : receives
    User ||--o{ Report : submits
    User ||--o{ Audit : performs
    User ||--o{ Upload : owns
    User {
        int id PK
        int orgId FK
        string email UK
        Role role
        boolean active
        int version
    }
    Organization {
        int id PK
        Role type
        Verification status
        string license
        string document
    }
    Donation {
        int id PK
        int donorId FK
        int categoryId FK
        int quantity
        int remaining
        Unit unit
        Stock status
        datetime deadline
        datetime expiry
    }
    Claim {
        int id PK
        int donationId FK
        int ngoId FK
        int quantity
        Stage status
    }
    Assignment {
        int id PK
        int claimId FK,UK
        int volunteerId FK
        Task status
    }
    Delivery {
        int id PK
        int assignmentId FK,UK
        Transit status
        datetime deliveredAt
        datetime receivedAt
    }
    Distribution {
        int id PK
        int claimId FK
        int beneficiaries
        int quantity
    }
```

The Prisma schema is the complete field dictionary. The SQL migration adds check constraints. User.orgId implements one organization per user. Assignment.claimId and Delivery.assignmentId are unique. Optional volunteerId is populated at acceptance. Declines are user IDs in a PostgreSQL integer array. Document, image and proof IDs reference uploads by application checks. They are not foreign keys. Demo organizations have a sample document marker.

Remaining stock is cached as original quantity less every non-cancelled reservation, including completed claims. Reserving and releasing both lock the same donation row. Inventory describes availability. Claim stage describes progress for each portion, so two NGOs can be at different stages. Receipt is a timestamp and state on Delivery. Every distribution creates a distinct Distribution row.
