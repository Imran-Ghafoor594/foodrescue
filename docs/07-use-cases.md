# Use cases

```mermaid
flowchart TD
 Guest --> Browse["Find food and view pickup details"]
 Guest --> Register["Choose account type"]
 Donor --> Verify["Submit organization documents"]
 NGO --> Verify
 Admin --> Review["Approve or reject"]
 Verify --> Review
 Review --> Publish["Publish surplus"]
 Donor --> Publish
 NGO --> Reserve["Reserve quantity and request pickup"]
 Publish --> Reserve
 Volunteer --> Accept["Accept or decline"]
 Reserve --> Accept
 Accept --> Collect["Collect food"]
 Donor --> Confirm["Confirm handover"]
 Collect --> Confirm
 Confirm --> Deliver["Deliver to NGO"]
 Volunteer --> Deliver
 Deliver --> Receive["Confirm receipt"]
 NGO --> Receive
 Receive --> Record["Log one or more distributions"]
 Admin --> Monitor["Review activity, reports and users"]
```

A volunteer can decline, leaving the request open to others. An NGO can release a reservation before volunteer acceptance. Only the listing owner can confirm the handover.
