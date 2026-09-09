# Atlassian System Design: The Backbone of Software Teams

<DifficultyBadge level="intermediate" />

Atlassian is not a single product — it is a **platform ecosystem** powering software development workflows for millions of teams globally. Its flagship products — **Jira**, **Confluence**, **Bitbucket**, and **Jira Service Management** — all share a common cloud infrastructure, identity system, and data platform.

---

## 1. Requirements

### Functional

- **Jira**: Create, assign, track, and query issues with complex workflows, custom fields, and boards (Scrum/Kanban).
- **Confluence**: Rich-text collaborative document editing with real-time co-authoring, spaces, and pages.
- **Bitbucket**: Git repository hosting with Pull Requests, code reviews, and CI/CD Pipelines.
- **Identity (Atlassian Account)**: Single Sign-On (SSO) and OAuth 2.0 across all products.
- **Marketplace**: Third-party app installation and execution within the platform (Forge/Connect).
- **Search**: Unified full-text search across issues, pages, and repositories.
- **Notifications**: Real-time in-app, email, and webhook-based notifications.

### Non-Functional

- **Multi-Tenancy**: Thousands of isolated customer organizations (tenants) on shared infrastructure.
- **High Availability**: 99.9%+ uptime SLAs for enterprise customers.
- **Scalability**: Handle teams from 5 to 500,000 users per organization.
- **Data Residency**: Store customer data in specific geographic regions (EU, US, AU).
- **Security & Compliance**: SOC 2 Type II, ISO 27001, GDPR compliance.

---

## 2. High-Level Architecture

Atlassian Cloud is built on a **multi-tenant microservices platform** running on AWS. All products share a common infrastructure backbone but operate as independent services.

```mermaid
graph TD
    User["👤 User Browser / Mobile App / API Client"] --> CDN["CDN\n(CloudFront)"]
    CDN --> Gateway["API Gateway\n(Rate Limiting · Auth)"]

    Gateway --> AtlasID["Atlassian Identity Service\n(SSO / OAuth 2.0)"]
    Gateway --> JiraService["Jira Service\n(Issues · Boards · Sprints)"]
    Gateway --> ConfluenceService["Confluence Service\n(Pages · Spaces · Comments)"]
    Gateway --> BitbucketService["Bitbucket Service\n(Git Repos · PRs · Pipelines)"]
    Gateway --> SearchService["Unified Search Service\n(Elasticsearch)"]
    Gateway --> NotifService["Notification Service\n(Email · In-app · Webhooks)"]

    subgraph "Shared Platform"
        JiraService --> TenantDB[("Per-Tenant\nPostgreSQL (Aurora)")]
        ConfluenceService --> TenantDB
        BitbucketService --> GitStorage[("Distributed Git Storage\n(S3 + custom layer)")]
        JiraService --> MediaStore[("Media & Attachments\n(S3)")]
        ConfluenceService --> MediaStore
    end

    subgraph "Data & Events"
        JiraService --> EventBus["Event Bus\n(Apache Kafka)"]
        ConfluenceService --> EventBus
        BitbucketService --> EventBus
        EventBus --> SearchService
        EventBus --> NotifService
        EventBus --> Analytics["Analytics Platform\n(Micros / Kinesis)"]
    end

    subgraph "Extensibility"
        Gateway --> ForgeRuntime["Forge App Runtime\n(Isolated FaaS)"]
        Gateway --> ConnectApps["Connect Apps\n(External Iframe)"]
    end
```

---

## 3. Multi-Tenancy Architecture

This is the most critical design challenge at Atlassian. Thousands of companies (tenants) share the same infrastructure without data leaking between them.

### Tenant Isolation Strategy

Atlassian uses a **Silo Model** for data isolation with **shared compute**:

```mermaid
graph LR
    subgraph "Shared Compute Layer (AWS EKS)"
        SVC["Jira Microservice\n(Stateless Pods)"]
    end

    subgraph "Data Layer (Siloed by Tenant)"
        SVC --> Router["Tenant Router\nTenant ID → DB Shard"]
        Router --> DB_A[("Tenant A\nAurora PostgreSQL")]
        Router --> DB_B[("Tenant B\nAurora PostgreSQL")]
        Router --> DB_C[("Tenant C\nAurora PostgreSQL")]
    end

    subgraph "Identity"
        SVC --> TenantCtx["Tenant Context\nExtracted from JWT Token"]
    end
```

**Key mechanisms:**

- Every API request carries a **JWT** containing the `tenantId` (cloud site ID).
- The **Tenant Router** maps `tenantId → database shard/cluster`.
- SQL queries are automatically scoped to the correct tenant database.
- Cross-tenant queries are architecturally **impossible** at the application layer.

---

## 4. Jira Deep Dive: Issue Tracking at Scale

### Data Model

```mermaid
erDiagram
    TENANT ||--o{ PROJECT : "has many"
    PROJECT ||--o{ ISSUE : "contains"
    PROJECT ||--o{ BOARD : "has"
    ISSUE ||--o{ COMMENT : "has"
    ISSUE ||--o{ ATTACHMENT : "has"
    ISSUE }o--|| USER : "assigned to"
    ISSUE }o--|| ISSUETYPE : "is of type"
    ISSUE }o--|| STATUS : "in state"
    ISSUE }o--o{ ISSUE : "links to (parent/child/relates)"
    ISSUE ||--o{ CUSTOMFIELDVALUE : "has"
    CUSTOMFIELD ||--o{ CUSTOMFIELDVALUE : "defines"
```

### Issue Query Language (JQL) Execution

JQL (Jira Query Language) is a powerful SQL-like query system. Processing `project = "MYAPP" AND status = "In Progress" AND assignee = currentUser()` involves:

```mermaid
sequenceDiagram
    actor User
    participant JiraFE as Jira Frontend
    participant JiraAPI as Jira API Service
    participant JQLParser as JQL Parser/Planner
    participant TenantDB as Tenant PostgreSQL
    participant Cache as Redis Cache

    User->>JiraFE: Types JQL query + hits Enter
    JiraFE->>JiraAPI: GET /rest/api/3/search?jql=...
    JiraAPI->>Cache: Check query result cache (hash of JQL + tenant)
    Cache-->>JiraAPI: Cache MISS

    JiraAPI->>JQLParser: Parse & validate JQL AST
    JQLParser-->>JiraAPI: Validated AST + execution plan
    JiraAPI->>TenantDB: Parameterized SQL with tenant_id scope
    TenantDB-->>JiraAPI: Paginated issue rows
    JiraAPI->>Cache: Store results (TTL ~30s)
    JiraAPI-->>JiraFE: JSON response (issues array)
    JiraFE-->>User: Renders issue list
```

---

## 5. Confluence Deep Dive: Real-Time Collaborative Editing

Confluence pages support multiple users editing the same document simultaneously using **Operational Transformation (OT)** — the same technique used by Google Docs.

### Collaborative Editing Flow

```mermaid
sequenceDiagram
    actor Alice
    actor Bob
    participant FE_A as Alice's Browser
    participant FE_B as Bob's Browser
    participant WSS as WebSocket Server\n(Synchrony Service)
    participant DocDB as Document Store\n(DynamoDB / PostgreSQL)

    Alice->>FE_A: Types "Hello"
    FE_A->>WSS: Send Operation: {type: insert, pos: 0, text: "Hello"}
    WSS->>WSS: Apply operation to server-side document state
    WSS->>DocDB: Persist document snapshot + op log
    WSS->>FE_B: Broadcast operation to Bob's session
    FE_B-->>Bob: Sees "Hello" appear in real-time

    Bob->>FE_B: Simultaneously types at position 5
    FE_B->>WSS: Send Operation: {type: insert, pos: 5, text: " World"}
    WSS->>WSS: OT: Transform Bob's op against Alice's pending ops
    WSS->>FE_A: Broadcast transformed operation
    FE_A-->>Alice: Sees " World" appended correctly
```

**Key component — Synchrony**: Atlassian's **Synchrony** service is a dedicated Node.js-based WebSocket server responsible for managing collaborative sessions. It maintains an in-memory representation of each active document and resolves conflicts using OT before persisting.

---

## 6. Bitbucket Deep Dive: Git Hosting

Bitbucket's architecture for storing Git repositories mirrors problems solved by GitHub, but with Atlassian's pipeline integration as a first-class feature.

```mermaid
graph TD
    Developer["👤 Developer\n(git push / git clone)"] --> LB["Load Balancer\n(Git over SSH or HTTPS)"]
    LB --> GitFrontend["Git Frontend\n(Protocol Handlers)"]

    subgraph "Repository Routing"
        GitFrontend --> RepoLocator["Repository Locator Service\n(repo_uuid → storage node)"]
        RepoLocator --> ZookeeperMeta["ZooKeeper / Metadata Store\n(repo location registry)"]
    end

    subgraph "Git Storage Cluster"
        RepoLocator --> StorageNode1["Storage Node A\n(Primary)"]
        StorageNode1 -->|"Async Replication"| StorageNode2["Storage Node B\n(Replica)"]
        StorageNode1 --> S3Backup["S3\n(Periodic Pack Backups)"]
    end

    subgraph "Pipelines (CI/CD)"
        GitFrontend --> PipelinesService["Pipelines Service"]
        PipelinesService --> DockerRunner["Isolated Docker Runner\n(per pipeline step)"]
        DockerRunner --> ArtifactStore["Artifact Store\n(S3)"]
    end
```

---

## 7. Atlassian Search: Unified Full-Text Search

Search spans **Jira issues**, **Confluence pages**, and **Bitbucket code** — a massive indexing challenge.

```mermaid
flowchart LR
    subgraph "Indexing Pipeline (Async)"
        Kafka["Kafka Event Bus\n(content.updated events)"] --> Indexer["Search Indexer Service"]
        Indexer --> NLP["NLP Preprocessing\n(Tokenization · Stemming)"]
        NLP --> ESCluster["Elasticsearch Cluster\n(per-tenant indices)"]
    end

    subgraph "Query Path (Sync)"
        User["User Search Query"] --> SearchAPI["Search API"]
        SearchAPI --> TenantCtx["Inject Tenant Filter\n(tenant_id = ?)"]
        TenantCtx --> ESCluster
        ESCluster --> RankedResults["Ranked Results\n(BM25 + ML Boost)"]
        RankedResults --> User
    end
```

- **Index isolation**: Each tenant has its own Elasticsearch index namespace (`jira-{tenantId}`, `confluence-{tenantId}`).
- **Near-real-time**: Updates propagate to search within seconds via Kafka consumers.
- **ML re-ranking**: Recent Atlassian Intelligence features use click-through signals to boost personalized results.

---

## 8. Forge: Atlassian's App Platform (FaaS)

Atlassian Marketplace has 5,000+ apps. **Forge** is their serverless, sandboxed runtime for 3rd-party apps.

```mermaid
graph TD
    DevApp["App Developer\nforge deploy"] --> ForgeRegistry["Forge Registry\n(App Manifests)"]
    ForgeRegistry --> Scheduler["Invocation Scheduler"]

    UserTrigger["User Action\n(UI button click / webhook)"] --> ForgeGateway["Forge API Gateway"]
    ForgeGateway --> Scheduler
    Scheduler --> Isolate["V8 Isolate Sandbox\n(per-invocation)"]
    Isolate --> AppCode["App Code Execution\n(JS/TS Runtime)"]
    AppCode --> ForgeAPI["Forge APIs\n(requestJira, storage, fetch)"]
    ForgeAPI --> JiraService["Jira / Confluence\nServices (internal)"]
    AppCode --> ForgeStorage["Forge Storage\n(per-tenant KV store)"]
```

- **Security**: Each app invocation runs in a **V8 Isolate** — no file system access, no arbitrary network calls (only allowlisted domains).
- **Tenancy**: Forge Storage is automatically scoped to the current tenant — apps cannot access another tenant's data.
- **Cold start mitigation**: Forge pre-warms isolates for high-traffic apps, similar to Lambda's provisioned concurrency.

---

## 9. Implementation Example: Jira Issue Service

This TypeScript example demonstrates a simplified Jira issue service with tenant isolation, caching, and event publishing.

```typescript
import { Kafka, Producer } from "kafkajs";
import { createClient, RedisClientType } from "redis";

// ─── Types ────────────────────────────────────────────────────────────────────

interface TenantContext {
  tenantId: string;
  userId: string;
}

interface Issue {
  id: string;
  key: string; // e.g. "PROJ-123"
  summary: string;
  status: "Todo" | "In Progress" | "Done";
  assigneeId: string | null;
  projectId: string;
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface CreateIssuePayload {
  summary: string;
  projectId: string;
  assigneeId?: string;
}

// ─── Infrastructure (Simulated) ───────────────────────────────────────────────

// Simulates per-tenant database shards (in production: routed via tenant ID)
const tenantDatabases = new Map<string, Map<string, Issue>>();

function getTenantDB(tenantId: string): Map<string, Issue> {
  if (!tenantDatabases.has(tenantId)) {
    tenantDatabases.set(tenantId, new Map());
  }
  return tenantDatabases.get(tenantId)!;
}

// ─── Issue Service ────────────────────────────────────────────────────────────

class JiraIssueService {
  private cache: Map<string, Issue> = new Map(); // Simulates Redis cache
  private issueCounters: Map<string, Map<string, number>> = new Map(); // tenant → project → counter

  /**
   * Generates Jira-style issue key like "PROJ-42"
   * Each project has an auto-incrementing counter per tenant (stored in DB)
   */
  private getNextIssueKey(tenantId: string, projectId: string): string {
    if (!this.issueCounters.has(tenantId)) {
      this.issueCounters.set(tenantId, new Map());
    }
    const projectCounters = this.issueCounters.get(tenantId)!;
    const current = projectCounters.get(projectId) ?? 0;
    const next = current + 1;
    projectCounters.set(projectId, next);
    return `${projectId.toUpperCase()}-${next}`;
  }

  /**
   * Creates a new issue — scoped to the tenant's database shard.
   */
  async createIssue(
    ctx: TenantContext,
    payload: CreateIssuePayload
  ): Promise<Issue> {
    const { tenantId, userId } = ctx;
    const db = getTenantDB(tenantId); // Route to correct tenant shard

    const issueKey = this.getNextIssueKey(tenantId, payload.projectId);
    const issue: Issue = {
      id: `issue-${crypto.randomUUID()}`,
      key: issueKey,
      summary: payload.summary,
      status: "Todo",
      assigneeId: payload.assigneeId ?? null,
      projectId: payload.projectId,
      tenantId, // Always stored with tenantId for audit/compliance
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // 1. Persist to tenant-scoped DB
    db.set(issue.id, issue);

    // 2. Publish event for Search indexing & Notifications
    await this.publishEvent("issue.created", { issue, actorId: userId });

    console.log(
      `✅ [${tenantId}] Created issue: ${issue.key} — "${issue.summary}"`
    );
    return issue;
  }

  /**
   * Fetches an issue with a Redis-style cache.
   * Cache key includes tenantId to prevent cross-tenant cache poisoning.
   */
  async getIssue(ctx: TenantContext, issueId: string): Promise<Issue | null> {
    const cacheKey = `${ctx.tenantId}:issue:${issueId}`; // Namespace by tenant!

    // 1. Check cache
    if (this.cache.has(cacheKey)) {
      console.log(`⚡ [Cache HIT] ${cacheKey}`);
      return this.cache.get(cacheKey)!;
    }

    // 2. Fetch from tenant DB (tenant routing enforced)
    const db = getTenantDB(ctx.tenantId);
    const issue = db.get(issueId) ?? null;

    if (issue) {
      this.cache.set(cacheKey, issue); // Populate cache (TTL would apply in production)
      console.log(`🗄️  [Cache MISS → DB] ${cacheKey}`);
    }

    return issue;
  }

  /**
   * Transition an issue's status through a workflow.
   * Jira validates allowed transitions before applying.
   */
  async transitionIssue(
    ctx: TenantContext,
    issueId: string,
    newStatus: Issue["status"]
  ): Promise<Issue | null> {
    const issue = await this.getIssue(ctx, issueId);
    if (!issue) return null;

    const allowedTransitions: Record<Issue["status"], Issue["status"][]> = {
      Todo: ["In Progress"],
      "In Progress": ["Done", "Todo"],
      Done: [],
    };

    if (!allowedTransitions[issue.status].includes(newStatus)) {
      throw new Error(
        `Invalid transition: ${issue.status} → ${newStatus} for issue ${issue.key}`
      );
    }

    issue.status = newStatus;
    issue.updatedAt = new Date();

    // Invalidate cache on write
    const cacheKey = `${ctx.tenantId}:issue:${issueId}`;
    this.cache.delete(cacheKey);

    // Publish event for notifications ("@alice, PROJ-5 moved to Done")
    await this.publishEvent("issue.transitioned", {
      issue,
      previousStatus: issue.status,
      newStatus,
      actorId: ctx.userId,
    });

    console.log(
      `🔄 [${ctx.tenantId}] ${issue.key}: ${issue.status} → ${newStatus}`
    );
    return issue;
  }

  /**
   * Simulates publishing to Kafka event bus.
   * In production: Kafka Producer sends to 'jira.events' topic.
   * Consumers: Search Indexer, Notification Service, Analytics
   */
  private async publishEvent(
    eventType: string,
    payload: object
  ): Promise<void> {
    // Simulated Kafka publish
    console.log(
      `📨 [Kafka] Event: ${eventType}`,
      JSON.stringify(payload, null, 2)
    );
  }
}

// ─── Demo ─────────────────────────────────────────────────────────────────────

async function runDemo() {
  const service = new JiraIssueService();

  // Tenant A context
  const ctxA: TenantContext = {
    tenantId: "tenant-acme-corp",
    userId: "user-alice",
  };
  // Tenant B context (completely isolated)
  const ctxB: TenantContext = { tenantId: "tenant-globex", userId: "user-bob" };

  console.log("\n=== TENANT A: ACME Corp ===");
  const issue1 = await service.createIssue(ctxA, {
    summary: "Implement OAuth 2.0 login flow",
    projectId: "AUTH",
    assigneeId: "user-alice",
  });

  const issue2 = await service.createIssue(ctxA, {
    summary: "Fix null pointer in payment service",
    projectId: "PAYMENT",
  });

  console.log("\n--- Fetching issue (will miss cache first time) ---");
  await service.getIssue(ctxA, issue1.id);
  console.log("--- Fetching again (should HIT cache) ---");
  await service.getIssue(ctxA, issue1.id);

  console.log("\n--- Transitioning issue status ---");
  await service.transitionIssue(ctxA, issue1.id, "In Progress");

  console.log("\n=== TENANT B: Globex (Isolated) ===");
  const issue3 = await service.createIssue(ctxB, {
    summary: "Set up Kubernetes cluster",
    projectId: "INFRA",
  });

  // Prove isolation: Tenant B CANNOT access Tenant A's issues
  console.log("\n--- Proving tenant isolation ---");
  const crossTenantAttempt = await service.getIssue(ctxB, issue1.id);
  console.log(
    `Tenant B trying to access Tenant A's issue: ${crossTenantAttempt === null ? "✅ Blocked (null)" : "❌ BREACH!"}`
  );
}

runDemo().catch(console.error);
```

**Sample Output:**

```
=== TENANT A: ACME Corp ===
✅ [tenant-acme-corp] Created issue: AUTH-1 — "Implement OAuth 2.0 login flow"
✅ [tenant-acme-corp] Created issue: PAYMENT-1 — "Fix null pointer in payment service"

--- Fetching issue (will miss cache first time) ---
🗄️  [Cache MISS → DB] tenant-acme-corp:issue:issue-xxx
--- Fetching again (should HIT cache) ---
⚡ [Cache HIT] tenant-acme-corp:issue:issue-xxx

--- Transitioning issue status ---
🔄 [tenant-acme-corp] AUTH-1: Todo → In Progress

=== TENANT B: Globex (Isolated) ===
✅ [tenant-globex] Created issue: INFRA-1 — "Set up Kubernetes cluster"

--- Proving tenant isolation ---
Tenant B trying to access Tenant A's issue: ✅ Blocked (null)
```

---

## 10. Notification System

Atlassian's notification system must deliver millions of emails and in-app alerts with configurable user preferences.

```mermaid
flowchart TD
    Kafka["Kafka Event Bus\n(issue.created, issue.updated...)"] --> NotifConsumer["Notification Consumer\n(per event type)"]
    NotifConsumer --> PrefService["User Preference Service\n(What does this user want notified?)"]
    PrefService --> FanOut["Fan-Out Service\n(1 event → N recipients)"]

    FanOut --> EmailQueue["Email Queue\n(SQS)"]
    FanOut --> InAppQueue["In-App Queue\n(SQS)"]
    FanOut --> WebhookQueue["Webhook Queue\n(SQS)"]
    FanOut --> MobileQueue["Mobile Push Queue\n(SQS)"]

    EmailQueue --> SES["AWS SES\n(Email Delivery)"]
    InAppQueue --> PushService["In-App Push\n(WebSocket / SSE)"]
    WebhookQueue --> WebhookDispatcher["Webhook Dispatcher\n(Retry with exponential backoff)"]
    MobileQueue --> APNs_GCM["APNs / FCM\n(iOS · Android)"]
```

**Digest Batching**: To prevent flooding users who are @mentioned 50 times in an active PR discussion, Atlassian batches notifications within a **5-minute window** before sending a single digest email.

---

## 11. Data Residency Architecture

Enterprise customers (e.g., German banks, Australian government) require data to stay within specific geographies.

```mermaid
graph TD
    Global["Global Control Plane\n(Atlassian Account · DNS · Config)"]

    Global --> USRegion["🇺🇸 US Region\n(AWS us-east-1)\nUS Tenant Data"]
    Global --> EURegion["🇪🇺 EU Region\n(AWS eu-central-1)\nEU Tenant Data"]
    Global --> AURegion["🇦🇺 AU Region\n(AWS ap-southeast-2)\nAU Tenant Data"]

    USRegion --> US_DB[("US PostgreSQL Clusters")]
    EURegion --> EU_DB[("EU PostgreSQL Clusters")]
    AURegion --> AU_DB[("AU PostgreSQL Clusters")]

    Global -.->|"Metadata Only\n(no content)"| GlobalMeta[("Global Metadata\n(tenant → region mapping)")]
```

The **Global Control Plane** stores only the routing metadata (which region a tenant belongs to). All content data — issues, pages, comments, attachments — never leaves the assigned region.

---

## 12. Summary: Atlassian Architecture Trade-offs

| Component                 | Choice                                | Rationale                                                                               |
| :------------------------ | :------------------------------------ | :-------------------------------------------------------------------------------------- |
| **Multi-Tenancy**         | Siloed databases + shared compute     | Prevents data leakage while keeping infrastructure costs manageable                     |
| **Collaborative Editing** | Operational Transformation (OT)       | Well-understood algorithm; handles concurrent edits without requiring distributed locks |
| **Search**                | Elasticsearch with per-tenant indices | Tenant isolation at index level; flexible full-text scoring                             |
| **Event Bus**             | Apache Kafka                          | Decouples services; enables replay for Search re-indexing and Analytics                 |
| **App Platform**          | V8 Isolates (Forge)                   | Sandboxed execution without overhead of full containers; ~ms cold starts                |
| **Data Residency**        | Regional AWS deployments              | Satisfies enterprise compliance without rebuilding application logic                    |
| **Caching**               | Redis with tenant-namespaced keys     | Prevents cross-tenant cache poisoning; fast JQL result reuse                            |
| **Git Storage**           | Custom layer over S3                  | Object storage cost savings for large repos; S3 durability (11 nines)                   |

---

## 13. Key Lessons from Atlassian's Architecture

1. **Multi-tenancy is not an afterthought**: Atlassian baked tenant isolation into every layer — JWT tokens, database routing, cache keys, Elasticsearch index names, and Forge storage APIs all carry `tenantId`.

2. **Events drive decoupling**: By publishing all mutations to Kafka, Atlassian's Search, Notifications, and Analytics systems can evolve independently without tight coupling to core services.

3. **Compliance shapes architecture**: Data residency requirements forced Atlassian to build regional deployments years before many competitors — a major engineering investment that became a competitive advantage.

4. **Extensibility is a product**: The Forge platform treats security (V8 isolates, network allowlists) and tenancy (automatic data scoping) as platform responsibilities, not app developer responsibilities — reducing the blast radius of bad marketplace apps.

5. **Operational Transformation is hard**: Confluence's real-time collaboration was one of the hardest engineering challenges. OT requires a central server (Synchrony) to serialize operations — this is why purely P2P collaborative editors often use CRDTs instead.
