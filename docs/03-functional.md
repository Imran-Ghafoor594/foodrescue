# Functional requirements

| ID | Actor | Behavior | Verification |
|---|---|---|---|
| F01 | Guest | Browse listings and search by title, area, category and deadline | Browse and map views |
| F02 | Member | Register, sign in, edit profile, report problems and read notices | Account integration test and support queue |
| F03 | Administrator | Review applications, suspend or reactivate users, inspect activity and resolve reports | Approval and suspension tests |
| F04 | Donor | Publish food with a pickup pin, edit or cancel unclaimed stock, confirm handover | Reservation tests and browser flow |
| F05 | NGO | Reserve and release stock, request pickup, acknowledge receipt and log distributions | Concurrent reservation and distribution tests |
| F06 | Volunteer | Set availability, decline or accept open tasks, confirm collection and delivery with optional photos | Browser and authorization tests |
| F07 | Dashboard user | Inspect role-scoped counts, monthly listings and unit-specific quantities | Overview screen |

Cancellation restores stock before assignment. After the collection deadline the restored stock remains expired. A declined task stays open for other available volunteers.
