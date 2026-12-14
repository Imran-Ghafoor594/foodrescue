# Activity diagrams

## Stock reservation

```mermaid
flowchart TD
 A["Validate NGO and quantity"] --> B["Lock donation FOR UPDATE"]
 B --> C{"Active donor, available stock and time left?"}
 C -->|No| D["Roll back and report conflict"]
 C -->|Yes| E{"Enough stock?"}
 E -->|No| D
 E -->|Yes| F["Subtract amount and insert claim"]
 F --> G["Write notices and audit"]
 G --> H["Commit and notify connected users"]
```

## Claim lifecycle

```mermaid
stateDiagram-v2
 [*] --> RESERVED
 RESERVED --> CANCELLED
 RESERVED --> REQUESTED
 REQUESTED --> CANCELLED
 REQUESTED --> ASSIGNED
 ASSIGNED --> COLLECTED
 COLLECTED --> IN_TRANSIT
 IN_TRANSIT --> DELIVERED
 DELIVERED --> RECEIVED
 RECEIVED --> RECEIVED: Partial distribution
 RECEIVED --> DISTRIBUTED: Last portion
 DISTRIBUTED --> [*]
```

The server checks use-by before progressing. Collection requires time left before the collection deadline. If food expires in transit, do not distribute it. Report the claim ID to support. There is no automatic reassignment or disposal workflow.
