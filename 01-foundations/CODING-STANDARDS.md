---
title: CODING STANDARDS
related:
  - foundations/authentication-authorization
  - foundations/clustering-fundamentals-deep-dive
  - foundations/clustering-fundamentals
  - foundations/design-patterns
  - foundations/dns-lookup
---

# Engineering Coding Standards

<DifficultyBadge level="beginner" />

> **Code is read far more often than it is written.** Clear, consistent coding standards eliminate style debates, catch entire classes of security and concurrency bugs before deployment, and let any software engineer safely modify any service on day one.

**Scope:** JavaScript / TypeScript (Node.js & Frontend), Go, Java, SQL, and CI/CD Governance

---

## Table of Contents

1. [Why Coding Standards Matter & Enforcement Flow](#why-coding-standards-matter)
2. [Part 1: Universal Engineering Principles](#part-1-universal-engineering-principles)
   - [1.1 Core Priorities & Decision Hierarchy](#11-core-priorities)
   - [1.2 Naming & Self-Documenting Code](#12-naming)
   - [1.3 Comments & Documentation (Explain _Why_, Not _What_)](#13-comments-and-documentation)
   - [1.4 Guard Clauses & Shallow Control Flow](#14-guard-clauses)
   - [1.5 Defensive Error Handling & Structured Logging](#15-error-handling)
   - [1.6 Security Baseline (Validation, Injection & PII)](#16-security-baseline)
   - [1.7 Deterministic Testing & Regression Coverage](#17-testing)
   - [1.8 Version Control & Code Review Workflow](#18-version-control-and-code-review)
3. [Part 2: Language & Architecture Standards](#part-2-language-standards)
   - [2.1 JavaScript / TypeScript (Feature Modules & Async Hygiene)](#21-javascript-typescript)
   - [2.2 Go, Java & SQL (Zero-Downtime Migrations)](#22-go-java-sql)
4. [Part 3: Tooling, Enforcement & Trade-Offs](#tooling--enforcement)
5. [Part 4: Interactive Refactoring Playground & Governance](#interactive-playground)
6. [Knowledge Check](#knowledge-check)

---

## Why Coding Standards Matter & Enforcement Flow {#why-coding-standards-matter}

Without automated standards, engineering teams drift into **inconsistent idioms**, **silent failures**, and **bikeshedding during PR reviews**. Anything a machine can verify (formatting, unused variables, type safety, SQL parameterization, test passes) should be automated so humans review **architecture, edge cases, and business correctness**.

```mermaid
flowchart LR
    IDE["1. Local IDE<br/>(Prettier + ESLint on Save)"] --> Hook["2. Pre-Commit Hook<br/>(Format + Lint Staged Files)"]
    Hook --> CI["3. Automated CI Gate<br/>(Typecheck + Unit Tests + Security Scan)"]
    CI -->|"Pass"| Review["4. Human PR Review<br/>(Design, Logic, Edge Cases)"]
    CI -->|"Fail"| Fix["Blocked: Fix Locally"]
    Review -->|"Approved"| Main["5. Merge to main"]
```

---

## Part 1: Universal Engineering Principles {#part-1-universal-engineering-principles}

### 1.1 Core Priorities & Decision Hierarchy {#11-core-priorities}

When two engineering goals conflict during implementation, resolve them in this strict priority order:

| Priority | Principle       | Meaning in Practice                                                                     |
| :------- | :-------------- | :-------------------------------------------------------------------------------------- |
| **1**    | **Correctness** | Handles valid inputs, boundary cases, and failures accurately without corrupting data.  |
| **2**    | **Security**    | Validates untrusted input, parameterizes queries, and never leaks secrets or PII.       |
| **3**    | **Readability** | Another engineer (or future-you during a 3 AM outage) understands it in one pass.       |
| **4**    | **Consistency** | Matches existing repo conventions rather than introducing personal one-off styles.      |
| **5**    | **Simplicity**  | Chooses clear, boring code over clever abstractions until a real use case demands more. |
| **6**    | **Performance** | Optimizes bottlenecks proven by profiling and metrics, not premature micro-hacks.       |

---

### 1.2 Naming & Self-Documenting Code {#12-naming}

**All Use Cases:**

- **Functions & Methods:** Describe _what_ the business action does (`getActiveSubscribers()`), not _how_ it loops (`loopUsersAndFilter()`).
- **Boolean Variables & Flags:** Read naturally as yes/no questions (`isEmailVerified`, `hasAdminRole`, `canRetryRequest`).
- **Constants & Limits:** Express units explicitly (`REQUEST_TIMEOUT_MS = 5000`, `MAX_UPLOAD_BYTES = 5_242_880`) so callers never guess seconds vs. milliseconds.
- **No Cryptic Abbreviations:** Domain-standard acronyms (`id`, `url`, `http`, `ttl`) are fine; ad-hoc shorthand (`usrCnt`, `txnMgr2`, `d`) forces readers to decode context.

```javascript
// ❌ BAD: Cryptic names, ambiguous timeout unit, Boolean doesn't read as a question
function proc(d, f, t = 30) {
  if (!f) return [];
  return d.filter((x) => x.st === 1 && Date.now() - x.ts < t * 1000);
}

// ✅ GOOD: Intent, units, and domain vocabulary are crystal clear
const DEFAULT_SESSION_TTL_MS = 30_000;

function getActiveSessions(
  sessions,
  { isFeatureEnabled, ttlMs = DEFAULT_SESSION_TTL_MS }
) {
  if (!isFeatureEnabled) return [];
  const cutoffTimestampMs = Date.now() - ttlMs;
  return sessions.filter(
    (session) =>
      session.status === "ACTIVE" && session.lastSeenAtMs >= cutoffTimestampMs
  );
}

const sample = [
  { id: "s1", status: "ACTIVE", lastSeenAtMs: Date.now() - 5000 },
];
console.log(
  "Active:",
  getActiveSessions(sample, { isFeatureEnabled: true }).length
);
```

---

### 1.3 Comments & Documentation (Explain _Why_, Not _What_) {#13-comments-and-documentation}

**All Use Cases:**

- **Public Service / Module APIs:** Document purpose, parameters, return shape, and thrown errors using JSDoc/TSDoc.
- **Non-Obvious Workarounds:** Explain _why_ a seemingly strange line exists (e.g., race condition, third-party bug, cache stampede guard).
- **Actionable `TODO`s:** Always include an owner and ticket (`// TODO(sroy): switch to cursor pagination — SDM-412`).
- **Delete Dead Code:** Never leave commented-out code blocks behind; Git history is your archive.

```javascript
/**
 * Reserves inventory atomically with an optimistic version check.
 * @param {string} sku - Product SKU identifier.
 * @param {number} quantity - Positive integer count to reserve.
 * @returns {Promise<{ reservationId: string, remaining: number }>}
 * @throws {Error} When quantity is invalid or stock is exhausted.
 */
async function reserveInventory(sku, quantity) {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new Error(`Invalid reservation quantity: ${quantity}`);
  }

  // WHY: Wait 50ms jitter before retry so concurrent flash-sale workers
  // don't collide again on the exact same optimistic lock version.
  const jitterMs = Math.floor(Math.random() * 50);
  return { reservationId: `res_${sku}_${jitterMs}`, remaining: 10 - quantity };
}

console.log(await reserveInventory("SKU-99", 2));
```

---

### 1.4 Guard Clauses & Shallow Control Flow {#14-guard-clauses}

Deeply nested `if / else` blocks ("arrow code") force engineers to track 4–5 mental conditions simultaneously. Validate edge cases and return early at the top of every function.

```mermaid
flowchart LR
    subgraph Bad["Deep Nesting (Hard to Trace)"]
        B1["if user"] --> B2["if active"] --> B3["if balance >= price"] --> B4["Charge Card"]
    end
    subgraph Good["Flat Guard Clauses (Linear Path)"]
        G1["!user -> throw 401"] --> G2["!active -> throw 403"] --> G3["balance < price -> throw 402"] --> G4["Charge Card"]
    end
```

```javascript
// ❌ BAD: Deep nesting hides the happy path
function processOrderBad(user, order) {
  if (user) {
    if (user.isActive) {
      if (order && order.items.length > 0) {
        return { ok: true, total: order.totalCents };
      } else {
        throw new Error("Order is empty");
      }
    } else {
      throw new Error("Account suspended");
    }
  } else {
    throw new Error("Unauthorized");
  }
}

// ✅ GOOD: Guard clauses fail fast; happy path stays unindented
function processOrder(user, order) {
  if (!user) throw new Error("Unauthorized");
  if (!user.isActive) throw new Error("Account suspended");
  if (!order?.items?.length) throw new Error("Order is empty");

  return { ok: true, total: order.totalCents };
}

console.log(
  processOrder({ isActive: true }, { items: ["book"], totalCents: 1999 })
);
```

---

### 1.5 Defensive Error Handling & Structured Logging {#15-error-handling}

**All Use Cases:**

- **Never Swallow Errors:** Empty `catch (e) {}` blocks silently corrupt state and hide production outages.
- **Separate Expected vs. Unexpected Failures:** Validation/not-found errors (`4xx`) are normal operational outcomes (`warn`/`info` log); unhandled bugs or DB outages (`5xx`) trigger alerts (`error` log with stack trace) and return generic messages to clients without leaking stack traces.
- **Contextual Wrapping:** Preserve the root `cause` when rethrowing (`new Error("Billing failed", { cause: err })`).

```mermaid
flowchart TD
    Op["Service Operation"] --> Try{"Throws Error?"}
    Try -->|"No"| Ok["200 / 201 Success"]
    Try -->|"Yes"| Kind{"isOperational (AppError)?"}
    Kind -->|"Yes (400, 404, 409)"| LogWarn["Log WARN with context + requestId"] --> Client4xx["Return safe client error message"]
    Kind -->|"No (Unexpected Bug / DB Crash)"| LogErr["Log ERROR + Stack + Alert On-Call"] --> Client500["Return generic 500 Internal Error"]
```

```javascript
class AppError extends Error {
  constructor(
    message,
    {
      statusCode = 500,
      code = "INTERNAL_ERROR",
      isOperational = true,
      cause,
    } = {}
  ) {
    super(message, { cause });
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
  }
}

function handleApiError(err, requestId) {
  if (err instanceof AppError && err.isOperational) {
    console.warn(
      JSON.stringify({
        level: "warn",
        requestId,
        code: err.code,
        msg: err.message,
      })
    );
    return {
      status: err.statusCode,
      body: { error: err.code, message: err.message, requestId },
    };
  }
  // Unexpected crash: log full detail internally, hide internals from external caller
  console.error(
    JSON.stringify({
      level: "error",
      requestId,
      msg: err.message,
      stack: err.stack,
    })
  );
  return {
    status: 500,
    body: {
      error: "INTERNAL_ERROR",
      message: "Something went wrong",
      requestId,
    },
  };
}

console.log(
  handleApiError(
    new AppError("User not found", { statusCode: 404, code: "NOT_FOUND" }),
    "req-1"
  )
);
console.log(
  handleApiError(new TypeError("Cannot read properties of undefined"), "req-2")
    .status
);
```

---

### 1.6 Security Baseline (Validation, Injection & PII) {#16-security-baseline}

**All Use Cases:**

- **Schema Allowlisting (No Mass Assignment):** Never copy raw request payloads directly into DB models (`User.create(req.body)` lets attackers inject `role: "admin"`). Extract explicitly allowed fields.
- **Parameterized Queries Always:** Use `$1, $2` bindings—never string template SQL concatenation.
- **Secrets & PII Hygiene:** Fetch secrets from environment/secrets managers; redact tokens, passwords, emails, and credit cards before writing logs.

```mermaid
sequenceDiagram
    participant Client as Untrusted Client
    participant API as API Validation Layer
    participant Log as Structured Logger
    participant DB as PostgreSQL

    Client->>API: POST /users { email, password, role: "admin" }
    API->>API: Allowlist & Validate (drop unauthorized "role")
    API->>Log: Log signup event (redact password & PII)
    API->>DB: EXECUTE "INSERT INTO users(email) VALUES ($1)" [email]
    DB-->>API: Row created safely
```

```javascript
// ❌ VULNERABLE: SQL injection + mass assignment + logging raw password
// const sql = `SELECT * FROM users WHERE email = '${req.body.email}'`;
// await db.createUser(req.body);
// console.log("Login attempt:", req.body);

// ✅ SECURE: Allowlist fields, redact sensitive keys, parameterize SQL
const SENSITIVE_KEYS = new Set(["password", "token", "secret", "apiKey"]);

function sanitizeForLog(payload) {
  return Object.fromEntries(
    Object.entries(payload).map(([k, v]) => [
      k,
      SENSITIVE_KEYS.has(k) ? "[REDACTED]" : v,
    ])
  );
}

function parseCreateUserPayload(rawBody) {
  if (typeof rawBody?.email !== "string" || !rawBody.email.includes("@")) {
    throw new Error("Valid email is required");
  }
  // Explicit allowlist blocks privilege escalation (ignores injected role/isAdmin)
  return {
    email: rawBody.email.trim().toLowerCase(),
    displayName: String(rawBody.displayName || ""),
  };
}

const cleanInput = parseCreateUserPayload({
  email: "Alice@Example.com",
  role: "admin",
});
console.log("Safe input:", cleanInput);
console.log(
  "Safe log:",
  sanitizeForLog({ email: cleanInput.email, password: "hunter2" })
);
```

---

### 1.7 Deterministic Testing & Regression Coverage {#17-testing}

**All Use Cases:**

- **Follow Arrange–Act–Assert (AAA):** Clearly separate setup, execution, and assertions.
- **Zero Shared Mutable State & No Flaky Sleeps:** Inject clocks (`nowFn`), ID generators, and mock repositories instead of mutating module globals or waiting with `setTimeout(100)`.
- **Behavior-Driven Test Names:** `returns_404_when_order_missing`, not `testOrder2`.
- **Regression Rule:** Every production bug fix must ship with a test that fails before the fix and passes after.

```mermaid
flowchart TB
    E2E["E2E Smoke Tests (Few, Critical Flows)"] --> Int["Integration Tests (Real DB / HTTP Contracts)"]
    Int --> Unit["Unit Tests (Many, Fast, Isolated, Deterministic)"]
```

```javascript
// Deterministic service accepts injected clock (defaulting to Date.now in prod)
function isTokenExpired(issuedAtMs, ttlMs, nowMs = Date.now()) {
  return nowMs - issuedAtMs >= ttlMs;
}

// Deterministic Arrange-Act-Assert unit check (never depends on real wall-clock sleep)
function runTest() {
  const issuedAt = 1_700_000_000_000;
  const ttl = 60_000;

  if (isTokenExpired(issuedAt, ttl, issuedAt + 59_999) !== false)
    throw new Error("Expected valid");
  if (isTokenExpired(issuedAt, ttl, issuedAt + 60_000) !== true)
    throw new Error("Expected expired");
  console.log("Deterministic test passed!");
}

runTest();
```

---

### 1.8 Version Control & Code Review Workflow {#18-version-control-and-code-review}

- **Small Focused PRs:** Keep PRs under ~300 lines so reviewers catch logic bugs in under 20 minutes.
- **Imperative Commit Messages:** Describe _what_ and _why_ (`feat: add idempotency key check on checkout`, not `wip fixes`).
- **Branch Protection:** No direct pushes to `main`; every merge requires passing CI and peer approval.
- **Respectful Actionable Reviews:** Critique code, not people. Distinguish **blocking** issues (correctness, security) from optional **nits** (`nit: could extract helper`).

---

## Part 2: Language & Architecture Standards {#part-2-language-standards}

### 2.1 JavaScript / TypeScript (Feature Modules & Async Hygiene) {#21-javascript-typescript}

**Key Rules:**

- **Strict TypeScript:** Enable `"strict": true`; forbid `any` without a justifying comment (prefer `unknown` + type narrowing).
- **Modern Declarations:** Always `const` by default, `let` only when reassigned, never `var`.
- **Concurrency & `async/await`:** Use `async/await` over chained `.then()`; parallelize independent I/O with `Promise.all` / `Promise.allSettled` instead of sequential `await` waterfalls.
- **Named Exports:** Prefer named exports (`export function createOrder`) over default exports for clean IDE refactoring and grep-ability.
- **Organize by Feature, Not Technical Layer:** At scale, grouping by business domain prevents sprawling `controllers/` and `utils/` dumping grounds.

```mermaid
flowchart LR
    subgraph Bad["Layer Grouping (Coupled Dumping Grounds)"]
        L1["controllers/ (40 files)"]
        L2["services/ (40 files)"]
        L3["models/ (40 files)"]
    end
    subgraph Good["Feature / Domain Modules (Cohesive)"]
        F1["billing/<br/>routes.ts, service.ts, repo.ts, billing.test.ts"]
        F2["auth/<br/>routes.ts, service.ts, jwt.ts, auth.test.ts"]
    end
```

```javascript
// ✅ Avoid sequential await waterfalls when calls are independent
async function loadDashboard(userId, fetchUser, fetchOrders, fetchAlerts) {
  const [user, orders, alertsResult] = await Promise.all([
    fetchUser(userId),
    fetchOrders(userId),
    fetchAlerts(userId).catch(() => []), // graceful degradation for non-critical widget
  ]);
  return { user, orders, alerts: alertsResult };
}

const dash = await loadDashboard(
  "u1",
  async (id) => ({ id, name: "Sara" }),
  async () => [{ id: "o1" }],
  async () => {
    throw new Error("Alerts service down");
  }
);
console.log("Dashboard loaded gracefully:", dash);
```

---

### 2.2 Go, Java & SQL (Zero-Downtime Migrations) {#22-go-java-sql}

| Language | Idiomatic Core Rules                                                                                                                                                                                                        |
| :------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Go**   | Mandatory `gofmt`/`goimports`; errors are values wrapped with context (`fmt.Errorf("load user: %w", err)`); small consumer-defined interfaces (1–3 methods); `internal/` for private packages; no `utils/` package.         |
| **Java** | Google Java Style (`Spotless`/`Checkstyle`); `final` fields & immutable collections; `Optional<T>` instead of `null` returns; constructor Dependency Injection over static singletons; domain packages (`com.org.billing`). |
| **SQL**  | Uppercase keywords (`SELECT`, `FROM`, `WHERE`), lowercase `snake_case` tables/columns; **never `SELECT *`** in app code; parameterized queries always; explicit indexes for `WHERE`/`JOIN`/`ORDER BY` columns.              |

#### Zero-Downtime SQL Migrations (Expand & Contract)

Renaming or dropping a column directly breaks running application containers during rolling deployments. Always use the **Expand & Contract** pattern:

```mermaid
flowchart LR
    S1["1. EXPAND<br/>Add new nullable column<br/>(old code still works)"] --> S2["2. DUAL-WRITE & BACKFILL<br/>Deploy app writing both<br/>Backfill old rows"]
    S2 --> S3["3. SWITCH READS<br/>Deploy app reading<br/>only from new column"]
    S3 --> S4["4. CONTRACT<br/>Drop old column safely<br/>in next release"]
```

---

## Part 3: Tooling, Enforcement & Trade-Offs {#tooling--enforcement}

| Stack       | Formatter                         | Linter / Static Analysis   | Required CI Gate                                       |
| :---------- | :-------------------------------- | :------------------------- | :----------------------------------------------------- |
| **JS / TS** | `Prettier`                        | `ESLint` + `tsc --noEmit`  | Fail PR on format, lint, type, or test failure         |
| **Go**      | `gofmt` / `goimports`             | `go vet` + `golangci-lint` | Fail PR on vet, race detector (`-race`), or lint error |
| **Java**    | `Spotless` / `google-java-format` | `Checkstyle` / `SpotBugs`  | Fail PR on style, static analysis, or JUnit failure    |
| **SQL**     | `sqlfmt`                          | `sqlfluff`                 | Require Expand/Contract review on schema migrations    |

<TradeOffTable
  left-title="Engineering Choice"
  left-tagline="Standard Practice"
  right-title="Trade-Off & Architectural Why"
  right-tagline="When & How to Apply"
  :rows="[
    {
      label: 'Automated Formatting vs. Review Comments',
      left: 'Enforce Prettier / gofmt in pre-commit + CI.',
      right: 'Zero manual formatting nitpicks; frees reviewers for architecture.',
      why: 'Formatting debates waste senior engineering time and create noisy git diffs. Automation makes formatting deterministic.'
    },
    {
      label: 'Feature Folders vs. Layer Folders',
      left: 'Group by business domain (billing/, auth/).',
      right: 'Higher cohesion; easy to extract a domain into a microservice later.',
      why: 'Layer folders (controllers/, models/) scatter a single feature across 5 directories and hide domain boundaries.'
    },
    {
      label: 'Dependency Injection vs. Global Singletons',
      left: 'Pass dependencies (db, clock, logger) via constructor/params.',
      right: 'Slightly more wiring boilerplate, dramatically easier deterministic unit testing.',
      why: 'Hardcoded global imports force tests to monkey-patch modules instead of passing clean in-memory fakes.'
    },
    {
      label: 'Expand/Contract vs. Direct ALTER TABLE',
      left: '4-step backward-compatible schema migration.',
      right: 'Requires two small deployments instead of one, prevents rolling-deploy downtime.',
      why: 'During zero-downtime Kubernetes rollouts, old and new app pods run concurrently against the same database schema.'
    }
  ]"
/>

---

## Part 4: Interactive Refactoring Playground & Governance {#interactive-playground}

See coding standards applied together in one working pipeline: **guard clauses**, **allowlist validation**, **redacted structured logging**, and **expected vs. unexpected error separation**. Click **Run Code** to trace the output!

<CodePlayground
  title="Clean Engineering Standards in Action"
  description="Compare safe request validation, PII redaction, guard clauses, and structured error handling live."
  editor-height="360px"
  :code="[
    'const REDACT = new Set([\'password\', \'token\']);',
    '',
    'class ValidationError extends Error {',
    '  constructor(msg) { super(msg); this.statusCode = 400; this.isOperational = true; }',
    '}',
    '',
    'function redactPii(obj) {',
    '  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, REDACT.has(k) ? \'[REDACTED]\' : v]));',
    '}',
    '',
    'function registerUser(rawPayload, existingEmails, nowMs = Date.now()) {',
    '  // 1. Guard clauses fail fast',
    '  if (!rawPayload || typeof rawPayload.email !== \'string\') {',
    '    throw new ValidationError(\'Email string is required\');',
    '  }',
    '  const email = rawPayload.email.trim().toLowerCase();',
    '  if (!email.includes(\'@\')) throw new ValidationError(\'Malformed email\');',
    '  if (existingEmails.has(email)) throw new ValidationError(\'Email already registered\');',
    '',
    '  // 2. Explicit allowlist prevents mass-assignment (ignores rawPayload.role)',
    '  const user = { id: \'usr_\' + nowMs, email, role: \'member\', createdAtMs: nowMs };',
    '  existingEmails.add(email);',
    '  log(\'[INFO] Created user:\', redactPii({ ...user, password: rawPayload.password }));',
    '  return { status: 201, user };',
    '}',
    '',
    'function handleRequest(payload, dbEmails) {',
    '  try {',
    '    return registerUser(payload, dbEmails, 1700000000000);',
    '  } catch (err) {',
    '    if (err.isOperational) {',
    '      log(\'[WARN] Client error \' + err.statusCode + \': \' + err.message);',
    '      return { status: err.statusCode, error: err.message };',
    '    }',
    '    log(\'[ERROR] Unexpected crash:\', err.message);',
    '    return { status: 500, error: \'Internal server error\' };',
    '  }',
    '}',
    '',
    'const dbEmails = new Set();',
    'log(\'Run 1 (valid + mass-assignment attempt):\', handleRequest({ email: \'Ada@Dev.io\', password: \'secret123\', role: \'admin\' }, dbEmails));',
    'log(\'Run 2 (duplicate email guard):\', handleRequest({ email: \'ada@dev.io\' }, dbEmails));',
    'log(\'Run 3 (bad input guard):\', handleRequest({ email: \'invalid\' }, dbEmails));'
  ].join('\n')"
/>

### Governance & Adopting Exceptions

- **Proposing Changes:** Open a PR against this standard with a clear rationale and sign-off from engineering leads.
- **Documented Exceptions:** If performance or a legacy constraint requires bending a rule, add an inline comment explaining _why_ plus a tracking ticket (`// EXCEPTION(SDM-204): using raw SQL bulk insert for 10x throughput`).
- **Quarterly Review:** Revisit rules whenever adopting a new language, runtime major version, or CI linter upgrade.

---

## Knowledge Check {#knowledge-check}

<Quiz
  quiz-id="01-foundations-coding-standards"
  title="Engineering Coding Standards Quiz"
  description="Check your understanding of error handling, security, naming, migrations, and testing standards."
  :questions="[
    {
      id: 'cs-1',
      question: 'Why should developers prefer guard clauses (early returns) over deeply nested if/else blocks?',
      options: [
        'They reduce cyclomatic nesting and keep the primary happy path flat and easy to read',
        'They force JavaScript to skip type checking',
        'They eliminate the need for unit tests',
        'They automatically convert synchronous functions into async functions'
      ],
      answer: 0,
      explanation: 'Guard clauses handle invalid inputs and error states immediately at the top of a function so readers do not need to track deeply nested conditions.'
    },
    {
      id: 'cs-2',
      question: 'What security vulnerability does copying raw request payloads directly into a database insert (e.g., User.create(req.body)) introduce?',
      options: [
        'CSS layout shift',
        'Mass assignment / privilege escalation (an attacker can inject fields like role: admin)',
        'DNS cache poisoning',
        'Memory leak from console.log'
      ],
      answer: 1,
      explanation: 'Without explicit field allowlisting and schema validation, attackers can supply unexpected attributes such as role or isAdmin in JSON payloads.'
    },
    {
      id: 'cs-3',
      question: 'Why are Expand & Contract migrations used instead of renaming a SQL column in a single ALTER TABLE statement?',
      options: [
        'SQL databases forbid renaming columns',
        'Rolling deployments have old and new application containers running concurrently against the same schema',
        'Expand & Contract avoids using indexes',
        'It makes SELECT * faster'
      ],
      answer: 1,
      explanation: 'During zero-downtime rolling deploys, older pods still query the old column name while new pods query the new one; Expand & Contract maintains backward compatibility across both versions.'
    },
    {
      id: 'cs-4',
      question: 'How should an API handle unexpected internal errors (e.g., TypeError or DB connection drop) vs. expected domain errors (ValidationError)?',
      options: [
        'Swallow both in an empty catch block',
        'Return stack traces for both to the browser',
        'Log operational 4xx errors as warnings with safe user messages, and log unexpected 500 crashes internally while returning a generic error to callers',
        'Crash the entire Node.js server on every 404'
      ],
      answer: 2,
      explanation: 'Operational errors return safe actionable 4xx feedback; unexpected 5xx crashes must log detailed diagnostics internally without exposing stack traces or secrets externally.'
    },
    {
      id: 'cs-5',
      question: 'What makes a unit test deterministic and reliable in CI?',
      options: [
        'Using arbitrary setTimeout delays and shared global variables',
        'Injecting dependencies like clocks/repositories and following Arrange-Act-Assert with isolated state',
        'Skipping assertions for error paths',
        'Testing directly against a shared production database'
      ],
      answer: 1,
      explanation: 'Dependency injection (clocks, fake stores) and isolated state per test prevent flaky timing failures and cross-test interference.'
    }
  ]"
/>

---

## Next Steps

- 🎨 **Code Structure Blueprints:** [Design Patterns in System Design](./design-patterns.md) — Apply Singleton, Factory, Proxy, Adapter, and Strategy cleanly inside your modules.
- 🔐 **Security Architecture:** [Authentication & Authorization](./authentication-authorization.md) — End-to-end JWT, OAuth 2.0, and RBAC standards.
- 🧩 **Reliability & Scaling:** [Clustering Fundamentals Deep Dive](./clustering-fundamentals-deep-dive.md) — How clean stateless services scale across clusters.
