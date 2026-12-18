---
title: Telecom Messaging Interview Prep
related:
  - messaging/smpp-protocol
  - messaging/README
  - messaging/dead-letter-queues
  - interview-prep/full-stack-engineer-interview-prep
  - design-patterns/idempotency-keys
  - design-patterns/circuit-breakers
---

# Telecom Messaging Engineer — Complete Interview Preparation Guide

<DifficultyBadge level="advanced" />

> **Who this page is for.** Anyone interviewing for a **messaging / CPaaS / A2P gateway engineer** role — the kind of job that says _"SMPP binds, carrier routing, WhatsApp Business API, DLR reconciliation, 3,000 TPS"_ instead of _"build a CRUD dashboard."_ These roles screen hard on **domain depth**: the interviewer will assume you have shipped a gateway and will test whether you actually did, or whether you just read the spec once.
>
> **How to use it.** Section 1 decodes the job description into a skill matrix. Sections 3–10 are **domain drills** — read the question, answer out loud in 60–90 seconds, then check against the answer that follows. Sections 11–14 cover system design, coding, behavioural, and the project walkthrough. Section 16 is a 14-day plan if you have time to prepare properly.
>
> **Companion reference.** The [SMPP v3.4 Protocol Reference](../05-messaging/smpp-protocol.md) is the spec-grounded deep dive — every hex value, bit mask, and field offset in this page is documented there with sources.

---

## 1. Decoding the Job Description

A messaging-platform JD is a checklist dressed up as prose. Here is what each line actually demands, and the **single question** that reveals whether you have the depth.

```mermaid
flowchart TB
    JD["JD line"] --> Q["What they will actually ask"]

    JD1["'SMPP v3.4 — bind management,<br/>windowing, throttling'"] --> Q1["'Your TX bind drops mid-flight with<br/>400 submits in the window. What now?'"]
    JD2["'WhatsApp / Viber / Telegram<br/>integrations'"] --> Q2["'Free-form send returns 131047<br/>at 2am. Walk me through it.'"]
    JD3["'Sustain TPS targets,<br/>back-pressure, queue depth'"] --> Q3["'Downstream carrier slows from<br/>500 TPS to 40. Your queue is full.'"]
    JD4["'PostgreSQL under high<br/>write volume'"] --> Q4["'3,000 msg/s plus 9,000 DLR/s<br/>into one table. Schema?'"]
    JD5["'React + Next.js + TypeScript'"] --> Q5["'Live dashboard, 50k rows,<br/>status updates at 10 Hz.'"]
    JD6["'AI coding assistants<br/>(mandatory)'"] --> Q6["'Where does the assistant help,<br/>and where did it burn you?'"]

    style JD fill:#FFE082,stroke:#333
    style Q1 fill:#C8E6C9,stroke:#333
    style Q2 fill:#C8E6C9,stroke:#333
    style Q3 fill:#C8E6C9,stroke:#333
    style Q4 fill:#C8E6C9,stroke:#333
    style Q5 fill:#C8E6C9,stroke:#333
    style Q6 fill:#C8E6C9,stroke:#333
```

### 1.1 Skill matrix — self-assess before you walk in

Rate yourself 0–3 on each row. Anything at **0 or 1** is your study list.

| Area              | Must be able to do                                            | Level 3 looks like                                                             |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **SMPP**          | Explain bind types, PDU lifecycle, DLR correlation, encoding  | You can recite `command_status` families and reason about window sizing by RTT |
| **Encoding**      | GSM 7-bit septet packing, UCS-2, UDH concatenation            | You know why the 153rd septet is a bug, not a limit                            |
| **OTT channels**  | Webhook verification, session windows, template lifecycle     | You can contrast Meta/Viber/Telegram signature schemes unprompted              |
| **Throughput**    | Windowing, Little's Law, back-pressure, AIMD                  | You size a window from RTT and target TPS in your head                         |
| **Idempotency**   | Dedup keys, replay, in-flight locks                           | You explain why a `SET NX` lock beats post-hoc caching                         |
| **Queues**        | Redis/asynq semantics, retry classification, DLQ              | You know the difference between a retryable and a permanent failure            |
| **PostgreSQL**    | Partitioning, batch writes, indexing append-only data         | You reach for BRIN and `COPY` before "add more RAM"                            |
| **Go / Python**   | Concurrency, cancellation, connection lifecycle               | You explain `context` propagation and why a leaked goroutine is a bug          |
| **React / TS**    | Server state vs client state, streaming UI, type modelling    | You model message status as a discriminated union, not five booleans           |
| **Observability** | Submit/deliver/fail rates, latency histograms, per-route SLOs | You can name the four metrics that page you                                    |
| **AI workflow**   | Where assistants accelerate, where they mislead               | You have a concrete story with a real failure mode                             |
| **Carrier ops**   | LCR, sender IDs, 10DLC, DLT, grey routes                      | You explain why a registered sender still fails deliverability                 |

---

## 2. The Interview Loop

```mermaid
flowchart LR
    R1["Recruiter screen<br/>30 min"]
    R2["Domain screen<br/>45-60 min<br/>SMPP + channels"]
    R3["Coding<br/>60 min x1-2<br/>Go or TS"]
    R4["System design<br/>60 min<br/>'Design a gateway'"]
    R5["Frontend / full-stack<br/>45-60 min"]
    R6["Behavioural +<br/>customer collaboration"]
    R7["Founder / CTO<br/>30 min"]

    R1 --> R2 --> R3 --> R4 --> R5 --> R6 --> R7

    style R2 fill:#FFCDD2,stroke:#333
    style R4 fill:#FFCDD2,stroke:#333
    style R6 fill:#FFE0B2,stroke:#333
```

> ⚠️ **The domain screen is the gate.** Most candidates fail here, not in system design. A messaging team will happily forgive a weak graph algorithm; they will not forgive _"the SMSC sends a delivery receipt back"_ with no understanding of correlation, loss, or duplication.

**Typical signals they are watching for:**

- Do you distinguish **submission accepted** from **delivered to handset** without being prompted?
- Do you know that **DLRs can be lost, duplicated, and reordered**?
- Do you treat **carrier throttling as normal**, not as an exception?
- Can you talk about a **production incident you owned** with numbers in it?

---

## 3. SMPP Depth Drills

> 📖 Full reference: [SMPP v3.4 Protocol Reference](../05-messaging/smpp-protocol.md)

### Q3.1 — "Explain the three bind types and when you'd use each."

**What they're testing:** whether you have actually operated binds, not just read the enum.

**The answer that lands:**

| Bind type          | `command_id` | Can submit? | Can receive? | Use when                                                                 |
| ------------------ | ------------ | ----------- | ------------ | ------------------------------------------------------------------------ |
| `bind_transmitter` | `0x02`       | Yes         | No           | High-volume **submit-only** path; separate process, separate window      |
| `bind_receiver`    | `0x01`       | No          | Yes          | Dedicated **DLR + MO inbox**; isolates inbound from submit back-pressure |
| `bind_transceiver` | `0x09`       | Yes         | Yes          | Simplest single-connection setup; used by most aggregators               |

Then add the operational detail that separates you:

> "In production I'd run **transmit and receive on separate binds** even when the SMSC offers TRX. Two reasons. First, **failure isolation** — a receiver bind that stops draining shouldn't stall submits. Second, **independent window sizing** — the TX window is set by submit RTT and the target TPS, while the RX side is bursty and depends on DLR volume. With TRX you get one window and one TCP head-of-line block for both."

### Q3.2 — "What happens between `submit_sm` and the handset? Where can it break?"

**The answer that lands** — draw the two-stage model:

```mermaid
sequenceDiagram
    participant ESME as ESME (your gateway)
    participant SMSC as SMSC
    participant MSC as MSC / network
    participant HS as Handset

    ESME->>SMSC: submit_sm (seq 42)
    SMSC-->>ESME: submit_sm_resp (seq 42, command_status=0, message_id="abc123")
    Note over ESME: Stage 1 = ACCEPTED<br/>message_id is the only correlation key

    SMSC->>MSC: Forward (SRI-SM / MAP)
    MSC->>HS: Deliver
    HS-->>MSC: ACK
    MSC-->>SMSC: Delivery report (success)

    SMSC->>ESME: deliver_sm (esm_class=0x04, message_id="abc123", stat="DELIVRD")
    Note over ESME: Stage 2 = DELIVERED<br/>DLR may be lost, duplicated, reordered
```

> "The critical point is that **`submit_sm_resp` with `command_status = 0` means accepted, not delivered.** It only means the SMSC took custody. The message can still fail at the MSC, be dropped by a firewall, hit a dead subscriber, or expire in the store-and-forward queue. The **only** proof of delivery is a `deliver_sm` DLR, and even that can be lost in transit — so my reconciliation job treats `ACCEPTD` as a terminal state that requires an explicit business decision, not as success."

### Q3.3 — "How do you size the submit window?"

**What they're testing:** Little's Law applied under a real constraint.

**The answer that lands:**

> "Window = Target TPS × Submit RTT. If the SMSC round-trip on `submit_sm` is 120 ms and I need 500 TPS, I need at least 60 unacknowledged submits in flight. I'd configure 80 to keep headroom for latency variance.
>
> But the window is not the only ceiling. There's also the **SMSC's own queue depth** — hit it and you get `ESME_RMSGQFUL` (`0x14`) — and the **carrier's contractual TPS**, which surfaces as `ESME_RTHROTTLED` (`0x58`). Both are **back-pressure signals, not errors**: you slow down, you don't fail the message. The design rule is _block, don't reject_ — hold the message in your own queue and let the submit loop drain at the rate the SMSC accepts."

```mermaid
flowchart LR
    A["submit_sm_resp RTT<br/>= 120 ms"] --> B["Target TPS<br/>= 500"]
    B --> C["Window >= 60"]
    C --> D["Configure 80<br/>for variance"]
    D --> E["Exceed window -><br/>hold in local queue"]
    E --> F["ESME_RTHROTTLED /<br/>ESME_RMSGQFUL -><br/>AIMD back off"]

    style C fill:#C8E6C9,stroke:#333
    style F fill:#FFCDD2,stroke:#333
```

### Q3.4 — "How do you handle `ESME_RTHROTTLED` and `ESME_RMSGQFUL`?"

**The answer that lands:**

> "Both are **soft back-pressure**. The failure mode of a naive implementation is to treat them as permanent errors and drop the message, or to retry immediately and make the congestion worse.
>
> My approach is **AIMD** — additive increase, multiplicative decrease. On throttling I halve the effective window and add jittered delay before the next attempt; on a run of clean responses I increment the window by one. I keep the message in the local queue throughout. The one thing I never do is return a 5xx to the customer for throttling — that's _my_ capacity problem, not theirs, so I absorb it with queueing and a `submit_queued` status."

### Q3.5 — "Why is 160 characters the GSM limit, and what happens at 161?"

**The answer that lands:**

> "GSM 7-bit packs **8 septets into 7 octets**, so 160 septets fit in 140 octets — the SMS TPDU payload ceiling. At 161 characters the message must be **concatenated** via UDH. A 7-octet UDH leaves 133 octets = **152 septets** per segment, so a 161-character message becomes **2 billable segments**, not 1.
>
> The gotcha that catches people in production: **the ESC character**. The GSM 03.38 extension table uses `0x1B` as an escape prefix, so characters like `{`, `}`, `[`, `]`, `~`, `^`, `€`, and `|` cost **two septets each**. Pack 153 septets where a handful are escaped characters and you overflow the segment — which is why every real gateway computes segment length by walking the alphabet, never by `len(string)`."

| Encoding           | `data_coding` | Single segment | Per concatenated segment |
| ------------------ | ------------- | -------------- | ------------------------ |
| GSM 7-bit (packed) | `0x00`        | 160 chars      | 153 chars (7-octet UDH)  |
| 8-bit binary       | `0x04`        | 140 octets     | 134 octets               |
| UCS-2 (UTF-16BE)   | `0x08`        | 70 chars       | 67 chars                 |

### Q3.6 — "A customer says their emoji message costs 3× what they expected. Diagnose it."

**The answer that lands:**

> "Almost certainly **encoding fallback**. Emoji are outside GSM 03.38, so the gateway must fall back to **UCS-2**, which halves capacity from 160 to 70 characters and — with a 6-octet UDH — to 67 per segment. A 200-character message with a single emoji becomes **3 segments instead of 2**. Worse, if the gateway detects the emoji _after_ segmenting, it can produce a segment that no longer fits, and the SMSC rejects with `ESME_RINVMSGLEN` (`0x01`) or silently truncates.
>
> The fix is to **choose encoding before segmentation, per message**, and to expose the segment count in the API response so the customer sees the cost before they send."

### Q3.7 — "How do you correlate a DLR back to a customer message?"

**The answer that lands:**

> "On `submit_sm_resp` the SMSC returns a **`message_id`** — that is the only correlation key the protocol gives you. I persist it in a mapping table the moment the response arrives, keyed by `(smsc_id, message_id)` and pointing at my internal message ID. When a `deliver_sm` arrives with `esm_class` bit 2 set (SMSC delivery receipt), I read the `message_id` from the **body text** — the DLR is a human-readable string like `id:abc123 sub:001 dlvrd:001 submit date:... stat:DELIVRD err:000 text:...` — parse it, and look it up.
>
> Three production traps: **the ID is an opaque string, not a number** — never parse it as an integer; **the DLR may reference a message_id I never recorded** because the submit response was lost, so I need a quarantine path rather than a crash; and **DLRs arrive for messages submitted on a different bind**, so the correlation must be global across binds, not per-session."

### Q3.8 — "Name the errors that mean 'don't retry' versus 'retry'."

**The answer that lands:**

| `command_status`               | Hex             | Retry?      | Reasoning                                       |
| ------------------------------ | --------------- | ----------- | ----------------------------------------------- |
| `ESME_ROK`                     | `0x00`          | —           | Success                                         |
| `ESME_RMSGQFUL`                | `0x14`          | **Yes**     | SMSC queue full — transient, back off           |
| `ESME_RTHROTTLED`              | `0x58`          | **Yes**     | Rate limit — transient, back off                |
| `ESME_RSYSERR`                 | `0x08`          | **Yes**     | Carrier-side system error — retry with backoff  |
| `ESME_RINVMSGLEN`              | `0x01`          | No          | Your bug — fix the payload                      |
| `ESME_RINVDSTADR`              | `0x0B`          | No          | Bad destination — permanent                     |
| `ESME_RINVSRCADR`              | `0x0A`          | No          | Sender not provisioned on this route            |
| `ESME_RINVBNDSTS`              | `0x04`          | No          | Wrong session state — reconnect, don't resubmit |
| `ESME_RALYBND`                 | `0x05`          | No          | Already bound — session-layer bug               |
| `ESME_RINVPASWD` / `RINVSYSID` | `0x0E` / `0x0F` | No          | Credentials — page ops, don't loop              |
| `ESME_RBINDFAIL`               | `0x0D`          | No          | Bind rejected — check config / route            |
| `ESME_RSUBMITFAIL`             | `0x45`          | **Careful** | Ambiguous — could be permanent or transient     |
| `ESME_RUNKNOWNERR`             | `0xFF`          | **Careful** | Unknown — bound retries, then DLQ               |

> "The important nuance is that **`ESME_RSUBMITFAIL` and `ESME_RUNKNOWNERR` are genuinely ambiguous**. I cap retries on those and route to a DLQ rather than looping forever — an unbounded retry against a permanently broken route turns a bad config into a self-inflicted DDoS."

### Q3.9 — "Your bind drops with 400 submits unacknowledged. What do you do?"

**This is the highest-signal SMPP question.** The answer that lands:

> "**Do not resubmit.** The whole reason SMPP has a sequence number and a window is that an unacknowledged PDU might have been **accepted and the response lost**. Blindly resubmitting 400 messages is how you double-charge a customer.
>
> My sequence:
>
> 1. **Stop the submit loop** for that bind immediately and mark the route `degraded`.
> 2. **Reconnect and rebind.** New binds start a fresh sequence space, so the old sequence numbers are useless for correlation — I cannot `query_sm` them on the new session.
> 3. **Move the 400 in-flight messages to `UNKNOWN` / `PENDING_RECONCILE`** — not `failed`, not `sent`.
> 4. **Reconcile out-of-band**: query the SMSC's billing or CDRs where available, or send a reconciliation probe. Where the SMSC supports it, `query_sm` on the **old** message IDs is the correct tool — but only if the SMSC keys on message_id rather than session state, which many do not.
> 5. **Expose the ambiguity to the customer.** A `PENDING_RECONCILE` state with a timestamp is honest; a silent `delivered` is not.
>
> The design invariant is: **an SMPP submit is at-least-once, and my idempotency layer is what makes it effectively-once.** If I can't prove the first attempt failed, I must not send again."

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> SUBMITTED : submit_sm sent
    SUBMITTED --> ACCEPTED : submit_sm_resp OK + message_id
    SUBMITTED --> UNKNOWN : bind dropped / timeout
    UNKNOWN --> ACCEPTED : reconciliation confirms
    UNKNOWN --> FAILED : reconciliation or TTL rules out delivery
    UNKNOWN --> QUEUED : safe to resend (proven not accepted)
    ACCEPTED --> DELIVERED : DLR stat=DELIVRD
    ACCEPTED --> UNDELIVERED : DLR stat=UNDELIV
    ACCEPTED --> EXPIRED : DLR stat=EXPIRED
    ACCEPTED --> NO_DLR : TTL elapsed, no receipt
    NO_DLR --> [*]

    note right of UNKNOWN
        Never resend from here
        without proof of non-acceptance
    end note
```

### Q3.10 — "What is `enquire_link` for, and what happens if you get it wrong?"

**The answer that lands:**

> "`enquire_link` (`0x15`) is the **application-level keepalive**. TCP keepalive operates on a multi-minute default and many carrier NATs/firewalls will drop an idle bind long before that — 30 seconds of idle time is common. So I run `enquire_link` on a 30-second timer, and treat **two consecutive missed responses** as bind death rather than waiting for the TCP stack.
>
> The classic production bug is **blocking the submit loop on the enquire_link response** — if the SMSC is slow to answer the heartbeat, you stall the whole window and TPS collapses for a reason that has nothing to do with your traffic. Keep the heartbeat on its own goroutine with its own timeout, and let a missed heartbeat tear down the bind rather than block sends."

### Q3.11 — "What is `generic_nack` and when do you send it?"

**The answer that lands:**

> "`generic_nack` (`0x80000000`) is the PDU you send when you receive something you **cannot parse or do not recognise** — an unknown `command_id`, a malformed length, a sequence number you have no context for. It carries the `sequence_number` of the offending PDU and an error `command_status`, typically `ESME_RINVCMDID` (`0x03`) or `ESME_RINVCMDLEN` (`0x02`).
>
> The forward-compatibility rule matters here: **unknown optional TLVs must be ignored, not rejected.** A PDU with a TLV you don't understand is still a valid PDU — the spec is explicit that TLVs are extensible. If you `generic_nack` on an unknown TLV, you will break the moment a carrier adds a feature. Nack only on things that make the PDU unparseable."

### Q3.12 — "What does `registered_delivery` actually control?"

**The answer that lands:**

> "It's a **bit field, not a boolean**, and the two halves mean different things.
>
> Bits 0–1 are the **SMSC delivery receipt request** — `0` = none, `1` = receipt on success or failure, `2` = receipt on failure only. Most A2P traffic uses `1`.
>
> Bits 2–3 are the **SME-originated acknowledgement request** — whether the handset's reply should generate an `SME_ACK`. This is unrelated to the DLR and is the bit most people forget exists.
>
> The production consequence of getting this wrong: if you request a receipt on **success only** by mis-setting the field, you will never see `UNDELIV` — your failure rate will read as zero and your deliverability dashboards will lie to you."

---

## 4. OTT Channel Drills

> These are the questions that separate candidates who have integrated a channel from candidates who have read the marketing page. Version and policy details shift fast — always re-verify against the provider's changelog before the interview.

### 4.1 The three channels side by side

| Dimension             | SMS (SMPP)                     | WhatsApp Cloud API                    | Viber Business Messages                 | Telegram Bot API                            |
| --------------------- | ------------------------------ | ------------------------------------- | --------------------------------------- | ------------------------------------------- |
| **Template approval** | None                           | Mandatory outside 24h window          | Mandatory for transactional/OTP         | None                                        |
| **Session window**    | None                           | 24h from last user message            | 24h **or** 60 messages, whichever first | **None**                                    |
| **Rate limit**        | SMPP window / carrier TPS      | 80 msg/s per number (→1,000)          | ~500 req/10s broadcast, 300 subs/req    | 1/s per chat, 20/min per group, 30/s global |
| **Delivery receipts** | Operator-level DLR (lossy)     | `sent` → `delivered` → `read`         | `sent` / `delivered` / `seen`           | **None for bots**                           |
| **Webhook auth**      | n/a (TCP session)              | HMAC-SHA256 over raw body, App Secret | HMAC-SHA256 over raw body, auth token   | **Plain shared-secret header**              |
| **Send idempotency**  | Client key + correlation table | **None from Meta**                    | Partner-dependent                       | None                                        |
| **Media**             | Binary / MMS                   | Upload → media ID (30d) or public URL | Public URL (partner-hosted)             | `file_id`, upload, or URL                   |

### Q4.2 — "Compare the three webhook signature schemes. Why does it matter?"

**The answer that lands:**

| Provider     | Header                              | Algorithm                             | Key                                   |
| ------------ | ----------------------------------- | ------------------------------------- | ------------------------------------- |
| **Meta**     | `X-Hub-Signature-256: sha256=<hex>` | HMAC-SHA256 over **raw body bytes**   | **App Secret** (not the access token) |
| **Viber**    | `X-Viber-Content-Signature`         | HMAC-SHA256 over **raw body bytes**   | **Auth token**                        |
| **Telegram** | `X-Telegram-Bot-Api-Secret-Token`   | **No body signature** — static header | `secret_token` from `setWebhook`      |

> "Three traps, and all three have caused real breaches:
>
> 1. **Hashing re-serialized JSON instead of the raw bytes.** `JSON.stringify(JSON.parse(body))` reorders keys and changes whitespace, so the HMAC never matches — and engineers then _disable verification_ to make it work. You must capture the raw request buffer before any body parser runs.
> 2. **Non-constant-time comparison.** `===` on a hex string leaks timing. Use `crypto.timingSafeEqual` with equal-length buffers.
> 3. **Assuming Telegram's scheme is equivalent.** It is not an HMAC — it is a bearer secret in a header. That means anyone who can read your logs, your proxy config, or an error page containing the header has the secret. Treat it as a credential, rotate it, and never log it."

### Q4.3 — "A free-form WhatsApp send returns `131047` at 2am. Walk me through what your gateway does."

**The answer that lands:**

> "`131047` is **Re-engagement message** — the 24-hour customer service window has closed. That window opens when the user messages you and resets on every inbound message; outside it, only approved templates are permitted.
>
> My gateway does this:
>
> 1. **Look up `last_inbound_at`** for `(channel, recipient)` — this is a hot-path lookup, so it lives in Redis with a durable copy in Postgres.
> 2. **If the window is open**, send free-form as normal.
> 3. **If closed**, **automatically fall back to a template** rather than failing the customer's API call. That requires the template to exist, be `APPROVED`, and **not be `PAUSED`** — the quality-rating ladder can pause a template without warning, and a paused template fails the send.
> 4. **Check the messaging limit** — the tier counts **unique customers per rolling 24h**, shared across every number in the business portfolio, and only for customers messaged _outside_ an open window.
> 5. **Check throughput** — 80 msg/s per number by default, **inclusive of inbound**, so replies consume budget.
> 6. **Persist the returned `wamid`** immediately; without it, no status webhook can ever be correlated.
>
> The subtle one is step 3: a customer who gets a `131047` at 2am has an outage. A customer whose gateway silently falls back to an approved template does not."

### Q4.4 — "WhatsApp statuses arrive out of order. How do you handle it — and why can't you trust `read`?"

**The answer that lands:**

> "Two separate problems.
>
> **Ordering.** Webhook delivery is at-least-once and **unordered**. A `read` can arrive before the `delivered` that preceded it. So status must be applied by **rank, not arrival order** — I keep a `status_rank` column (`failed` < `sent` < `delivered` < `read`) and only ever move _forward_. A late-arriving `delivered` after a `read` is a no-op.
>
> **Read reliability.** `read` is **user-controllable** — if the recipient has read receipts disabled in their privacy settings, the event is never emitted and **`delivered` is the terminal state**. There is also a documented case where `read` arrives _without_ a preceding `delivered`, because read implies delivery.
>
> So: **never gate business logic on `read`.** Use it for analytics and UX hints. If a customer wants to know 'was it seen', the honest answer is 'we cannot know for certain'."

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> SENT : API accepted (wamid returned)
    SENT --> DELIVERED : status=delivered
    SENT --> FAILED : status=failed
    SENT --> READ : status=read (delivered may be skipped)
    DELIVERED --> READ : status=read
    DELIVERED --> FAILED : status=failed
    READ --> [*]

    note right of READ
        Rank-based: a late 'delivered'
        after 'read' is a no-op.
        'read' is user-disableable —
        never gate logic on it.
    end note
```

### Q4.5 — "Your webhook endpoint is down for 3 hours. What happens per provider, and what do you lose?"

**The answer that lands:**

| Provider     | Retry behaviour                                                                  | Retention                        | Data loss risk                              |
| ------------ | -------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------- |
| **Meta**     | Retries with decreasing frequency, at-least-once                                 | Up to **7 days**                 | Low — but expect **duplicates**             |
| **Telegram** | "A reasonable number of attempts"                                                | Undelivered updates kept **24h** | **Real loss** — a weekend outage drops data |
| **Viber**    | Per bot/partner policy; `message`, `subscribed`, `unsubscribed` always delivered | Partner-dependent                | Moderate — mandatory events survive         |

> "The design consequence is that the handler must be **idempotent and fast**. Ack with 200 within a couple of seconds and enqueue the real work — a slow handler causes a retry, which causes a duplicate, which causes **double billing**. And Telegram's 24-hour ceiling means I need an alert on `getWebhookInfo.pending_update_count` before the retention window closes, because unlike Meta, Telegram will not keep trying forever."

### Q4.6 — "How do you make WhatsApp sends idempotent when Meta gives you no idempotency key?"

**The answer that lands:**

> "Meta does **not** offer server-side send idempotency — every retry creates a **new `wamid`** and a new billable message. So the gateway owns dedup entirely:
>
> 1. **Client-generated key** at intent time (not at retry time — regenerating on retry defeats the whole mechanism).
> 2. **Persist the key with `IN_PROGRESS` before the HTTP call**, using an atomic `SET NX` in Redis.
> 3. **On response**, store the `wamid` against the key.
> 4. **On timeout or 5xx**, leave the record in `IN_PROGRESS` and reconcile rather than blindly resending — a timeout is exactly the ambiguous case where the message may have been accepted.
> 5. **Content-hash the payload** so a buggy client reusing a key with a different body gets a `422` instead of a silently stale receipt.
>
> The honest admission is that a network timeout against Meta is **irreducibly ambiguous**. I mitigate with reconciliation against the `statuses` webhook, but I do not pretend the ambiguity away."

### Q4.7 — "Why must you persist provider message IDs?"

**The answer that lands** — give at least four of these, they are all distinct:

1. **Status correlation.** Every `statuses[]` webhook references a `wamid` with no other business context. Without the mapping you cannot attribute a failure to a customer, campaign, or cost centre.
2. **Reactions and replies.** `reaction.message_id` and `context.id` point at a `wamid` — you need the mapping to resolve _which_ message was reacted to.
3. **Billing reconciliation.** Providers bill per delivered message. The mapping is what makes invoice disputes resolvable.
4. **Deduplication.** The provider ID is the natural idempotency key for at-least-once webhook delivery.
5. **Retry safety.** On an ambiguous send timeout, the recorded `wamid` is the only evidence the message was accepted.
6. **Cross-channel abstraction.** One internal ID lets a conversation span SMS + WhatsApp + Viber + Telegram while each channel keeps its own ID space.
7. **Ordering and replay.** Telegram's `update_id` is monotonic and **is** the ack mechanism — losing it means re-processing or losing updates.

**Recommended schema:**

```sql
CREATE TABLE messages (
    internal_message_id  UUID PRIMARY KEY,
    channel              TEXT        NOT NULL,   -- 'sms' | 'whatsapp' | 'viber' | 'telegram'
    provider_message_id  TEXT        NOT NULL,   -- smsc message_id / wamid / message_token / update_id
    recipient            TEXT        NOT NULL,
    direction            TEXT        NOT NULL,   -- 'outbound' | 'inbound'
    status               TEXT        NOT NULL,
    status_rank          SMALLINT    NOT NULL,   -- monotonic forward-only transitions
    last_inbound_at      TIMESTAMPTZ,           -- drives the session-window check
    idempotency_key      TEXT        NOT NULL,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (channel, provider_message_id)
);

CREATE INDEX messages_session_window_idx
    ON messages (channel, recipient, last_inbound_at DESC);

CREATE UNIQUE INDEX messages_idempotency_idx
    ON messages (idempotency_key);
```

### Q4.8 — "Explain the Viber session rules."

**The answer that lands:**

> "A Viber session opens when the **user** messages the business. It ends at **24 hours or 60 business-sent messages**, whichever comes first — and promotional template messages don't count toward the 60. There's also a cap of **10 consecutive messages without a user response**; beyond that, sends break the session and get charged differently. If the user messages again after expiry, a fresh session starts.
>
> The 2026 change worth knowing: **templates became mandatory for transactional and OTP messages** on Business Messages. Free-form transactional text is re-rated as promotional. So a gateway that treats Viber like a plain 'send text to phone number' channel is now wrong — it needs a template registry and an approval-state check on the send path, exactly like WhatsApp."

### Q4.9 — "Telegram has no session window. What are the trade-offs?"

**The answer that lands:**

> "Correct — a bot can message any user who has started a chat with it, indefinitely, with **no template or approval system at all**. That's the sharpest contrast with WhatsApp and Viber.
>
> The trade-off is **freedom versus enforcement**. Telegram polices post-hoc through @BotFather, spam reports, and account bans rather than pre-approval. So you get much faster iteration, but you carry the abuse risk yourself and you have **no delivery or read receipts for bots** — `sendMessage` returning a `Message` object means 'accepted', nothing more. The only read signal is `readBusinessMessage`, and only for Telegram Business connections.
>
> The rate limits are also the tightest in an awkward place: **1 message/second per chat**, **20 per minute per group**, **30/second globally**. Exceeding returns HTTP 429 with `parameters.retry_after` — so a broadcast fan-out has to be paced per-chat, not just globally."

### Q4.10 — "Design the session-window state machine across all four channels."

**The answer that lands:**

```mermaid
flowchart TB
    START["Outbound send request"] --> CHECK{"Channel?"}

    CHECK -->|SMS| SMS["No window<br/>Send immediately<br/>Cost: per segment"]
    CHECK -->|Telegram| TG["No window<br/>Bot may message any<br/>user who pressed /start"]
    CHECK -->|WhatsApp| WA{"last_inbound_at<br/>within 24h?"}
    CHECK -->|Viber| VB{"Session open?<br/>24h AND <60 msgs"}

    WA -->|Yes| WAFREE["Free-form allowed"]
    WA -->|No| WATPL["Template required<br/>must be APPROVED, not PAUSED"]
    WAFREE --> WALIM["Check messaging tier<br/>unique customers / 24h"]
    WATPL --> WALIM
    WALIM --> WASEND["Send + persist wamid"]

    VB -->|Yes| VBFREE["Session message<br/>max 10 consecutive unanswered"]
    VB -->|No| VBTPL["Template required<br/>Viber-moderated"]

    style SMS fill:#E1BEE7,stroke:#333
    style TG fill:#E1BEE7,stroke:#333
    style WATPL fill:#FFE0B2,stroke:#333
    style VBTPL fill:#FFE0B2,stroke:#333
```

> "The implementation detail that matters: **`last_inbound_at` is per `(channel, recipient)`, not per conversation or per customer account.** A customer who emailed support and then messaged on WhatsApp has not opened a WhatsApp window. Keeping that key narrow is what makes the check correct."

---

## 5. Throughput & Reliability Drills

### Q5.1 — "Design for 3,000 TPS with bursts to 8,000. Where does it break first?"

**The answer that lands:**

> "It breaks in this order, and I design each layer for it:
>
> 1. **Downstream bind capacity.** 3,000 TPS across carriers means multiple binds and multiple carriers. No single SMSC will take it. So the **router** is the first real design decision — least-cost routing with per-route health and per-route TPS budgets.
> 2. **Postgres writes.** 3,000 message inserts/s plus ~3× that in DLR events is where most gateways die. Fix: **partition by time, batch inserts, BRIN indexes, and don't update rows in place** for status.
> 3. **Redis/queue depth.** A backlog is fine; an **unbounded** backlog is a memory incident. Queue depth needs a cap and a shedding policy.
> 4. **Webhook fan-out to the frontend.** Pushing 9,000 status events/s to browsers is a different problem — you aggregate, you don't stream per-row.
>
> The rule I hold onto: **the bottleneck is always downstream, so push back-pressure upstream rather than adding capacity to the wrong layer.**"

### Q5.2 — "Queue depth is climbing. How do you decide what to do?"

**The answer that lands:**

> "First, **distinguish depth from lag**. Depth is messages waiting; lag is the age of the oldest. A queue at 100k with 2-second lag is healthy. A queue at 10k with 20-minute lag is an outage. So I alert on **both**, and page on lag.
>
> Then classify by **why** it's growing:
>
> - **Downstream slow** → back-pressure is working. Reduce concurrency, let it drain, tell customers their messages are queued.
> - **Downstream dead** → fail fast on that route, reroute to a healthy carrier. This is where LCR + health checks earn their keep.
> - **Poison messages** → a single bad payload retrying forever. Needs a retry cap and a DLQ.
> - **Your own bug** → e.g. a status-event storm from a retry loop. Kill the loop first, drain later.
>
> The shedding policy is the part people skip: **when the queue is at capacity, reject the _oldest_ work, not the newest** — for messaging, a message that has waited 4 hours is worth less than one that just arrived, and delivering stale OTPs is worse than failing them."

### Q5.3 — "How do you classify retryable versus permanent failures?"

**The answer that lands:**

```mermaid
flowchart LR
    E["Send failure"] --> Q1{"Transient?<br/>timeout, 5xx,<br/>throttled, queue full"}
    Q1 -->|Yes| R["Retry with<br/>exponential backoff + jitter"]
    Q1 -->|No| Q2{"Client error?<br/>bad number, bad template,<br/>missing permission"}
    Q2 -->|Yes| P["Permanent — fail fast<br/>surface to customer"]
    Q2 -->|No| Q3{"Ambiguous?<br/>unknown error,<br/>timeout after send"}
    Q3 -->|Yes| A["Reconcile — do NOT blind-retry"]
    Q3 -->|No| D["DLQ + alert"]

    R --> RC{"Retries exhausted?"}
    RC -->|No| R
    RC -->|Yes| D

    style R fill:#C8E6C9,stroke:#333
    style P fill:#FFCDD2,stroke:#333
    style A fill:#FFE0B2,stroke:#333
    style D fill:#E1BEE7,stroke:#333
```

> "The three rules I never break: **never retry a 4xx**, **always add jitter** (synchronised retries from 1,000 clients after a blip is a self-inflicted thundering herd), and **cap total retry time, not just retry count** — a message that can only be delivered after 6 hours has probably lost its purpose."

### Q5.4 — "What do you instrument?"

**The answer that lands:**

> "Four golden signals, expressed in messaging terms:
>
> | Metric                                    | Why it pages you                                                                |
> | ----------------------------------------- | ------------------------------------------------------------------------------- |
> | **Submit rate vs. accept rate**           | A gap means the SMSC is rejecting or you're dropping                            |
> | **DLR ratio** (`delivered / accepted`)    | The primary deliverability KPI — a sudden drop is a carrier or template problem |
> | **Queue lag (p95 age of oldest message)** | The single best early-warning signal                                            |
> | **Per-route error rate**                  | Aggregates hide a single dead carrier behind healthy ones                       |
>
> Plus **latency histograms** per stage — submit RTT, time-to-first-DLR, end-to-end. Averages lie; p99 is where the complaints come from. And **per-route dashboards**, because a 2% global failure rate that is 100% on one carrier is an incident."

### Q5.5 — "Explain graceful degradation for this system."

**The answer that lands:**

> "Degrade in layers, and make each layer observable:
>
> 1. **Route around a sick carrier** — LCR with health scoring; a route that errors above threshold is demoted, not removed.
> 2. **Shed non-critical traffic** — promotional campaigns first, OTPs and transactional never.
> 3. **Degrade the UI** — stop pushing per-row status updates, switch to polling with a coarser interval.
> 4. **Degrade the channel** — if WhatsApp is rate-limited, fall back to SMS for OTP where the customer has provisioned it, and tell them you did.
>
> The thing that must **never** degrade: **idempotency and reconciliation.** If you drop those under load you will double-send after the incident, which is worse than the incident."

---

## 6. Backend Stack — Go, asynq, Redis/Valkey

### Q6.1 — "Why Go for a messaging gateway?"

**The answer that lands:**

> "Three reasons specific to this workload. **Goroutines** map naturally onto one-per-bind loops with cheap context switching — a bind that blocks on a socket read costs a few KB, not a thread. **`context.Context`** gives me a first-class cancellation story, which matters because every long-lived loop must die cleanly on shutdown. And **predictable latency** — no GC pauses of consequence at these allocation rates if you keep the hot path allocation-light.
>
> The honest caveat: Go gives you concurrency primitives, not concurrency correctness. A leaked goroutine holding a bind is still a bug, and the race detector is not a substitute for reasoning about ownership."

### Q6.2 — "Write the per-bind submit loop."

**The answer that lands:**

```go
// A production-shaped submit loop: bounded window, context cancellation,
// and back-pressure instead of rejection.
package gateway

import (
    "context"
    "errors"
    "fmt"
    "sync/atomic"
    "time"
)

var (
    ErrWindowFull  = errors.New("smpp: submit window full")
    ErrBindClosed  = errors.New("smpp: bind closed")
    ErrThrottled   = errors.New("smpp: throttled by smsc")
)

type Submitter interface {
    Submit(ctx context.Context, msg OutboundMessage) (messageID string, err error)
}

// BindLoop owns exactly one SMPP session. One goroutine per bind.
type BindLoop struct {
    bind       Submitter
    window     int32 // max unacknowledged submits
    inflight   int32
    rate       *time.Ticker
}

func NewBindLoop(b Submitter, window int, tps int) *BindLoop {
    return &BindLoop{
        bind:   b,
        window: int32(window),
        // Tick-based pacing: tps submits per second, evenly spaced.
        rate: time.NewTicker(time.Second / time.Duration(tps)),
    }
}

// Run drains jobs until ctx is cancelled or the bind dies.
// The caller owns reconnect; this loop never retries a bind.
func (b *BindLoop) Run(ctx context.Context, jobs <-chan OutboundMessage) error {
    defer b.rate.Stop()

    for {
        select {
        case <-ctx.Done():
            return ctx.Err()

        case <-b.rate.C:
            // Pacing gate passed — try to take work without blocking,
            // so shutdown and back-pressure stay responsive.
            select {
            case msg, ok := <-jobs:
                if !ok {
                    return nil // channel closed: graceful drain complete
                }
                if err := b.dispatch(ctx, msg); err != nil {
                    return fmt.Errorf("bind loop: %w", err)
                }
            default:
                // No work available; do not spin.
            }
        }
    }
}

func (b *BindLoop) dispatch(ctx context.Context, msg OutboundMessage) error {
    // Atomic window check. Increment-and-test, not test-and-increment,
    // so two concurrent callers cannot both slip past the limit.
    n := atomic.AddInt32(&b.inflight, 1)
    if n > b.window {
        atomic.AddInt32(&b.inflight, -1)
        // Back-pressure: caller keeps the message queued. Never drop it.
        return ErrWindowFull
    }

    go func() {
        defer atomic.AddInt32(&b.inflight, -1)

        // Per-submit timeout so one stuck carrier cannot wedge the bind.
        sctx, cancel := context.WithTimeout(ctx, 10*time.Second)
        defer cancel()

        if _, err := b.bind.Submit(sctx, msg); err != nil {
            // Throttling and queue-full are NOT failures of the message.
            // The caller re-queues; the loop keeps running.
            if errors.Is(err, ErrThrottled) || errors.Is(err, ErrWindowFull) {
                return
            }
        }
    }()

    return nil
}
```

> "The three things I'd point out in review: the **atomic increment-and-test** rather than check-then-act, the **per-submit `context.WithTimeout`** so one stuck carrier can't wedge the whole bind, and the fact that **throttling returns to the queue rather than to the customer**."

### Q6.3 — "How do you use asynq for this?"

**The answer that lands:**

```go
package tasks

import (
    "context"
    "encoding/json"
    "errors"
    "fmt"
    "time"

    "github.com/hibiken/asynq"
)

const (
    TaskSendMessage   = "msg:send"
    TaskReconcileDLR  = "msg:reconcile"
    QueueCritical     = "critical" // OTP, transactional
    QueueDefault      = "default"
    QueueBulk         = "bulk"     // campaigns
)

// --- Producer ---------------------------------------------------------

func EnqueueSend(ctx context.Context, c *asynq.Client, m OutboundMessage) error {
    payload, err := json.Marshal(m)
    if err != nil {
        return fmt.Errorf("marshal: %w", err)
    }

    // Unique() gives server-side dedup on the idempotency key for the TTL.
    // A duplicate enqueue returns asynq.ErrTaskIDConflict — that is success
    // from the caller's point of view, not an error to retry.
    _, err = c.EnqueueContext(ctx,
        asynq.NewTask(TaskSendMessage, payload),
        asynq.Queue(queueFor(m.Priority)),
        asynq.MaxRetry(6),
        asynq.Timeout(30*time.Second),
        asynq.Unique(24*time.Hour),
    )
    if errors.Is(err, asynq.ErrTaskIDConflict) {
        return nil // already enqueued — idempotent by design
    }
    return err
}

func queueFor(priority string) string {
    switch priority {
    case "otp", "transactional":
        return QueueCritical
    case "campaign":
        return QueueBulk
    default:
        return QueueDefault
    }
}

// --- Consumer ---------------------------------------------------------

func NewServer(r asynq.RedisClientOpt) *asynq.Server {
    return asynq.NewServer(r, asynq.Config{
        Concurrency: 64,
        // Weighted queues: critical gets 6/10 of the concurrency budget.
        Queues: map[string]int{
            QueueCritical: 6,
            QueueDefault:  3,
            QueueBulk:     1,
        },
        // Exponential backoff with a ceiling, so a carrier outage does not
        // turn into a hot retry loop against a dead downstream.
        RetryDelayFunc: func(n int, err error, t *asynq.Task) time.Duration {
            d := time.Duration(1<<uint(n)) * time.Second
            if d > 5*time.Minute {
                d = 5 * time.Minute
            }
            return d
        },
        ErrorHandler: asynq.ErrorHandlerFunc(func(ctx context.Context, t *asynq.Task, err error) {
            // Retries exhausted or explicitly skipped -> this is a DLQ event.
            metrics.DLQTotal.WithLabelValues(t.Type()).Inc()
        }),
    })
}

func HandleSend(ctx context.Context, t *asynq.Task) error {
    var m OutboundMessage
    if err := json.Unmarshal(t.Payload(), &m); err != nil {
        // Malformed payload will never succeed. SkipRetry stops the loop.
        return fmt.Errorf("%w: %v", asynq.SkipRetry, err)
    }

    // Idempotency guard: a retried task must not double-send.
    if sent, err := store.HasBeenSent(ctx, m.IdempotencyKey); err != nil {
        return err // transient — let asynq retry
    } else if sent {
        return nil // already done — this is the happy path of a retry
    }

    messageID, err := smsc.Submit(ctx, m)
    if err != nil {
        if isPermanent(err) {
            return fmt.Errorf("%w: %v", asynq.SkipRetry, err)
        }
        return err // transient — backoff and retry
    }

    // Persist the correlation key BEFORE returning success, otherwise a
    // crash between submit and persist re-sends the message on retry.
    return store.RecordSubmitted(ctx, m.IdempotencyKey, messageID)
}
```

**The five points that make this answer land:**

1. **`asynq.Unique(ttl)`** for server-side dedup — and treating `ErrTaskIDConflict` as success.
2. **`asynq.SkipRetry`** wrapping permanent failures so they don't burn the retry budget.
3. **Weighted queues** so OTPs are not stuck behind a 500k-row campaign.
4. **`RetryDelayFunc` with a ceiling** — unbounded exponential backoff is a bug.
5. **Persist the correlation key before returning success** — otherwise a crash between submit and persist double-sends.

### Q6.4 — "Redis or Valkey?"

**The answer that lands:**

> "Valkey is the Linux Foundation's BSD-licensed fork of Redis, created after the licence change in 2024. For a new deployment I'd choose Valkey — same protocol, same data structures, permissive licence, and the ecosystem (including asynq's client) speaks the Redis protocol, so the swap is a connection-string change.
>
> The thing to be explicit about is **what Redis/Valkey is and isn't in this architecture**: it is the **queue substrate, the rate-limit counter, the hot session-window cache, and the pub/sub fan-out** — it is **not** the system of record. Every value that must survive a Redis flush needs a durable copy in Postgres. A queue that loses a task on restart is an incident; a cache that loses a key is a cache miss."

### Q6.5 — "How do you shut down a gateway without dropping in-flight messages?"

**The answer that lands:**

> "Three phases, and the order matters:
>
> 1. **Stop accepting new work** — flip the load balancer / readiness probe to failing, so the ingress sheds new requests. In-flight HTTP requests continue.
> 2. **Drain the submit loops** — cancel the _enqueue_ context, not the _submit_ context. The workers stop pulling new tasks but finish the ones they hold. asynq's `srv.Shutdown()` does exactly this.
> 3. **Close binds last** — after the loops are idle, send an orderly unbind and close the TCP session. Closing a bind with work in the window is how you create `UNKNOWN` messages.
>
> The failure mode I watch for: a Kubernetes `SIGKILL` after `terminationGracePeriodSeconds` expires. Set the grace period **longer than the longest legitimate in-flight submit**, or you will manufacture exactly the ambiguity you spent the whole design avoiding."

---

## 7. PostgreSQL Under High Write Volume

### Q7.1 — "3,000 msg/s plus 9,000 DLR/s into one table. Design the schema."

**The answer that lands:**

> "Four techniques, applied in this order:
>
> 1. **Time-range partitioning.** Declarative `PARTITION BY RANGE (created_at)`, daily partitions. This makes retention a `DROP TABLE` instead of a `DELETE` that vacuums for hours, and keeps the working set in cache.
> 2. **Append-only event log + derived state.** Don't `UPDATE` the message row nine times as statuses arrive. Insert an event, and maintain the current state in a narrow table or a materialised view. An update-heavy table under this write rate will bloat and fight autovacuum forever.
> 3. **Batch writes.** `COPY` or multi-row `INSERT ... ON CONFLICT DO NOTHING` in batches of 500–1,000. One transaction per message is the single most common reason gateways can't scale.
> 4. **BRIN indexes on append-only time columns.** A B-tree on `created_at` is a large, hot index that has to be maintained on every insert. BRIN is tiny because the data is naturally clustered by time."

```sql
-- Parent table: partitioned by day on created_at.
CREATE TABLE message_events (
    event_id            BIGSERIAL,
    internal_message_id UUID        NOT NULL,
    channel             TEXT        NOT NULL,
    provider_message_id TEXT,
    status              TEXT        NOT NULL,
    status_rank         SMALLINT    NOT NULL,
    error_code          TEXT,
    occurred_at         TIMESTAMPTZ NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (event_id, created_at)
) PARTITION BY RANGE (created_at);

-- Daily partitions, managed by pg_partman or a simple cron.
CREATE TABLE message_events_2026_12_16
    PARTITION OF message_events
    FOR VALUES FROM ('2026-12-16') TO ('2026-12-17');

-- BRIN: ~1000x smaller than a B-tree on naturally time-ordered data.
CREATE INDEX message_events_created_brin
    ON message_events USING BRIN (created_at);

-- Partial index: only the rows the hot path actually queries.
CREATE INDEX message_events_pending_idx
    ON message_events (internal_message_id, occurred_at DESC)
    WHERE status IN ('SENT', 'ACCEPTED');
```

### Q7.2 — "How do you make status updates idempotent at the database level?"

**The answer that lands:**

> "Two layers. First, a **unique constraint** on `(channel, provider_message_id, status)` so a duplicated webhook produces an `ON CONFLICT DO NOTHING` no-op rather than a second row. Second, the **`status_rank` guard** — an update only applies when the incoming rank is higher:
>
> ```sql
> UPDATE messages
>    SET status      = $2,
>        status_rank = $3,
>        updated_at  = now()
>  WHERE internal_message_id = $1
>    AND status_rank < $3;   -- forward-only; out-of-order arrivals are no-ops
> ```
>
> That single predicate makes the whole out-of-order webhook problem disappear at the storage layer instead of in application code that everyone forgets to write."

### Q7.3 — "What's your connection-pooling strategy?"

**The answer that lands:**

> "**PgBouncer in transaction mode**, sized so that the pool is smaller than Postgres's `max_connections` minus headroom for superuser and replication. The classic failure is one Go service with 500 open connections — Postgres degrades badly well before the connection limit, because each backend is a process.
>
> The transaction-mode caveat that bites people: **session-level features don't survive** — advisory locks, `LISTEN/NOTIFY`, and prepared statements all need care. For a messaging gateway that means `LISTEN/NOTIFY` is off the table for real-time fan-out; use Redis pub/sub instead, and only use advisory locks if you can scope them inside a transaction."

### Q7.4 — "The DLR table is 40 GB and queries are slow. Now what?"

**The answer that lands:**

> "Diagnose before you reach for hardware. `EXPLAIN (ANALYZE, BUFFERS)` on the slow query — the usual culprits are a missing partial index, a partitioned-table scan hitting every partition because the predicate isn't on the partition key, or a bloated index from an update-heavy table.
>
> Then: **drop partitions older than retention** rather than deleting; **reindex concurrently** if the index is bloated; and **move cold history to a columnar store or object storage** if the access pattern is analytical. The one thing I would not do is add a read replica and hope — a replica helps read latency, not write bloat."

---

## 8. Real-Time — WebSockets & Event Streaming

### Q8.1 — "Push live delivery status to a dashboard. Design it."

**The answer that lands:**

```mermaid
flowchart LR
    SMSC["SMSC / Meta / Viber"] --> ING["Webhook + DLR ingest"]
    ING --> DB["Postgres<br/>(event log)"]
    ING --> BUS["Redis pub/sub<br/>or Kafka"]
    BUS --> AGG["Aggregator<br/>per tenant, 1s window"]
    AGG --> WS["WebSocket gateway<br/>stateless, horizontal"]
    WS --> UI["React dashboard"]

    DB --> RECON["Reconciler<br/>catches missed events"]

    style BUS fill:#FFE0B2,stroke:#333
    style AGG fill:#C8E6C9,stroke:#333
    style RECON fill:#E1BEE7,stroke:#333
```

> "Four decisions that matter:
>
> 1. **Aggregate before fan-out.** Pushing 9,000 raw status events/s to every open browser is unnecessary and expensive. Coalesce per tenant on a 1-second window — the human eye cannot read faster than that anyway.
> 2. **The WebSocket gateway must be stateless.** Connection state lives in Redis so any gateway instance can serve any connection, and a deploy doesn't drop every browser session.
> 3. **Reconnect must resync, not replay.** On reconnect the client sends `last_event_id` and the server either replays from the log or, if the gap is too large, sends a full snapshot. Replaying a two-hour backlog is a waste; a snapshot is honest.
> 4. **Heartbeat both ways.** Server ping / client pong with a dead-connection timeout. Half-open TCP connections are invisible to your load balancer and will silently accumulate."

### Q8.2 — "How do you handle back-pressure on a WebSocket?"

**The answer that lands:**

> "A slow client must never be able to slow the server. Three mechanisms:
>
> - **Per-connection bounded buffer** with a drop policy — when it fills, drop the **oldest** status events for that connection and send a `resync` marker. The client refetches state rather than the server buffering without limit.
> - **Coalescing rather than queuing** — if the same message has three pending status updates, send only the highest-rank one.
> - **Slow-consumer detection** — if a connection's write queue stays full for N seconds, close it. A client that cannot keep up is not a client you should be holding memory for.
>
> The anti-pattern is an unbounded per-connection channel. It converts one slow laptop on hotel Wi-Fi into a server memory incident."

### Q8.3 — "WebSockets or SSE?"

**The answer that lands:**

> "For live delivery status, **SSE is usually the better fit**. It's unidirectional — which is exactly what status streaming is — it runs over plain HTTP so proxies and CDNs behave, and it reconnects automatically with `Last-Event-ID`.
>
> I reach for WebSockets when I need **bidirectional** traffic: live chat, collaborative editing, or a client that sends acks and subscriptions over the same connection. For a dashboard reading status, WebSockets are more machinery than the problem needs — and more ways to leak connections."

---

## 9. Frontend — React, Next.js, TypeScript

### Q9.1 — "Model a message with a status that can only move forward."

**The answer that lands:**

> "A **discriminated union**, not five booleans. Booleans let you represent impossible states — `isSent && isFailed` — and every consumer then has to guess which one wins."

```typescript
// A message's lifecycle as a discriminated union. Impossible states are
// unrepresentable, and the compiler forces every consumer to handle each case.
export type MessageState =
  | { phase: "queued"; queuedAt: string }
  | { phase: "submitted"; submittedAt: string; providerId?: string }
  | { phase: "accepted"; acceptedAt: string; providerId: string }
  | { phase: "delivered"; deliveredAt: string; providerId: string }
  | { phase: "read"; readAt: string; providerId: string }
  | {
      phase: "undeliverable";
      failedAt: string;
      providerId: string;
      reason: string;
    }
  | { phase: "expired"; expiredAt: string; providerId: string }
  | { phase: "unknown"; since: string; providerId?: string; note: string };

export interface Message {
  id: string;
  channel: "sms" | "whatsapp" | "viber" | "telegram";
  recipient: string;
  body: string;
  segments: number;
  state: MessageState;
}

// Monotonic rank so out-of-order status events cannot regress the UI.
const RANK: Record<MessageState["phase"], number> = {
  queued: 0,
  submitted: 1,
  accepted: 2,
  unknown: 2, // ambiguous — same rank as accepted, never moves backward
  delivered: 3,
  read: 4,
  undeliverable: 3,
  expired: 3,
};

/**
 * Apply an incoming status event. Returns the existing message unchanged
 * if the event is a duplicate or arrives out of order — this is the single
 * place the UI is protected from at-least-once, unordered delivery.
 */
export function applyStatus(msg: Message, incoming: MessageState): Message {
  if (RANK[incoming.phase] < RANK[msg.state.phase]) return msg;
  if (RANK[incoming.phase] === RANK[msg.state.phase]) return msg; // duplicate
  return { ...msg, state: incoming };
}

// Exhaustiveness: adding a phase without a handler is a compile error.
export function statusLabel(state: MessageState): string {
  switch (state.phase) {
    case "queued":
      return "Queued";
    case "submitted":
      return "Submitted";
    case "accepted":
      return "Accepted by carrier";
    case "delivered":
      return "Delivered";
    case "read":
      return "Read";
    case "undeliverable":
      return `Failed: ${state.reason}`;
    case "expired":
      return "Expired";
    case "unknown":
      return "Awaiting reconciliation";
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
```

> "The two details worth calling out: the **`unknown` phase shares a rank with `accepted`** so a late DLR cannot push it backwards, and the **`never` exhaustiveness check** means adding a new phase to the union breaks the build until every renderer handles it."

### Q9.2 — "50,000 rows, live updates, the browser is janking. Fix it."

**The answer that lands:**

> "Three layers of fix, cheapest first:
>
> 1. **Virtualise the list** (`react-window` / `@tanstack/virtual`). Rendering 50k DOM nodes is never going to work; render the ~30 visible rows.
> 2. **Stop re-rendering the whole list per event.** Key the row component by message ID and memo it, so one status change re-renders one row. Store the event stream in a `Map` outside React state and subscribe per-row, or use a store with fine-grained selectors.
> 3. **Coalesce events at the source.** The WebSocket should already be batching per tenant; if it is not, fix it server-side rather than throttling in the browser.
>
> The measurement step people skip: **React DevTools Profiler first**. Half the time the problem is an unstable `key`, a new object literal in a dependency array, or a context whose value changes on every render — not the row count."

### Q9.3 — "Where does server state live in a Next.js app?"

**The answer that lands:**

> "**Server state is not client state.** Caching a delivery-status list in `useState` and hand-rolling refetch logic recreates a query library badly. Use TanStack Query (or the App Router's server components + `revalidateTag` for the parts that are genuinely static).
>
> The split I use:
>
> - **Server components** for the initial render — no loading spinner, data arrives with HTML.
> - **TanStack Query** for anything that mutates or refreshes — it gives stale-while-revalidate, retries, and cache invalidation for free.
> - **Zustand or context** only for true UI state — filters, selection, panel open/closed.
> - **The WebSocket subscription** lives in a `useEffect` and writes into the query cache via `queryClient.setQueryData`, so the live stream and the REST fetch share one source of truth."

```typescript
// Live status events write into the same cache the REST query populates,
// so the UI has one source of truth instead of two that drift apart.
export function useLiveMessageStatus(tenantId: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const ws = new WebSocket(`${WS_BASE}/tenants/${tenantId}/events`);

    ws.onmessage = (event) => {
      const payload: StatusEvent = JSON.parse(event.data);

      queryClient.setQueryData<Message[]>(
        ["messages", tenantId],
        (old) =>
          old?.map((m) =>
            m.id === payload.messageId ? applyStatus(m, payload.state) : m
          ) ?? old
      );
    };

    // Reconnect with a lastEventId so the server can replay or snapshot
    // rather than leaving the client with a silent gap.
    ws.onclose = () => scheduleReconnect(tenantId, lastEventIdRef.current);

    // Cleanup is mandatory — a leaked socket per mount is how a dashboard
    // ends up with 40 open connections after an hour of navigation.
    return () => ws.close();
  }, [tenantId, queryClient]);
}
```

### Q9.4 — "What would you put behind a feature flag in this product?"

**The answer that lands:**

> "Anything whose blast radius is customer-visible and reversible: a **new carrier route**, a **new channel integration**, a **template fallback behaviour**. The specific reason in this domain is that routing changes are **silent failures** — a route that works at 10 TPS and dies at 500 TPS looks fine in staging. Gate on tenant, ramp at 1% → 10% → 100%, and make the kill switch a single flag rather than a deploy.
>
> What I would **not** flag: idempotency, reconciliation, and audit logging. Those are correctness invariants, and flagging them means you have a code path where they are off."

---

## 10. AI-Assisted Engineering — The Mandatory Section

> This is explicitly listed as **mandatory** in the JD. Treat it as a real interview topic with a real rubric, not a checkbox. The winning posture is **specific and sceptical** — "I use it for everything" reads as naive, and "I don't trust it" reads as resistant.

### Q10.1 — "How do you use AI coding assistants in your workflow?"

**The answer that lands** — be concrete about the loop, not the tool:

> "I use them at four points in the loop, and I verify differently at each:
>
> | Stage           | What I delegate                                                | How I verify                                         |
> | --------------- | -------------------------------------------------------------- | ---------------------------------------------------- |
> | **Exploration** | "Where does DLR correlation happen in this repo?"              | Read the files it names — it hallucinates paths      |
> | **Boilerplate** | Struct definitions, SQL DDL, test scaffolding, migration files | Compile + run; these are cheap to check              |
> | **Debugging**   | "Why does this goroutine leak?" — hypothesis generation        | Reproduce locally; never apply a fix I can't explain |
> | **Design**      | Trade-off brainstorming, "what am I missing?"                  | Treat as a junior's first draft, not a decision      |
>
> The rule I hold: **the assistant can propose, but I own the diff.** I read every line before it lands, and I can defend every line in review. If I cannot explain why a line exists, it does not go in."

### Q10.2 — "Where has an assistant burned you?"

**Have a real story.** The strongest version is domain-specific:

> "I asked it to write an SMPP DLR parser and it confidently produced a regex that parsed the `message_id` as an integer. It compiles, it passes a happy-path test, and it is wrong — **`message_id` is an opaque ASCII string**, and some SMSCs return hex, some return decimal, and some return a prefixed format. The bug would have surfaced as 'unknown message IDs' in production at 3am, on the carrier that uses the format I didn't test.
>
> That taught me the general rule: **assistants are weakest exactly where the spec is unusual.** A protocol with an obscure 1999 field semantic is precisely the place where a plausible-looking answer is most likely wrong. I now verify any protocol-level constant against the spec text, not against the model's confidence."

### Q10.3 — "How do you prevent AI-generated code from degrading the codebase?"

**The answer that lands:**

> "Four guardrails, in order of leverage:
>
> 1. **Tests the assistant did not write.** If the assistant writes both the code and the test, they can be wrong in the same direction. I write the failing test first, or I write the assertion independently.
> 2. **Deterministic checks** — lint, types, `go vet`, `tsc --noEmit`. Cheap, fast, and they catch a large class of plausible-but-broken output.
> 3. **Review the diff, not the summary.** The assistant's description of what it changed is not the change.
> 4. **Boring code.** Generated code tends toward cleverness and toward abstractions nobody asked for. I strip it back to the simplest thing that passes the tests."

### Q10.4 — "What would you never delegate?"

**The answer that lands:**

> "Three things, categorically:
>
> - **Protocol constants and error-code tables.** I verify these against the spec. A wrong hex value is a silent, expensive bug.
> - **Security-sensitive code** — signature verification, auth, anything with a constant-time comparison. The failure mode is subtle and the cost is a breach.
> - **Concurrency and shutdown logic.** Race conditions and leaked goroutines are exactly the bugs that pass tests and fail in production, and they need a human reasoning about ownership and lifetime."

---

## 11. System Design Prompts

### 11.1 The prompts you should expect

| Prompt                                                 | The trap                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| **"Design a multi-channel messaging gateway."**        | Jumping to boxes before clarifying channels, volume, and SLAs |
| **"Design a WhatsApp Business API integration."**      | Forgetting the session window and template lifecycle          |
| **"Design a delivery-receipt reconciliation system."** | Assuming DLRs are reliable, ordered, and complete             |
| **"Design an SMS gateway at 5,000 TPS."**              | Ignoring per-carrier limits and bind capacity                 |
| **"Design a real-time delivery dashboard."**           | Streaming raw events to browsers                              |
| **"Design a rate limiter for per-tenant messaging."**  | Only limiting by TPS, not by unique recipients                |
| **"Design a campaign scheduler for 10M messages."**    | Not thinking about quiet hours, DND, and throttling           |

### 11.2 Worked answer — "Design a multi-channel messaging gateway"

**Step 1 — Clarify (do not skip this; it is 20% of the score).**

- Which channels? SMS only, or SMS + WhatsApp + Viber + Telegram?
- Volume: steady TPS, peak multiplier, daily volume?
- Are we a CPaaS (many tenants) or a single enterprise?
- Latency SLA for OTP? (Usually seconds, and it changes the whole design.)
- Do we own carrier relationships, or buy from aggregators?
- Compliance: which jurisdictions? (Drives DLT, 10DLC, DND, opt-out.)

**Step 2 — Estimate.**

> "Say 3,000 msg/s steady, 8,000 peak, 100M/day. At ~1 KB per message row plus ~3 status events at ~300 B each, that's roughly 100 GB/day of raw events before indexes — so partitioning and retention are not optional, they're the design."

**Step 3 — High-level design.**

```mermaid
flowchart TB
    API["REST API<br/>auth, validation, idempotency"] --> Q["Priority queues<br/>OTP / transactional / bulk"]
    Q --> ROUTER["Router<br/>LCR + health + channel policy"]
    ROUTER --> SMPP["SMPP pool<br/>per-carrier binds"]
    ROUTER --> WA["WhatsApp client"]
    ROUTER --> VB["Viber client"]
    ROUTER --> TG["Telegram client"]
    SMPP --> CARRIER["Carriers / aggregators"]
    WA --> META["Meta Graph API"]
    VB --> PARTNER["Viber partner API"]
    TG --> TELE["Telegram Bot API"]

    CARRIER --> ING["DLR / webhook ingest"]
    META --> ING
    PARTNER --> ING
    TELE --> ING

    ING --> DB["Postgres<br/>partitioned event log"]
    ING --> BUS["Redis pub/sub"]
    BUS --> WS["WebSocket gateway"]
    WS --> UI["React dashboard"]

    DB --> RECON["Reconciler<br/>TTL + CDR matching"]
    RECON --> Q

    style ROUTER fill:#FFE0B2,stroke:#333
    style DB fill:#C8E6C9,stroke:#333
    style RECON fill:#E1BEE7,stroke:#333
```

**Step 4 — Deep dives** (the interviewer will pick two; be ready on all four):

1. **Routing.** Per-route health score from recent error rate and latency; LCR within a cost ceiling; channel preference rules (WhatsApp first if the window is open, else SMS). Never let one dead carrier take down the pool.
2. **Throughput.** Per-bind window sizing by Little's Law; AIMD on throttling; queue depth caps with oldest-first shedding; weighted priority queues so OTP is never behind a campaign.
3. **Idempotency.** Client key → `SET NX` lock → payload hash → cached response. Separate correlation table for provider message IDs. Rank-based status updates.
4. **Reconciliation.** A job that finds messages stuck in `ACCEPTED` with no DLR past TTL, queries carrier CDRs where available, and moves them to `NO_DLR` or `UNDELIVERED` with an explicit reason. **Never silently mark them delivered.**

**Step 5 — Wrap up.**

> "Single points of failure: the router (stateless, so easy), Postgres (primary + standby, failover costs a few seconds of write stall), and each carrier bind (isolated by design). The thing I'd watch hardest in month one is **DLR ratio per route** — a slow carrier degradation shows up there long before it shows up in error rates."

---

## 12. Coding Drills

### 12.1 The four you should be able to write cold

| Drill                          | What it tests                     | Common mistake                            |
| ------------------------------ | --------------------------------- | ----------------------------------------- |
| **Token-bucket rate limiter**  | Concurrency, time, atomicity      | Non-atomic read-modify-write              |
| **Idempotency middleware**     | Race handling, payload hashing    | Caching after the side effect, not before |
| **Bounded worker pool**        | Channels, back-pressure, shutdown | Unbounded goroutine spawn                 |
| **Out-of-order event applier** | State machines, monotonicity      | Applying arrival order instead of rank    |

### 12.2 Worked drill — per-tenant token bucket in Go

```go
package ratelimit

import (
    "context"
    "fmt"
    "time"

    "github.com/redis/go-redis/v9"
)

// Lua keeps the refill-and-consume atomic. Doing this in Go with
// GET/SET would let two gateways both see "1 token left" and both take it.
var tokenBucketLua = redis.NewScript(`
local key        = KEYS[1]
local capacity   = tonumber(ARGV[1])
local refillRate = tonumber(ARGV[2])
local now        = tonumber(ARGV[3])
local requested  = tonumber(ARGV[4])

local bucket = redis.call("HMGET", key, "tokens", "updated_at")
local tokens     = tonumber(bucket[1]) or capacity
local updated_at = tonumber(bucket[2]) or now

-- Refill proportionally to elapsed time, capped at capacity.
local elapsed = math.max(0, now - updated_at)
tokens = math.min(capacity, tokens + (elapsed * refillRate))

if tokens < requested then
  -- Persist the refill so the next caller sees an accurate bucket.
  redis.call("HMSET", key, "tokens", tokens, "updated_at", now)
  redis.call("PEXPIRE", key, 3600000)
  return 0
end

tokens = tokens - requested
redis.call("HMSET", key, "tokens", tokens, "updated_at", now)
redis.call("PEXPIRE", key, 3600000)
return 1
`)

type Limiter struct {
    rdb *redis.Client
}

func (l *Limiter) Allow(
    ctx context.Context,
    tenantID string,
    capacity, refillPerSec, requested float64,
) (bool, error) {
    now := float64(time.Now().UnixNano()) / 1e9
    ok, err := tokenBucketLua.Run(
        ctx, l.rdb,
        []string{fmt.Sprintf("rl:tenant:%s", tenantID)},
        capacity, refillPerSec, now, requested,
    ).Int64()
    if err != nil {
        // Fail CLOSED on the limiter, not open: an unbounded send during
        // a Redis outage is how you get a carrier to cut you off.
        return false, fmt.Errorf("ratelimit: %w", err)
    }
    return ok == 1, nil
}
```

> "Two points I want to make in review: the **Lua script makes refill-and-consume atomic** — a naive `GET`/`SET` pair lets two gateways both take the last token. And the limiter **fails closed**, because the failure mode of failing open on a messaging platform is a carrier cutting off your binds."

### 12.3 Worked drill — reconcile out-of-order DLRs in SQL

```sql
-- Idempotent, order-independent status application.
-- The status_rank predicate makes a late or duplicate DLR a no-op.
UPDATE messages
   SET status      = $2,
       status_rank = $3,
       provider_id = COALESCE(provider_id, $4),
       updated_at  = now()
 WHERE internal_message_id = $1
   AND status_rank < $3;
```

> "I'd explain that this is deliberately _not_ `WHERE status <> $2` — the rank predicate is what protects against a `delivered` arriving after a `read`, which is a real and common case."

---

## 13. Behavioural — STAR(C) Story Bank

> Prepare **six** stories. You will be asked for at least four, and the same story can serve two prompts if you frame it well.

### 13.1 The prompts and what they really want

| Prompt                                           | What they are actually testing                          |
| ------------------------------------------------ | ------------------------------------------------------- |
| "Tell me about a production incident you owned." | Do you have a real one, and can you be honest about it? |
| "A time you improved throughput or reliability." | Can you quantify, or do you just say "made it better"?  |
| "A time you disagreed with a decision."          | Can you disagree with data and commit anyway?           |
| "A time you worked directly with a customer."    | Can you translate friction into a requirement?          |
| "A time you were wrong."                         | Ego check — this is a green flag if you answer it well  |
| "A time you had to learn something fast."        | Ownership and learning speed                            |

### 13.2 Story template — fill this in before the interview

```markdown
**Title:** <one line>
**Prompt it answers:** <which questions this covers>

**Situation:** <2 sentences. What was the system, what was the scale?>
**Task:** <1 sentence. What was YOUR responsibility, specifically?>
**Action:** <3-4 bullets. What you did, in order, with the reasoning.>
**Result:** <Numbers. Before/after. What the customer saw.>
**Consequence / what I'd do differently:** <1-2 sentences. This is the senior signal.>
```

### 13.3 A worked example

> **Title:** Carrier throttling was silently dropping 4% of OTP traffic
>
> **Situation:** We ran a 12-bind SMPP pool to a single aggregator at ~800 TPS. OTPs were the highest-priority traffic and had a 30-second delivery SLA.
>
> **Task:** I owned the submit path. Delivery SLA breaches had climbed to ~4% of OTP volume and the carrier kept saying "nothing changed on our side."
>
> **Action:** I added per-route instrumentation separating **submit rate, accept rate, and DLR ratio** — the aggregate metrics had been hiding the problem. That showed accept rate dropping to 96% during the 18:00–20:00 window. I traced it to `ESME_RTHROTTLED` responses being counted as failures and the message being dropped rather than re-queued. I changed the submit loop to treat throttling as **back-pressure** — re-queue with AIMD, never drop — and split OTP onto a dedicated bind with its own window.
>
> **Result:** Accept rate went to 99.9%. OTP p99 time-to-delivery dropped from 34s to 2.1s. Cost went up ~3% because we were now using a second route, which I documented as the explicit trade for the SLA.
>
> **What I'd do differently:** I spent two days arguing with the carrier before instrumenting. The metrics would have told me the answer in an hour. **Instrument first, argue second.**

### 13.4 Questions to ask the interviewer

Pick three. Asking good questions is a signal, and these are domain-specific enough to land:

1. "What's your current peak TPS, and what's the binding constraint — carrier capacity, your own queue, or the database?"
2. "How do you handle messages stuck in an ambiguous state after a bind drop — is there a reconciliation process, or does it become a support ticket?"
3. "Which channels are live today, and are there any you're migrating off or adding this year?"
4. "What does on-call look like for the gateway — who gets paged for a DLR ratio drop, and what's the runbook?"
5. "How much of the routing logic is carrier-specific versus a generic LCR engine?"
6. "Where does AI tooling help the team most today, and where has it caused problems?"

---

## 14. Project Walkthrough Template

> Time yourself. **Four minutes.** If you need eight, you are narrating the repo instead of telling the story.

```markdown
## 1. The system in one sentence

<What it does, for whom, at what scale.>

## 2. Scale numbers (memorise these)

- Peak TPS: **_ | Daily volume: _**
- Channels: **_ | Carriers/aggregators: _**
- p99 submit latency: **_ | DLR ratio: _**

## 3. Architecture (draw 5-7 boxes)

[API] -> [Queue] -> [Router] -> [Channel clients]
|
[DLR ingest] -> [DB] -> [Dashboard]

## 4. The three hardest parts

1. <Problem> -> <what you did> -> <result>
2. <Problem> -> <what you did> -> <result>
3. <Problem> -> <what you did> -> <result>

## 5. One thing I'd redesign today

<Be specific and honest. This is the strongest senior signal in the whole walkthrough.>

## 6. One thing that went badly

<An incident, a wrong call, a post-mortem. Have the numbers.>
```

**What to include if you have no messaging experience:** build a small one. A weekend project that speaks SMPP to a simulator (or to a free aggregator trial), writes to Postgres, and renders a live dashboard is _genuinely_ enough to answer "have you operated a gateway?" honestly — because you will have hit the real problems: bind lifecycle, windowing, DLR parsing, out-of-order status, and idempotency.

---

## 15. Nice-to-Have Topics

> These are explicitly "preferred, not required." Know enough to hold a conversation, not enough to be quizzed.

### 15.1 Kannel and Jasmin

| Aspect       | **Kannel**                                                                                 | **Jasmin**                                              |
| ------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Language     | C                                                                                          | Python (Twisted)                                        |
| Architecture | Single process, bearerbox + smsbox                                                         | Modular: jasmind, interceptor, message router           |
| Queue        | Internal                                                                                   | RabbitMQ                                                |
| Config       | Text file (`kannel.conf`)                                                                  | Runtime API + config                                    |
| Strength     | Battle-tested, very stable, low overhead                                                   | Programmable routing, HTTP API, modern                  |
| Weakness     | Routing logic is config-limited                                                            | Twisted's learning curve; heavier operational footprint |
| Key settings | `max-pending-submits` (default 10), `enquire-link-interval` (30s), `reconnect-delay` (10s) | Per-connector SMPP settings via the API                 |

> "The interesting engineering point about both: they exist because **the carrier-facing layer is the hardest part to get right** — bind lifecycle, windowing, reconnect, and DLR correlation. If you build on one, you inherit those; if you build your own, you will re-implement all of them and make the same mistakes. The trade-off is control: a Kannel deployment fights you the moment you need routing logic it wasn't designed for."

### 15.2 Carrier operations

- **Least-cost routing (LCR):** route by price within a quality floor. The naive version optimises cost and silently destroys deliverability — always pair cost with a health score.
- **Sender ID / shortcode provisioning:** alphanumeric sender IDs are country-specific (some countries allow free-form, some require pre-registration, some ignore them entirely). Shortcodes are expensive, slow to provision, and support MO.
- **A2P 10DLC (US):** campaign registration with a registry, a trust score, and **per-carrier messages-per-second limits** that vary by campaign type. Low trust score = low throughput.
- **India DLT:** principal entity registration, header registration, and **content template registration with variable markers**. Scrubbing is zero-tolerance — an unregistered template variation gets blocked, and repeated violations get your entity suspended.
- **DND / opt-out:** a message to a registered DND number without an explicit opt-in is a compliance violation, not a delivery failure. The gateway needs opt-out state on the send path, not as an afterthought.
- **SMS firewall / grey routes:** a "cheap" route that terminates international A2P traffic as local person-to-person traffic is a grey route. It is cheap because it is fraud, it destroys deliverability, and it gets your sender IDs blacklisted.

### 15.3 RCS, SIP, and voice

- **RCS Business Messaging** — Google's carrier-backed rich messaging, verified sender, suggested replies, read receipts, richer media than SMS. Adoption is carrier-dependent and geography-dependent, which is the main reason it's a nice-to-have.
- **SIP / WebRTC / Asterisk / FreeSWITCH / Kamailio** — an adjacent stack. SIP is the signalling protocol for VoIP; WebRTC is the browser media stack; Asterisk and FreeSWITCH are PBX/media servers; Kamailio is a SIP proxy/registrar. If you have voice experience, connect it explicitly: **SIP is to voice what SMPP is to SMS** — a long-lived session protocol with its own state machine, its own keepalives, and its own failure modes.

### 15.4 Infrastructure

> Docker + Kubernetes for a gateway is mostly about **three things**: graceful shutdown (covered in §6.5), **stateful connection management** (a pod restart drops binds — so use a readiness gate that drains before terminating), and **resource limits** tuned for connection count rather than CPU. A gateway pod with a 100 MB memory limit and 5,000 open sockets is a crash loop waiting to happen.

---

## 16. The 14-Day Study Plan

```mermaid
gantt
    title 14-day preparation plan
    dateFormat YYYY-MM-DD
    axisFormat %b %d

    section Days 1-3 · SMPP
    Bind types, PDU lifecycle, DLR      :a1, 2026-12-17, 2d
    Encoding, UDH, error codes         :a2, after a1, 1d

    section Days 4-6 · Channels
    WhatsApp: windows, templates, webhooks :b1, after a2, 2d
    Viber + Telegram + comparison       :b2, after b1, 1d

    section Days 7-9 · Backend
    Go concurrency, asynq, queues      :c1, after b2, 2d
    Postgres partitioning, indexes     :c2, after c1, 1d

    section Days 10-11 · Frontend
    React state, TS unions, WebSockets :d1, after c2, 2d

    section Days 12-13 · Design
    System design prompts, mock runs   :e1, after d1, 2d

    section Day 14 · Polish
    STAR stories, walkthrough, rest    :f1, after e1, 1d
```

**Daily rhythm (2–3 hours):**

- **Morning (60 min)** — one domain section from this page, answered out loud.
- **Midday (45 min)** — one coding drill, written from scratch, no autocomplete.
- **Evening (30 min)** — one system-design prompt sketched on paper with a 20-minute timer.
- **Day 7 and Day 13** — a full mock interview with a human, not a mirror.

---

## 17. Day-Before Checklist

- [ ] Re-read §3 (SMPP drills) and §4 (channel drills) — these are the gate.
- [ ] Re-read the **SMPP quick-reference card** in the [protocol reference](../05-messaging/smpp-protocol.md).
- [ ] Rehearse your **project walkthrough** with a 4-minute timer, out loud.
- [ ] Rehearse **six STAR(C) stories** — especially the incident and the "I was wrong" one.
- [ ] Re-skim the **status/error-code tables** (§3.8, §4.1).
- [ ] Re-read your **three questions for the interviewer**.
- [ ] Verify the **current API versions and policy dates** for whichever channel the company uses — these change.
- [ ] Charge laptop, test camera and mic, clear the desk.
- [ ] Sleep 8 hours. A messaging interview at 10am after 4 hours of sleep is a self-inflicted loss.

---

## 18. TL;DR Cheat-Sheet

- **Accepted ≠ delivered.** `submit_sm_resp` success means custody, not delivery. Only a DLR proves delivery — and DLRs get lost, duplicated, and reordered.
- **Never resubmit on an ambiguous timeout.** Move to `UNKNOWN`, reconcile, and tell the customer the truth.
- **Throttling is back-pressure, not an error.** Re-queue with AIMD; never drop the message.
- **Window = TPS × RTT.** Size it, then add headroom for variance.
- **Encoding decides cost.** GSM 7-bit gives 160; UCS-2 gives 70; UDH costs 7 octets per segment; escaped characters cost two septets.
- **Three webhook auth schemes, three different keys.** Meta = HMAC over raw body with App Secret; Viber = HMAC with auth token; Telegram = plain header secret, no body signature.
- **Session windows differ per channel.** WhatsApp 24h; Viber 24h or 60 messages; Telegram none.
- **Meta gives you no send idempotency.** Your gateway owns dedup, and a timeout is irreducibly ambiguous.
- **Status is rank-based, not arrival-based.** Out-of-order webhooks are normal.
- **Never gate logic on WhatsApp `read`.** It is user-disableable and `delivered` may be skipped.
- **Partition, batch, and BRIN.** Postgres under 12k writes/s is a design problem, not a hardware problem.
- **Push back-pressure upstream.** The bottleneck is always downstream.
- **Assistants propose; you own the diff.** Verify protocol constants against the spec, always.

---

## 🧠 Knowledge Check

<Quiz
  quiz-id="12-interview-prep-telecom-messaging"
  title="Telecom Messaging Engineer Mastery Quiz"
  description="Test your depth on SMPP semantics, OTT channel rules, throughput, and reliability."
  :questions="[
    {
      id: 'tm-1',
      question: 'A submit_sm_resp returns command_status = 0 (ESME_ROK) with a message_id. What does this prove?',
      options: [
        'The message was delivered to the handset',
        'The SMSC accepted custody of the message — delivery is still unproven and only a DLR can confirm it',
        'The carrier has billed the message and it cannot fail',
        'The message was queued for a delivery receipt that is guaranteed to arrive'
      ],
      answer: 1,
      explanation: 'ESME_ROK means the SMSC accepted custody. The message can still fail at the MSC, be dropped by a firewall, hit a dead subscriber, or expire in the store-and-forward queue. Only a deliver_sm DLR proves delivery — and even DLRs can be lost, duplicated, or reordered.'
    },
    {
      id: 'tm-2',
      question: 'Your bind drops with 400 submits unacknowledged. What is the correct response?',
      options: [
        'Immediately resubmit all 400 messages on the new bind, since the old one is gone',
        'Mark all 400 as failed and notify the customer',
        'Move them to an UNKNOWN / PENDING_RECONCILE state, reconnect, and reconcile out-of-band — never resubmit without proof of non-acceptance',
        'Retry them on a different carrier, since that bind is unavailable'
      ],
      answer: 2,
      explanation: 'An unacknowledged PDU may have been accepted with the response lost. Blind resubmission double-charges customers. A new bind starts a fresh sequence space, so old sequence numbers cannot correlate. The honest state is UNKNOWN until reconciliation proves otherwise.'
    },
    {
      id: 'tm-3',
      question: 'Which response to ESME_RTHROTTLED (0x58) is correct?',
      options: [
        'Return HTTP 500 to the customer, since the message failed',
        'Drop the message and log an error',
        'Treat it as back-pressure: keep the message queued, reduce the effective window (AIMD), and retry with jittered delay',
        'Immediately retry in a tight loop until the SMSC accepts it'
      ],
      answer: 2,
      explanation: 'Throttling is a soft capacity signal, not a message failure. The gateway absorbs it by re-queuing and slowing down. Dropping the message or returning 5xx makes the gateway capacity problem the customer problem, and tight-loop retries worsen the congestion.'
    },
    {
      id: 'tm-4',
      question: 'How do the three OTT webhook authentication schemes differ?',
      options: [
        'All three use HMAC-SHA256 over the raw body with an app secret',
        'Meta: HMAC-SHA256 over raw body with App Secret. Viber: HMAC-SHA256 over raw body with auth token. Telegram: a plain shared-secret header, no body signature.',
        'All three send a bearer token in the Authorization header',
        'Meta and Viber use HMAC; Telegram uses mutual TLS'
      ],
      answer: 1,
      explanation: 'Meta uses X-Hub-Signature-256 (HMAC over raw bytes, keyed by the App Secret). Viber uses X-Viber-Content-Signature (HMAC over raw bytes, keyed by the auth token). Telegram uses X-Telegram-Bot-Api-Secret-Token — a static secret in a header, not an HMAC, so it must be treated as a credential.'
    },
    {
      id: 'tm-5',
      question: 'A WhatsApp status webhook arrives with status=delivered, but your record already shows status=read. What should happen?',
      options: [
        'Apply it — the latest webhook wins',
        'Apply it only if the timestamp is newer',
        'Ignore it — status must be applied by rank, not arrival order, so a lower-rank event is a no-op',
        'Reset the status to delivered and mark the read event as invalid'
      ],
      answer: 2,
      explanation: 'Webhook delivery is at-least-once and unordered. Status transitions must be forward-only by rank (failed < sent < delivered < read). A late delivered after a read is a no-op, enforced either in application code or with a status_rank < $newRank predicate in SQL.'
    },
    {
      id: 'tm-6',
      question: 'Which statements about the WhatsApp 24-hour customer service window are correct? (Select all that apply)',
      type: 'multiple',
      options: [
        'It opens when the user messages the business and resets on every new inbound message',
        'Outside it, only approved templates may be sent — free-form sends fail with 131047',
        'It is a billing window only and does not affect what you are allowed to send',
        'It applies to Telegram Bot API conversations as well'
      ],
      answer: [0, 1],
      explanation: 'The 24h window is a send-permission window: it opens on inbound user messages and resets each time. Outside it, only approved templates go through (131047 otherwise). It is not merely a billing concept, and Telegram has no session window at all.'
    },
    {
      id: 'tm-7',
      question: 'Why can you not gate business logic on a WhatsApp read event?',
      options: [
        'Read events are only sent for template messages',
        'Read receipts are user-controllable — recipients can disable them, in which case delivered is the terminal state, and a read can also arrive without a preceding delivered',
        'Read events are only delivered once per conversation',
        'Meta delays read events by up to 24 hours'
      ],
      answer: 1,
      explanation: 'If the recipient disables read receipts in their privacy settings, no read event is ever emitted and delivered becomes terminal. Meta also documents that delivered is sometimes omitted when read implies delivery. Read is useful for analytics and UX hints, never for gating logic.'
    },
    {
      id: 'tm-8',
      question: 'For 3,000 messages/s plus 9,000 DLR events/s into PostgreSQL, which combination is the right starting point?',
      options: [
        'One big table, a B-tree index on created_at, and a read replica',
        'Time-range partitioning, batched inserts (COPY or multi-row ON CONFLICT), an append-only event log, and BRIN indexes on time columns',
        'Switch to a NoSQL store because relational databases cannot handle this write volume',
        'Increase max_connections and let each message open its own connection'
      ],
      answer: 1,
      explanation: 'Partitioning makes retention a DROP TABLE instead of a vacuum-heavy DELETE. Batched writes avoid per-message transaction overhead. An append-only event log avoids update bloat from repeated status changes. BRIN is tiny on naturally time-ordered data where a B-tree would be large and hot. More connections make Postgres worse, not better.'
    },
    {
      id: 'tm-9',
      question: 'In an asynq worker, a task fails with a malformed JSON payload. How should you return the error?',
      options: [
        'Return the raw error so asynq retries with exponential backoff',
        'Wrap it with asynq.SkipRetry so the task is archived to the DLQ immediately instead of burning the retry budget',
        'Return nil and log it, so the queue does not back up',
        'Panic, so the worker restarts'
      ],
      answer: 1,
      explanation: 'A malformed payload will never succeed on retry. asynq.SkipRetry stops the retry loop and archives the task, which preserves it for inspection while freeing worker capacity. Returning the raw error burns retries on a permanently broken task; returning nil silently loses the message.'
    },
    {
      id: 'tm-10',
      question: 'When queue depth hits capacity during a downstream slowdown, which messages should be shed?',
      options: [
        'The newest, since they are cheapest to reject',
        'The oldest, since a message that has waited hours has likely lost its purpose — and deliver stale OTPs is worse than failing them',
        'A random sample, to be fair',
        'None — grow the queue without bound until the downstream recovers'
      ],
      answer: 1,
      explanation: 'For messaging, age is a proxy for value: an OTP that waited four hours is worthless, while a message that just arrived still has a chance. Shedding the oldest bounds memory and avoids delivering stale transactional content. An unbounded queue turns a slowdown into a memory incident.'
    }
  ]"
/>

---

## Related pages

- [SMPP v3.4 Protocol Reference](../05-messaging/smpp-protocol.md) — the spec-grounded deep dive behind §3
- [Messaging & Event-Driven Architecture](../05-messaging/README.md) — queues, Kafka vs RabbitMQ, back-pressure
- [Dead Letter Queues](../05-messaging/dead-letter-queues.md) — retry classification and re-drive
- [Full-Stack Engineer Interview Prep](./full-stack-engineer-interview-prep.md) — frontend, backend, DSA, and behavioural drills
- [Idempotency Keys](../09-design-patterns/idempotency-keys.md) — the dedup pattern behind §4.6 and §5.3
- [Exponential Backoff & Jitter](../09-design-patterns/exponential-backoff.md) — retry spacing
- [Circuit Breakers](../09-design-patterns/circuit-breakers.md) — per-route failure isolation
- [Module Overview](./README.md) — the 4-step system-design framework
- [Back-of-the-Envelope Estimation](./back-of-envelope-estimation.md) — for the §11.2 numbers
- [Monitoring & Observability](./monitoring-observability.md) — the metrics behind §5.4
