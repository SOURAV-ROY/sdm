---
title: SMPP v3.4 Protocol Reference
related:
  - messaging/README
  - messaging/dead-letter-queues
  - interview-prep/telecom-messaging-interview-prep
  - design-patterns/idempotency-keys
  - design-patterns/exponential-backoff
  - design-patterns/circuit-breakers
---

# SMPP v3.4 — The Protocol Behind Every SMS Gateway

<DifficultyBadge level="advanced" />

> **Why this page exists.** SMPP (Short Message Peer-to-Peer) is the wire protocol that every A2P SMS gateway speaks to a carrier or aggregator. It is a 1999 binary protocol with a 16-octet header, a fixed set of PDUs, and a handful of conventions that are **not** in the spec but decide whether your gateway does 50 TPS or 5,000. This page is spec-grounded: every hex value, field length, and bit mask is taken from the **SMPP v3.4 specification, Issue 1.2 (12-Oct-1999)**.
>
> **Interview relevance: very high** for any role that says "SMS gateway", "SMPP bind", or "delivery receipts". The [telecom messaging interview guide](../12-interview-prep/telecom-messaging-interview-prep.md) drills the Q&A; this page is the reference you read first.

---

## 1. The Two Roles — ESME and SMSC

```mermaid
flowchart LR
    subgraph ESME["ESME (External Short Message Entity) — you"]
        GW["Your SMS Gateway<br/>application server"]
    end
    subgraph SMSC["SMSC (Short Message Service Centre) — carrier"]
        MC["Message Centre<br/>stores, forwards, delivers"]
    end
    GW -->|"submit_sm (MO to network)"| MC
    MC -->|"deliver_sm (DLR / inbound MO)"| GW
    GW -->|"deliver_sm_resp (ack)"| MC

    style ESME fill:#E3F2FD,stroke:#1976D2
    style SMSC fill:#FFF3E0,stroke:#F57C00
```

| Term        | Meaning                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **ESME**    | External Short Message Entity — the client. **Your gateway is an ESME.**                                                     |
| **SMSC**    | Short Message Service Centre — the server, owned by a carrier/MNO or an aggregator. Also called the **MC** (Message Centre). |
| **MO / MT** | Mobile Originated (handset → network) vs Mobile Terminated (network → handset). From the ESME's view, `submit_sm` is MT.     |
| **A2P**     | Application-to-Person — the traffic you send (OTP, alerts, marketing). Contrasted with P2P (person-to-person).               |
| **DLR**     | Delivery Receipt — the SMSC's report on what happened to a message after it accepted it.                                     |
| **Bind**    | The authenticated session between ESME and SMSC. Without a successful bind, no other PDU is legal.                           |

::: warning The single most important concept
**`submit_sm_resp` with `command_status = 0x00` does NOT mean the message was delivered.** It means the SMSC _accepted the PDU for onward delivery_. Delivery is reported later and separately, by a DLR (`deliver_sm` with `esm_class & 0x04`). If you say "the submit succeeded so the SMS was sent" in an interview, you have told the interviewer you have never operated a gateway.
:::

---

## 2. The PDU Header — 16 Octets, Always

Every SMPP PDU starts with the same 16-octet, **big-endian** header.

| Field             | Size     | Notes                                                                                                                         |
| ----------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `command_length`  | 4 octets | Total PDU length **including** these 4 octets. A value of `N` means `N - 4` octets follow.                                    |
| `command_id`      | 4 octets | Identifies the PDU. **Top bit (`0x80000000`) set = this is a response.**                                                      |
| `command_status`  | 4 octets | NULL in requests; the error code in responses. `0x00000000` = `ESME_ROK`.                                                     |
| `sequence_number` | 4 octets | Range `0x00000001`–`0x7FFFFFFF`. Must be echoed in the response. Correlates a request with its response **within a session**. |

```txt
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                        command_length                         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                         command_id                            |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                        command_status                         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                       sequence_number                         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                          PDU body ...                         |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

**Two header facts that trip people up:**

1. **Decoding is length-prefix driven.** Read 4 octets → get `command_length` → read the rest. You never need a PDU type table to frame a stream. The spec's own `bind_transmitter` example is `00 00 00 2F` = 47 octets total.
2. **`sequence_number` is not a message ID.** It correlates request↔response inside one session and **resets on rebind**. Never use it as a durable key. The half-range (`0x7FFFFFFF`, not `0xFFFFFFFF`) is deliberate — the top bit is reserved for the response flag.

### 2.1 Command ID table (spec §5.1.2.1, Table 5-1)

| Command              | Request ID   | Response ID  | Notes                                              |
| -------------------- | ------------ | ------------ | -------------------------------------------------- |
| `generic_nack`       | —            | `0x80000000` | Header-only. Response to a header-level error.     |
| `bind_receiver`      | `0x00000001` | `0x80000001` | ESME can receive `deliver_sm`.                     |
| `bind_transmitter`   | `0x00000002` | `0x80000002` | ESME can send `submit_sm`.                         |
| `query_sm`           | `0x00000003` | `0x80000003` | Ask the SMSC for a message's state.                |
| `submit_sm`          | `0x00000004` | `0x80000004` | **Submit one message.**                            |
| `deliver_sm`         | `0x00000005` | `0x80000005` | **DLR or inbound MO**, SMSC → ESME.                |
| `unbind`             | `0x00000006` | `0x80000006` | Graceful session teardown.                         |
| `replace_sm`         | `0x00000007` | `0x80000007` | Replace a pending message.                         |
| `cancel_sm`          | `0x00000008` | `0x80000008` | Cancel a pending message.                          |
| `bind_transceiver`   | `0x00000009` | `0x80000009` | Full duplex on one connection.                     |
| `outbind`            | `0x0000000B` | **none**     | **SMSC-initiated** session setup. No response PDU. |
| `enquire_link`       | `0x00000015` | `0x80000015` | Header-only heartbeat.                             |
| `submit_multi`       | `0x00000021` | `0x80000021` | One message to many destinations.                  |
| `alert_notification` | `0x00000102` | **none**     | SMSC → ESME. No response PDU.                      |
| `data_sm`            | `0x00000103` | `0x80000103` | **Bidirectional.** The only two-way message PDU.   |

::: tip Two naming/spec traps

- The spec's PDU summary table (Table 2-1) calls it `submit_sm_multi`; the command ID table (Table 5-1) calls it `submit_multi`. **Same PDU**, ID `0x00000021` (33) — note it is _not_ in the `0x01`–`0x09` block.
- `outbind` and `alert_notification` have **no response PDU**. `0x8000000B` and `0x80000102` are _reserved_. Do not block waiting for one.
  :::

### 2.2 Which PDU is legal in which session state (spec Table 2-1)

Session states: **OPEN** (TCP connected, bind pending) → **BOUND_TX / BOUND_RX / BOUND_TRX** → **CLOSED**.

| PDU                                   | Valid state         | ESME may issue | SMSC may issue |
| ------------------------------------- | ------------------- | -------------- | -------------- |
| `bind_*` / `bind_*_resp`              | OPEN                | bind: Yes      | resp: Yes      |
| `outbind`                             | OPEN                | **No**         | **Yes**        |
| `unbind` / `unbind_resp`              | any BOUND           | Yes            | Yes            |
| `submit_sm` / `_resp`                 | BOUND_TX, BOUND_TRX | req: Yes       | resp: Yes      |
| `deliver_sm` / `_resp`                | BOUND_RX, BOUND_TRX | resp: Yes      | req: Yes       |
| `data_sm` / `data_sm_resp`            | all three BOUND     | **Yes**        | **Yes**        |
| `query_sm`, `cancel_sm`, `replace_sm` | BOUND_TX, BOUND_TRX | req: Yes       | resp: Yes      |
| `enquire_link` / `_resp`              | all three BOUND     | **Yes**        | **Yes**        |
| `alert_notification`                  | BOUND_RX, BOUND_TRX | No             | Yes            |
| `generic_nack`                        | all three BOUND     | Yes            | Yes            |

`data_sm` is the only **bidirectional** message PDU — both sides may originate it and both must be able to respond.

---

## 3. Bind Management

### 3.1 The three bind types

| Bind               | ID     | Resulting state | What you can do afterwards                                                                            |
| ------------------ | ------ | --------------- | ----------------------------------------------------------------------------------------------------- |
| `bind_transmitter` | `0x02` | `BOUND_TX`      | Send `submit_sm` / `data_sm`; `query_sm`, `cancel_sm`, `replace_sm`. **Cannot receive `deliver_sm`.** |
| `bind_receiver`    | `0x01` | `BOUND_RX`      | Receive `deliver_sm` (inbound MO **and** DLRs). **Cannot submit.**                                    |
| `bind_transceiver` | `0x09` | `BOUND_TRX`     | Everything both of the above can do, on **one** TCP connection.                                       |

::: warning Direction of responsibility — a classic interview trap
In **all three** cases the **ESME initiates the bind**: the ESME opens the TCP connection and sends the bind PDU, and the SMSC replies. The TX/RX/TRX distinction governs _what flows after the bind_, not who initiates it. The **only** SMSC-initiated session setup is `outbind` (§3.4) — and even then the ESME must still send a `bind_receiver` to complete it.
:::

### 3.2 `bind_transmitter` body (spec Table 4-1)

`bind_receiver` and `bind_transceiver` have **identical field lists**.

| Field               | Size        | Type           | Notes                                                                                                   |
| ------------------- | ----------- | -------------- | ------------------------------------------------------------------------------------------------------- |
| `system_id`         | Var, max 16 | C-Octet String | Identifies the ESME to the SMSC. Spec examples: `"InternetGW"`, `"VMS"`.                                |
| `password`          | Var, max 9  | C-Octet String | Authenticates the ESME. May be NULL "if allowed by SMSC administration".                                |
| `system_type`       | Var, max 13 | C-Octet String | Categorises the ESME. Spec examples: `"VMS"` (voice mail), `"OTA"` (over-the-air activation). Optional. |
| `interface_version` | **1**       | Integer        | `0x00`–`0x33` = v3.3 or earlier; **`0x34` = v3.4**; all others reserved. (v5.0 adds `0x50`.)            |
| `addr_ton`          | 1           | Integer        | TON of the ESME address. NULL if unknown.                                                               |
| `addr_npi`          | 1           | Integer        | NPI of the ESME address. NULL if unknown.                                                               |
| `address_range`     | Var, max 41 | C-Octet String | The ESME address, or in `bind_receiver`/`bind_transceiver` a **regex** of served SME addresses (§3.5).  |

::: warning `interface_version` is one octet, and it is mandatory
It is a single octet — **not** a 4-byte field. The v3.4 **Issue 1.2 errata** explicitly added `interface_version` to `bind_transceiver` as mandatory, after it was omitted from Issue 1.1. A v3.4 implementation that omits it will fail to bind against a strict SMSC.
:::

### 3.3 `bind_*_resp` — and why a failed bind has an empty body

The response body is a single field: `system_id` (Var, max 16) — the **SMSC's** identifier. Optional TLV: `sc_interface_version` (`0x0210`), the SMPP version the SMSC supports.

> Spec, Table 4-2: _"The body portion of the SMPP bind_transmitter_resp PDU is not returned if the command_status field contains a non-zero value."_

So a **failed bind response is a bare 16-octet header** with no body. Code that unconditionally parses `system_id` out of a bind response will crash on bind failure — a real production bug class.

```mermaid
sequenceDiagram
    participant E as ESME (your gateway)
    participant S as SMSC (carrier)

    E->>S: TCP connect :2775
    Note over E,S: state = OPEN
    E->>S: bind_transceiver {system_id, password, interface_version=0x34}
    alt Bind accepted
        S-->>E: bind_transceiver_resp {command_status=0x00, system_id="SMSC01"}
        Note over E,S: state = BOUND_TRX
        E->>S: enquire_link (every ~30s)
        S-->>E: enquire_link_resp
        E->>S: submit_sm {..., registered_delivery=0x01}
        S-->>E: submit_sm_resp {command_status=0x00, message_id="3f7a..."}
        Note over E: Persist internal_id → message_id mapping
        S->>E: deliver_sm {esm_class=0x04, receipted_message_id="3f7a...", message_state=2}
        E->>S: deliver_sm_resp {command_status=0x00}
    else Bind rejected
        S-->>E: bind_transceiver_resp {command_status=0x0D, NO BODY}
        Note over E: Do not retry immediately — back off
    end
```

### 3.4 `outbind` — the only SMSC-initiated PDU

```txt
SMSC opens TCP → ESME
SMSC → outbind { system_id (max 16), password (max 9) }
ESME → bind_receiver
SMSC → bind_receiver_resp
SMSC → deliver_sm ...
```

- Body is just `system_id` + `password`.
- The password here **authenticates the SMSC to the ESME** — the reverse of a normal bind. Your gateway must be able to _verify_ it.
- Purpose: "allow the SMSC to signal an ESME to originate a `bind_receiver` request", e.g. when the SMSC holds outstanding messages for you.
- If you reject the outbind (bad credentials), **just disconnect** — there is no `outbind_resp`.

### 3.5 `address_range` is a UNIX regular expression

Spec §5.2.7: in `bind_receiver` / `bind_transceiver` this declares **the set of SME addresses serviced by the ESME**, using "UNIX Regular Expression notation" (Appendix A):

| Expression  | Meaning                       |
| ----------- | ----------------------------- |
| `^1234`     | MSISDNs beginning with `1234` |
| `5678$`     | MSISDNs ending with `5678`    |
| `^123456$`  | Exactly `123456`              |
| `[13579]$`  | Ending in an odd digit        |
| `[^13579]$` | Not ending in an odd digit    |

For IP addresses only a **single** IP is allowed (no ranges), and **IPv6 is not supported** in v3.4.

### 3.6 TON / NPI — how addresses are typed

**TON (Table 5-3):** `0` Unknown · `1` International · `2` National · `3` Network Specific · `4` Subscriber Number · `5` **Alphanumeric** · `6` Abbreviated

**NPI (Table 5-4):** `0` Unknown · `1` **ISDN (E.163/E.164)** · `3` Data (X.121) · `4` Telex (F.69) · `6` Land Mobile (E.212) · `8` National · `9` Private · `10` ERMES · `14` Internet (IP) · `18` WAP Client Id

::: warning NPI has no value `2`
The v3.4 table has **no NPI = 2**. Some libraries (cloudhopper) add `NPI_ISDN = 0x02` — that is a library-specific extension, not spec. Getting TON/NPI wrong is one of the most common causes of `ESME_RINVSRCADR` / `ESME_RINVDSTADR` rejections.
:::

### 3.7 `enquire_link` — the heartbeat

`enquire_link` (`0x00000015`) / `enquire_link_resp` (`0x80000015`) are **header-only** — exactly 16 octets, no body, no TLVs. Valid in all three bound states, and **either side** may originate it.

::: warning There is no `enquire_link_interval` TLV
It does not exist in v3.4 or v5.0. The heartbeat interval is **purely local configuration**. The spec defines four _recommended_ timers (§2.9 / §7.2) but deliberately assigns **no values**: "Definition of the various timer values is outside the scope of this SMPP Protocol Specification."

| Timer                | Action on expiry             | Description                                                    |
| -------------------- | ---------------------------- | -------------------------------------------------------------- |
| `session_init_timer` | Terminate network connection | Max time between TCP connect and sending bind.                 |
| `enquire_link_timer` | Initiate `enquire_link`      | Max gap between operations after which an entity should probe. |
| `inactivity_timer`   | Drop session                 | Max period with no SMPP messages exchanged.                    |
| `response_timer`     | Assume request not processed | Max time between a request and its response.                   |

Real-world defaults: **Kannel `enquire-link-interval` = 30 s**; `fiorix/go-smpp` `EnquireLink` = 10 s.
:::

---

## 4. `submit_sm` — Submitting a Message

### 4.1 Field structure (spec Table 4-10)

After the 16-octet header:

| #   | Field                     | Size        | Type           | Notes                                                                                                                                                                             |
| --- | ------------------------- | ----------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `service_type`            | Var, max 6  | C-Octet String | NULL = SMSC default. Defined: `""` default, `"CMT"` Cellular Messaging, `"CPT"` Cellular Paging, `"VMN"` Voice Mail Notification, `"VMA"` Voice Mail Alerting, `"WAP"`, `"USSD"`. |
| 2   | `source_addr_ton`         | 1           | Integer        | NULL if unknown                                                                                                                                                                   |
| 3   | `source_addr_npi`         | 1           | Integer        | NULL if unknown                                                                                                                                                                   |
| 4   | `source_addr`             | Var, max 21 | C-Octet String | May be NULL to let the SMSC default it                                                                                                                                            |
| 5   | `dest_addr_ton`           | 1           | Integer        |                                                                                                                                                                                   |
| 6   | `dest_addr_npi`           | 1           | Integer        |                                                                                                                                                                                   |
| 7   | `destination_addr`        | Var, max 21 | C-Octet String | Directory number of the recipient MS                                                                                                                                              |
| 8   | `esm_class`               | 1           | Integer        | See §4.2                                                                                                                                                                          |
| 9   | `protocol_id`             | 1           | Integer        | GSM: per GSM 03.40. TDMA/CDMA MT: ignored.                                                                                                                                        |
| 10  | `priority_flag`           | 1           | Integer        | `0`–`3` (0 lowest); >3 reserved. See §4.4.                                                                                                                                        |
| 11  | `schedule_delivery_time`  | 1 or 17     | C-Octet String | NULL = immediate. See §4.6.                                                                                                                                                       |
| 12  | `validity_period`         | 1 or 17     | C-Octet String | NULL = SMSC default                                                                                                                                                               |
| 13  | `registered_delivery`     | 1           | Integer        | See §4.3 — **the DLR request field**                                                                                                                                              |
| 14  | `replace_if_present_flag` | 1           | Integer        | `0` don't replace (default) · `1` replace · `2`–`255` reserved                                                                                                                    |
| 15  | `data_coding`             | 1           | Integer        | See §6                                                                                                                                                                            |
| 16  | `sm_default_msg_id`       | 1           | Integer        | `0` reserved · `1`–`254` allowed · `255` reserved                                                                                                                                 |
| 17  | `sm_length`               | 1           | Integer        | `0` = no user data · `1`–`254` allowed · **`255` not allowed**                                                                                                                    |
| 18  | `short_message`           | Var, 0–254  | Octet String   | Then optional TLVs                                                                                                                                                                |

Minimum PDU with all-NULL C-Octet fields: 16 header + 8 single-octet fields + 3 NUL terminators = **27 octets**. Typical populated PDUs are 100–200 octets.

::: warning `short_message` and `message_payload` are mutually exclusive
Spec: _"The short message data should be inserted in either the `short_message` or `message_payload` fields. Both fields must not be used simultaneously."_ And: _"Applications which need to send messages longer than 254 octets should use the `message_payload` parameter. In this case the `sm_length` field should be set to zero."_

::: warning `sm_length` counts **octets**, not characters or septets
A 160-character GSM-7 message is `sm_length = 140`. A 10-character message is `⌈10 × 7 / 8⌉ = 9` → `sm_length = 9`. Max is 254; 255 is explicitly "not allowed".
:::

### 4.2 `esm_class` — and why the same bits mean different things each way

**ESME → SMSC** (`submit_sm`, `submit_multi`, `data_sm`):

| Bits | Meaning                                                                                                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1–0  | Messaging Mode: `00` Default SMSC Mode · `01` Datagram · `10` Forward/Transaction · `11` Store and Forward                             |
| 5–2  | Message Type: `0000` Default/normal · `0100` (**0x04**) ESME Delivery Acknowledgement · `1000` (0x08) ESME Manual/User Acknowledgement |
| 7–6  | GSM features: `00` none · `01` (**0x40**) **UDHI Indicator (MT only)** · `10` Set Reply Path · `11` UDHI + Reply Path                  |

**SMSC → ESME** (`deliver_sm`, `data_sm`) — **the same bits are re-encoded**:

| bits 5–2 | Meaning                                   |
| -------- | ----------------------------------------- |
| `0000`   | Default/normal message                    |
| `0001`   | **0x04 — SMSC Delivery Receipt**          |
| `0010`   | 0x08 — SME Delivery Acknowledgement       |
| `0100`   | 0x10 — SME Manual/User Acknowledgement    |
| `0110`   | 0x18 — Conversation Abort (Korean CDMA)   |
| `1000`   | 0x20 — Intermediate Delivery Notification |

Bits 1–0 are "not applicable — ignore" on the receive side. Default `esm_class` = `0x00`.

::: tip The single most-tested fact on this page
**A DLR arrives as a `deliver_sm` with `esm_class & 0x04` (bit 2) set.** Not `0x08`, not `0x10`. Cloudhopper corroborates the masks: `ESM_CLASS_MT_MASK = 0x1C`, `ESM_CLASS_MT_SMSC_DELIVERY_RECEIPT = 0x04`, `ESM_CLASS_UDHI_MASK = 0x40`, `ESM_CLASS_REPLY_PATH_MASK = 0x80`.
:::

::: warning UDH and SAR TLVs are mutually exclusive on GSM
Spec: _"For GSM networks, the concatenation related optional parameters (`sar_msg_ref_num`, `sar_total_segments`, `sar_segment_seqnum`) or port addressing related optional parameters (`source_port`, `destination_port`) cannot be used in conjunction with encoded User Data Header in the `short_message` field."_ Choosing both silently breaks segmentation on some SMSCs.
:::

### 4.3 `registered_delivery` — requesting a DLR

Three **independent bit-fields**, not independent flags (spec §5.2.17):

| Bits                                  | Value           | Meaning                                                                       |
| ------------------------------------- | --------------- | ----------------------------------------------------------------------------- |
| **1–0** — SMSC Delivery Receipt       | `00`            | No SMSC Delivery Receipt requested (**default**)                              |
|                                       | `01` (**0x01**) | SMSC Delivery Receipt requested where final outcome is **success or failure** |
|                                       | `10` (**0x02**) | SMSC Delivery Receipt requested where final outcome is **failure only**       |
|                                       | `11` (0x03)     | **reserved** in v3.4 _(v5.0 defines it: "success only")_                      |
| **3–2** — SME originated Ack          | `00`            | No recipient SME acknowledgement requested (**default**)                      |
|                                       | `01` (**0x04**) | **SME Delivery Acknowledgement** requested                                    |
|                                       | `10` (**0x08**) | SME Manual/User Acknowledgement requested                                     |
|                                       | `11` (**0x0C**) | **Both** Delivery and Manual/User Acknowledgement requested                   |
| **bit 4** — Intermediate Notification | `0`             | No intermediate notification (**default**)                                    |
|                                       | `1` (**0x10**)  | Intermediate notification requested                                           |

Default `registered_delivery` = `0x00`.

::: warning The canonical "give me a DLR" value is `0x01`, and `0x02` means "DLR on **failure only**"
It does **not** mean "SME receipt" — that is `0x04`. "Both SME acks" is `0x0C`, not `0x04`. These are bit-fields, and conflating them is the most common `registered_delivery` bug.
:::

::: details Known spec erratum: "bit 5" is really bit 4
The v3.4 prose labels the intermediate-notification field **"bit 5"**, but the spec's own bit matrix uses **bit 4** (mask `0x10`). Cloudhopper documents this in source: _"SMPP 3.4 specs originally wrote (bit 5) but their matrix actually used bit 4 — the confirmed value is bit 4, not 5."_ **Use `0x10`.**
:::

Also note the spec's footnote: _"A delivery receipt is returned only when the message has reached a non-delivered final state such as cancelled or undeliverable, etc."_ — and intermediate-notification support is "specific to the SMSC implementation and beyond the scope of this SMPP Protocol Specification." **A DLR is a request, never a guarantee.**

### 4.4 `priority_flag` (Table 5-5)

| Level       | GSM          | ANSI-136    | IS-95       |
| ----------- | ------------ | ----------- | ----------- |
| 0 (lowest)  | non-priority | Bulk        | Normal      |
| 1           | priority     | Normal      | Interactive |
| 2           | priority     | Urgent      | Urgent      |
| 3 (highest) | priority     | Very Urgent | Emergency   |

GSM footnote: for MT messages, priority > Level 0 causes a delivery attempt even when MWD (Message Waiting Data) is set in the HLR. Values >3 are reserved.

### 4.5 Optional parameters (TLVs)

TLV format (Table 3-4): **Tag (2 octets) + Length (2 octets) + Value (variable)**. Length covers the **Value only**, not Tag+Length. TLVs appear at the end of the PDU, in any order.

Tag blocks (§5.3.1): `0x0000` reserved · `0x0001`–`0x00FF` SMPP-defined · `0x0100`–`0x01FF` reserved · `0x0200`–`0x05FF` SMPP-defined · `0x0600`–`0x10FF` SMPP extension · `0x1100`–`0x11FF` reserved · `0x1200`–`0x13FF` SMPP-defined · `0x1400`–`0x3FFF` **SMSC vendor** · `0x4000`–`0xFFFF` reserved.

**The TLVs you will actually use:**

| Tag                 | Name                                        | Size         | Why it matters                                                                                                                                                                |
| ------------------- | ------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `0x001E`            | `receipted_message_id`                      | 1–65 C-Octet | **The SMSC message ID of the receipted message.** "Should be present for SMSC Delivery Receipts and Intermediate Notifications." This is what ties a DLR back to your submit. |
| `0x0204`            | `user_message_reference`                    | 2            | Your own reference, carried end-to-end. Support is patchy and 2 octets is a small space.                                                                                      |
| `0x020C`            | `sar_msg_ref_num`                           | 2            | Concatenation reference, constant across all segments of one message.                                                                                                         |
| `0x020E`            | `sar_total_segments`                        | 1 (1–255)    | Total segment count, constant across segments.                                                                                                                                |
| `0x020F`            | `sar_segment_seqnum`                        | 1 (starts 1) | Segment index, 1-based, increments by 1.                                                                                                                                      |
| `0x0210`            | `sc_interface_version`                      | 1            | Returned in bind responses — the SMPP version the SMSC supports.                                                                                                              |
| `0x0423`            | `network_error_code`                        | **3**        | Octet 1 = network type (`1` ANSI-136, `2` IS-95, `3` GSM); octets 2–3 = technology-specific code.                                                                             |
| `0x0424`            | `message_payload`                           | variable     | User data for >254 octets. Deliver_sm table notes "up to 64K octets can be transmitted".                                                                                      |
| `0x0425`            | `delivery_failure_reason`                   | 1            | `data_sm_resp` only, transaction mode. `0` Destination unavailable · `1` Destination Address Invalid · `2` Permanent network error · `3` Temporary network error.             |
| `0x0426`            | `more_messages_to_send`                     | 1            | `0` = no more to follow · **`1` = more to follow (this is the default)** · `2`–`255` reserved.                                                                                |
| `0x0427`            | `message_state`                             | 1            | Final message state on a DLR. See §5.3.                                                                                                                                       |
| `0x0422`            | `ms_availability_status`                    | 1            | In `alert_notification`. `0` Available (default) · `1` Denied · `2` Unavailable.                                                                                              |
| `0x0005` / `0x000D` | `dest_addr_subunit` / `source_addr_subunit` | 1            | `0x00` Unknown (default) · `0x01` MS Display · `0x02` Mobile Equipment · `0x03` Smart Card 1 (SIM) · `0x04` External Unit 1.                                                  |

::: warning `more_messages_to_send` defaults to `1`, not `0`
`1` = "more messages to follow" is the **default**; `0` = "no more". The convention is inverted from what most people assume. It is a _hint_ for SMSC network-resource optimization — not flow control.
:::

::: tip Forward compatibility: ignore unknown TLVs, do not error
Spec §3.3: an unrecognized PDU/command **must** get a `generic_nack` with `ESME_RINVCMDID`; but a **recognized Tag that isn't expected for this operation shall be ignored**, and an **unrecognized Tag shall also be ignored**. This "ignore, don't error" rule is what makes SMPP forward-compatible — and a strict TLV validator that returns `ESME_ROPTPARNOTALLWD` is spec-violating.
:::

### 4.6 Time fields — 16 characters, not 17

Spec §7.1.1 defines the format as `"YYMMDDhhmmsstnnp"` — **16 characters**. The v3.4 field tables say `schedule_delivery_time` / `validity_period` are "**1 or 17**" octets: `1` = NULL, `17` = 16 chars + NUL terminator. **Responses use only 13 octets** (`YYMMDDhhmmss`) when the SMSC gives its local time.

- **Absolute time** uses `+`/`-` as the orientation flag (difference from SMSC time).
- **Relative time** uses **`R`** as the orientation flag. Spec example: `020610233429000R` = 2 years, 6 months, 10 days, 23 hours, 34 minutes, 29 seconds from now. `t` and `nn` are ignored and should be `0` and `00`.
- **Y2K rollover: the century pivot is `xx38`.** Appendix C: dates ending in `38`–`99` are 1938–1999; `00`–`37` are 2000–2037. The spec says implementations "should" make this configurable.

---

## 5. Delivery Receipts (DLRs)

### 5.1 The two-stage model

```mermaid
flowchart TD
    A["Your gateway<br/>internal_id = msg_7f3a"] -->|"submit_sm"| B["SMSC"]
    B -->|"submit_sm_resp<br/>command_status = 0x00<br/>message_id = 3f7a9c"| C["Stage 1: ACCEPTED<br/>'Did the SMSC take it?'"]
    C --> D{"Registered delivery<br/>requested?"}
    D -->|"registered_delivery = 0x01"| E["SMSC attempts delivery"]
    D -->|"0x00"| F["No DLR will ever arrive<br/>You know nothing more"]
    E -->|"deliver_sm<br/>esm_class & 0x04<br/>receipted_message_id = 3f7a9c<br/>message_state = 2"| G["Stage 2: OUTCOME<br/>'What happened to it?'"]
    G --> H["Correlate via<br/>internal_id → message_id → receipted_message_id"]

    style A fill:#E3F2FD
    style C fill:#FFF9C4
    style F fill:#FFCDD2
    style G fill:#C8E6C9
```

### 5.2 Two transport mechanisms

**(a) Structured TLVs** — the v3.4-native way. `deliver_sm` with `esm_class & 0x04`, carrying:

- `receipted_message_id` (`0x001E`) — the original submit's `message_id`
- `message_state` (`0x0427`) — the final state
- optionally `network_error_code` (`0x0423`)

**(b) Text in `short_message`** — legacy, Appendix B. The spec says the format "is **SMSC vendor specific**" but gives a typical shape:

```txt
id:IIIIIIIIII sub:SSS dlvrd:DDD submit date:YYMMDDhhmm done date:YYMMDDhhmm stat:DDDDDDD err:E Text: . . . . . . . . .
```

| Field         | Size (octets)                             | Type                     | Description                                                                                                      |
| ------------- | ----------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `id`          | **10** (v3.4 table) / variable (smpp.org) | C-Octet String (Decimal) | Message ID allocated by the SMSC at submit time.                                                                 |
| `sub`         | 3                                         | C-Octet String           | Number of short messages originally submitted (distribution lists only). Zero-padded.                            |
| `dlvrd`       | 3                                         | C-Octet String, fixed    | Number delivered (distribution lists only). Zero-padded.                                                         |
| `submit date` | 10                                        | C-Octet String, fixed    | `YYMMDDhhmm`. For a replaced message, the date the **original** was replaced.                                    |
| `done date`   | 10                                        | C-Octet String, fixed    | `YYMMDDhhmm` — when the message reached its final state.                                                         |
| `stat`        | **7**                                     | C-Octet String, fixed    | Final status (Table B-2).                                                                                        |
| `err`         | **3**                                     | C-Octet String, fixed    | Network- or SMSC-specific error code. **"These errors are Network or SMSC specific and are not included here."** |
| `text`        | 20                                        | Octet String             | First 20 characters of the short message.                                                                        |

::: warning Do not hard-code `id` as 10 octets
The v3.4 Appendix B table says `id` is 10 octets fixed; smpp.org says "Variable". Real SMSCs emit variable-length IDs (hex strings like `123A456B`). Parse it as a variable-length token delimited by whitespace.
:::

### 5.3 `message_state` — the numeric space (spec §5.2.28, Table 5-6)

| State           | Value | Notes                                                           |
| --------------- | ----- | --------------------------------------------------------------- |
| `ENROUTE`       | **1** |                                                                 |
| `DELIVERED`     | **2** |                                                                 |
| `EXPIRED`       | **3** |                                                                 |
| `DELETED`       | **4** |                                                                 |
| `UNDELIVERABLE` | **5** |                                                                 |
| `ACCEPTED`      | **6** | "manually read on behalf of the subscriber by customer service" |
| `UNKNOWN`       | **7** |                                                                 |
| `REJECTED`      | **8** |                                                                 |

**v5.0 extends this** (Table 4-50) with intermediate/final typing: `SCHEDULED` = **0** (intermediate, added in v5.0 — v3.4 message centres return `ENROUTE` for scheduled messages) and `SKIPPED` = **9** (final, vendor-added).

::: danger The `stat` / `message_state` values are frequently mis-cited
You will see tables claiming an "ESME_ACK" status enum of `0 = DELIVERED, 1 = EXPIRED, 2 = DELETED, 3 = UNDELIVERABLE, 4 = ACCEPTED, 5 = UNKNOWN, 6 = REJECTED, 7 = UNREACHABLE, 8 = EXPIRED, 9 = ENROUTE, 10 = CONGESTION, 11 = THROTTLED, 12 = SCHEDULED, 13 = NO_ACK … through the 30s`.

**That enum does not exist in any SMPP specification.** Zero occurrences of "ESME_ACK" in v3.4 or v5.0. The real numeric space is `message_state` **1–8** (§5.3 above), and the real text space is the 7-character `stat` set (§5.4). That vendor-style table is a conflation of several different enums. If an interviewer quotes it at you, say so — that is a strong signal.
:::

### 5.4 `stat` text values (Appendix B, Table B-2) — 7 characters, fixed

| Message State | `stat` text | Description              |
| ------------- | ----------- | ------------------------ |
| DELIVERED     | `DELIVRD`   | Delivered to destination |
| EXPIRED       | `EXPIRED`   | Validity period expired  |
| DELETED       | `DELETED`   | Message deleted          |
| UNDELIVERABLE | `UNDELIV`   | Undeliverable            |
| ACCEPTED      | `ACCEPTD`   | In accepted state        |
| UNKNOWN       | `UNKNOWN`   | In invalid state         |
| REJECTED      | `REJECTD`   | In a rejected state      |

Appendix B lists **only these 7**. It does not define `ENROUTE`, `SCHEDULED`, or any numeric range.

### 5.5 `err` codes — the spec explicitly declines to define them

> Appendix B, Table B-1: `err` "may hold a Network specific error code or an SMSC error code… **These errors are Network or SMSC specific and are not included here.**"

So there is no spec-defined `1 = unavailable, 2 = congestion, 3 = destination address invalid`. Two **different** spec values look similar and are worth knowing separately:

- **`delivery_failure_reason` TLV (`0x0425`)** — `data_sm_resp` only, transaction mode: `0` Destination unavailable · `1` Destination Address Invalid (suspended, no SMS capability) · `2` Permanent network error · `3` Temporary network error.
- **`ms_availability_status` TLV (`0x0422`)** — `alert_notification`: `0` Available · `1` Denied (suspended / no SMS capability) · `2` Unavailable.

**Industry convention (not spec).** The GSM MAP-derived codes below are what you will actually see in the `err` field in production. Treat them as a _convention_, never as a protocol constant:

| Code | Meaning                                                   |
| ---- | --------------------------------------------------------- |
| 1, 2 | MT number unknown in MT network's HLR                     |
| 5    | MT number unknown in MT network's MSC                     |
| 9    | MT number classed as illegal subscriber in MSC            |
| 11   | MT HLR returns "Teleservice not provisioned" on SRI       |
| 12   | MT handset listed as illegal device on MSC                |
| 13   | Customer barred per MT HLR from receiving SMS             |
| 15   | MT customer in a CUG not allowed to receive SMS           |
| 21   | SMS not supported in MT network                           |
| 22   | SMS not supported in MT MSC                               |
| 31   | MT handset busy (signalling control channel in use)       |
| 32   | GPRS — as above                                           |
| 34   | System failure in MT network                              |
| 35   | Data missing in MT HLR or MSC                             |
| 36   | Unexpected data value in response to FSM or SRI           |
| 40   | Memory capacity exceeded on MT handset                    |
| 41   | MT handset protocol error                                 |
| 42   | MT handset not equipped to support SMS                    |
| 43   | Short message type "0" not supported by MT handset        |
| 44   | MT network unable to replace SMS on handset               |
| 45   | Unspecified protocol error on MT handset                  |
| 46   | Message class not supported on MT handset                 |
| 47   | Unspecified DCS error on MT handset                       |
| 48   | Transfer layer PDU not supported by MT handset            |
| 49   | SIM card full on MT handset                               |
| 50   | MT handset's SIM unable to store message                  |
| 51   | Error in MT handset                                       |
| 52   | Memory capacity exceeded on MT handset                    |
| 53   | SIM application toolkit busy on MS handset                |
| 54   | SIM data download error on MT handset                     |
| 55   | Unspecified MS handset error                              |
| 60   | Absent subscriber, no reason known                        |
| 61   | Absent subscriber — phone switched off                    |
| 62   | Absent subscriber — out of coverage / flat battery        |
| 63   | Absent subscriber — roaming restriction / restricted area |
| 64   | Absent subscriber — deregistered in HLR                   |
| 65   | Absent subscriber — purged in VLR (off 24+ hours)         |
| 66   | Absent subscriber (GPRS) — cannot be paged by SGSN        |
| 67   | Absent subscriber — GPRS detached                         |
| 68   | Absent subscriber — deregistration in HLR (GPRS)          |
| 69   | Absent subscriber — GPRS MS purged in VLR                 |
| 70   | Absent subscriber — unidentified subscriber on MSC        |
| 71   | Absent subscriber — unidentified subscriber on SGSN       |

The practical grouping for a gateway: **1–13 and 21–22 are permanent destination problems** (stop retrying); **31–36 and 40–55 are handset/network conditions that may resolve** (retry with backoff, up to the validity period); **60–71 are absent-subscriber** (retry later — the message is still valid if the handset comes back within `validity_period`).

### 5.6 `deliver_sm` — same shape as `submit_sm`, different semantics

> Spec: _"The deliver_sm PDU has the same format as the submit_sm PDU. For this reason, some fields are unused."_

Same 18 fields, same order. The differences:

| Field                     | `deliver_sm` behaviour                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `source_addr`             | The SME that originated the message. **For a DLR: the original message's destination.** |
| `destination_addr`        | The destination SME. **For a DLR: the original message's source.**                      |
| `schedule_delivery_time`  | **Unused — must be NULL**                                                               |
| `validity_period`         | **Unused — must be NULL**                                                               |
| `registered_delivery`     | Whether an **ESME acknowledgement** is required — semantics differ from `submit_sm`     |
| `replace_if_present_flag` | **Not used — must be NULL**                                                             |
| `sm_default_msg_id`       | **Unused — must be NULL**                                                               |

::: warning The DLR address reversal
In a DLR, `source_addr` is the **original message's destination** and `destination_addr` is the **original message's source** — "the receipt appears as if it emanated from the recipient of the original registered message." Candidates routinely get this backwards. Never match a DLR by address; match it by `receipted_message_id`.
:::

### 5.7 Correlation — the mapping you must persist

`message_id` (§5.2.23) is "an **opaque value** and is set according to SMSC implementation", returned in `submit_sm_resp`. `receipted_message_id` (`0x001E`) in the DLR carries "the opaque SMSC message identifier that was returned in the `message_id` parameter of the SMPP response PDU that acknowledged the submission of the original message."

So your correlation chain is:

```txt
your_internal_id  ──▶  smsc_message_id (from submit_sm_resp)  ──▶  DLR via receipted_message_id
```

`user_message_reference` (`0x0204`, 2 octets) is the spec's mechanism for carrying your own reference end-to-end, but support is patchy and 2 octets is a small space. Most production gateways rely on the `internal_id → message_id` table.

::: tip Why you must persist the provider message ID

1. **Status attribution** — a DLR arrives with no business context. Without the mapping you cannot attribute a failure to a customer, campaign, or cost centre.
2. **Reconciliation and billing** — carriers bill per segment; the mapping is what makes invoice reconciliation possible.
3. **Deduplication** — the provider ID is the natural idempotency key for at-least-once DLR delivery.
4. **Retry safety** — on an ambiguous submit timeout, having recorded the `message_id` is the only way to know whether the SMSC accepted the message.
5. **Cross-channel identity** — one internal ID lets a single thread span SMS + WhatsApp + Viber + Telegram while each channel keeps its own ID space.
   :::

---

## 6. Encoding — the difference between characters, septets, and octets

### 6.1 `data_coding` (spec §5.2.19)

| Value     | Meaning                          | Note                                                                    |
| --------- | -------------------------------- | ----------------------------------------------------------------------- |
| **0x00**  | **SMSC Default Alphabet**        | In practice universally the GSM 7-bit alphabet                          |
| 0x01      | IA5 (CCITT T.50) / ASCII         |                                                                         |
| 0x02      | Octet unspecified (8-bit binary) |                                                                         |
| **0x03**  | Latin 1 (ISO-8859-1)             |                                                                         |
| **0x04**  | Octet unspecified (8-bit binary) | Flagged "common to GSM, TDMA and CDMA" — the safer choice for GSM 8-bit |
| 0x05      | JIS (X 0208-1990)                |                                                                         |
| **0x06**  | **Cyrillic (ISO-8859-5)**        |                                                                         |
| 0x07      | Latin/Hebrew (ISO-8859-8)        |                                                                         |
| **0x08**  | **UCS2 (ISO/IEC-10646)**         | Flagged "common to GSM, TDMA and CDMA"                                  |
| 0x09      | Pictogram Encoding               |                                                                         |
| 0x0A      | ISO-2022-JP (Music Codes)        |                                                                         |
| 0x0D      | Extended Kanji JIS (X 0212-1990) |                                                                         |
| 0x0E      | KS C 5601                        |                                                                         |
| 0xC0–0xCF | GSM MWI control                  | See GSM 03.38                                                           |
| 0xD0–0xDF | GSM MWI control                  | See GSM 03.38                                                           |
| 0xF0–0xFF | GSM message class control        | See GSM 03.38                                                           |

**There is no default.** Spec note: "There is no default setting for the data_coding parameter."

::: danger `data_coding = 0x06` is **Cyrillic**, not UTF-16
A very common error. UTF-16 is **not** a distinct SMPP DCS. UCS-2 is `0x08`, and libraries implement it as big-endian UTF-16 (`fiorix/go-smpp`'s `pdutext.UCS2` uses `unicode.UTF16(unicode.BigEndian, unicode.IgnoreBOM)`). **If you send UTF-16 with `data_coding = 0x06`, you get mojibake Cyrillic on the handset.**

Also note `0x00` is technically "SMSC Default Alphabet" — v5.0's footnote warns "For portability of applications, it is **strongly recommended to avoid** this setting", yet in practice `0x00` is universally GSM 7-bit. That tension is real and worth naming.
:::

### 6.2 GSM 7-bit packing — septets vs octets

The SMS user-data field is **140 octets** = 1120 bits. GSM 7-bit packs 8 septets into 7 octets (56 bits):

- **Single message:** 1120 ÷ 7 = **160 septets** = 160 GSM-7 characters.
- Packing: 8 characters → 7 octets. `sm_length` reports **octets** (bytes on the wire), not septets. A 160-septet message is 140 octets → `sm_length = 140`. A 10-character message is `⌈10 × 7 / 8⌉ = 9` octets → `sm_length = 9`.

**Septet counting ≠ character counting:**

| Character source                  | Cost                              |
| --------------------------------- | --------------------------------- |
| Basic Character Set               | **1 septet**                      |
| Basic Character Set **Extension** | **2 septets** (ESC `0x1B` + code) |

The extension-table characters are `€ [ ] { } \ ^ ~ |` plus form feed, and NBSP via ESC. So `"Hello €"` is **6 characters but 8 septets**.

**Padding rules (GSM 03.38):**

- If 1–6 spare bits remain in the last octet, set them to **zero** (filler, not a character).
- If exactly **7 spare bits** remain, fill them with the 7-bit code of **CR (`0x0D`)** rather than zeros — because zeros would be misread as `@` (`0x00`).

::: details National language shift tables — a genuine v3.4 limitation
3GPP TS 23.038 Rel. 8+ adds national language shift tables (Spanish, Portuguese, Turkish, Urdu, …) that can reclaim single-septet status for some characters. They are signalled via **UDH IEI `0x24` (single shift)** / **`0x25` (locking shift)** — and **SMPP v3.4 has no native support for them**. If you need them, you must encode the shift IEs into the UDH yourself, and not every SMSC will pass them through.
:::

### 6.3 UCS-2 (data_coding 0x08)

Fixed **2 octets per character**, big-endian UTF-16. 140 octets ÷ 2 = **70 characters** in a single message. Astral-plane characters (emoji) need a surrogate pair = 4 octets = 2 UCS-2 units. Some handsets support UTF-16 in the UCS-2 DCS (so an emoji costs 2 of your 70 "characters"); strict UCS-2 would reject them.

### 6.4 Capacity summary

| Encoding         | DCS  | Single message           | Concatenated, per segment                          |
| ---------------- | ---- | ------------------------ | -------------------------------------------------- |
| GSM 7-bit        | 0x00 | 160 septets / 140 octets | **153 septets** (8-bit ref) / **152** (16-bit ref) |
| GSM 8-bit binary | 0x04 | 140 octets               | **134 octets** (8-bit ref)                         |
| UCS-2            | 0x08 | 70 chars / 140 octets    | **67 chars** (8-bit ref)                           |

---

## 7. Concatenation — UDH and SAR

### 7.1 Two mechanisms, pick exactly one

**(a) UDH in `short_message`** — set the `esm_class` UDHI bit (`0x40`) and prepend a User Data Header to the payload. The SMSC transmits the UDH as-is. The spec forbids combining this with SAR TLVs.

**(b) SMPP SAR TLVs** — set `sar_msg_ref_num` (`0x020C`) + `sar_total_segments` (`0x020E`) + `sar_segment_seqnum` (`0x020F`), and leave the `esm_class` UDHI bit **unset**. The SMSC builds the UDH for you. **All three must be present together or all are ignored.**

### 7.2 UDH structure

```txt
UDH = [ UDHL ] [ IEI₁ IEDL₁ IED₁ ] [ IEI₂ IEDL₂ IED₂ ] ...
```

- `UDHL` — 1 octet: total header length **excluding** the UDHL octet itself.
- Each IE: `IEI` (1 octet) + `IEDL` (1 octet, length of IE data) + `IED` (variable).

**IEI `0x00` — 8-bit concatenation:**

```txt
05 00 03 <ref:1> <total:1> <seq:1>
```

`UDHL` = 5; **total UDH = 6 octets**.

**IEI `0x08` — 16-bit concatenation:**

```txt
06 08 04 <ref:2> <total:1> <seq:1>
```

`UDHL` = 6; **total UDH = 7 octets**.

`ref` is the concatenation reference (shared by all segments), `total` = segment count, `seq` = 1-based index.

::: warning The 8-bit reference number is a real production bug source
An 8-bit `ref` limits you to **256 concurrent in-flight concatenated messages per (sender, destination) pair** before reference collisions. A busy gateway exhausts this quickly and handsets reassemble the wrong messages. **Use IEI `0x08` (16-bit) on high-volume paths.**
:::

### 7.3 Segment sizes — the octet vs septet distinction

**140 octets** is the hard SMS user-data limit. The UDH consumes from that budget.

| Encoding                 | UDH                | Overhead in **payload units** | Usable          |
| ------------------------ | ------------------ | ----------------------------- | --------------- |
| GSM 7-bit, 8-bit ref     | 6 octets = 48 bits | ⌈48/7⌉ = **7 septets**        | **153 septets** |
| GSM 7-bit, 16-bit ref    | 7 octets = 56 bits | 56/7 = **8 septets**          | **152 septets** |
| 8-bit binary, 8-bit ref  | 6 octets           | 6 octets                      | **134 octets**  |
| 8-bit binary, 16-bit ref | 7 octets           | 7 octets                      | **133 octets**  |
| UCS-2, 8-bit ref         | 6 octets           | 3 chars                       | **67 chars**    |
| UCS-2, 16-bit ref        | 7 octets           | 4 chars                       | **66 chars**    |

::: warning The octet overhead is 6 or 7, but the **septet** cost is 7 or 8
The UDH must be padded to a septet boundary. 48 bits ÷ 7 = 6.86 → the header occupies **7 septet slots**, which is exactly where 153 comes from. With a 16-bit ref, 56 ÷ 7 = **8 septets**, leaving 152. Quoting "6 or 7 octets of overhead → 153 septets" without the padding step is a tell that you have not implemented segmentation.
:::

### 7.4 The real segmentation gotcha — ESC splitting

The famous "153rd septet" issue is usually described as "2 leftover characters", which is not quite right. There are three distinct effects:

1. **The header occupies 7 septet slots** (8-bit ref), leaving 153. That is the origin of the number.
2. **The escape-sequence split bug.** If a segment boundary falls between an ESC (`0x1B`) and its extension-table character, the two halves land in different segments and the handset renders garbage or drops characters. **This is why real implementations cap at 152, not 153** for 7-bit.

   `fiorix/go-smpp` does exactly this in `SubmitLongMsg`:

   ```go
   maxLen := 133 // 140-7 (UDH with 2 byte reference number)
   switch sm.Text.(type) {
   case pdutext.GSM7:       maxLen = 152 // avoid an escape character being split between payloads
   case pdutext.GSM7Packed: maxLen = 132 // avoid an escape character being split between payloads
   case pdutext.UCS2:       maxLen = 132 // avoid a character being split between payloads
   }
   ```

   Note `GSM7Packed` and `UCS2` use 132 (byte-level, conservative) while unpacked `GSM7` uses 152 (septet-level).

   `python-smpplib` is less careful — its `gsm.py` carries literal `FIXME`s ("7-bit encoding has variable-length characters… a character may be broken by splitting") and splits the already-encoded byte stream at a fixed `part_size`.

3. **Last-segment economics.** A message of exactly 161 septets becomes 2 segments (153 + 8), not "160 + 1". And 306 septets splits 153 + 153 → **2 segments**, while 307 septets → 3 segments (153 + 153 + 1). Since carriers bill **per segment**, a 1-character overrun can triple a message's cost. That is the real billing gotcha.

::: details Septet-boundary alignment for unpacked 7-bit
If you send _unpacked_ septets (each septet in its own octet) with a UDH, the header must be padded so the message text starts on a septet boundary in the packed form. Cloudhopper issue #100: _"for 7-bit character encoding, padding bits should be added so that the short message starts at a septet boundary."_ Some SMSCs do this for you, some don't.
:::

### 7.5 Reconstruction algorithm

```txt
1. Detect concatenation:
   a. esm_class & 0x40 (UDHI) → parse UDH from the start of short_message / message_payload
   b. else → check for SAR TLVs 0x020C / 0x020E / 0x020F
2. Extract key = (source_addr, destination_addr, ref_num, total_segments)
   - The address pair is part of the key: two senders can collide on the same ref_num.
   - Do NOT include seq_num in the key.
3. Store the segment: buf[key][seq] = payload (UDH stripped)
4. If len(buf[key]) == total_segments:
   - Concatenate in seq order (1..total)
   - Emit the reassembled message
   - Delete the key
5. TTL: expire partial keys after N seconds (typically 24–72 h, matching SMSC
   validity) to bound memory. A key with missing segments is a "fragment leak" —
   instrument a counter for it.
6. Guard: seq must be in [1, total]; total must be consistent across segments;
   reject or quarantine inconsistent keys.
```

**Practical notes:**

- The 8-bit `ref_num` is 1 octet (0–255). A busy gateway exhausts it quickly → **use IEI `0x08`** for high-volume paths.
- Many SMSCs **rewrite `ref_num`** when they re-segment. Do not rely on it being preserved end-to-end.
- **Dedup:** SMSCs re-deliver unacknowledged `deliver_sm`. Use `receipted_message_id` or `message_id` as the idempotency key — **never** the sequence number, which is per-session and resets on rebind.

---

## 8. Throughput, Windowing, and Throttling

### 8.1 What the spec says — and does not say

**The spec does not define a window mechanism at all.** Kannel's documentation states it plainly: `max-pending-submits` is _"the maximum number of outstanding (i.e. acknowledged) SMPP operations between an ESME and SMSC. **This number is not specified explicitly in the SMPP Protocol Specification** and will be governed by the SMPP implementation on the SMSC."_

What the spec _does_ say:

- §2.8: every operation is request + response, and _"Until such a response is received by the originator, it must be assumed that the PDU has not been received at the destination."_
- §5.1.4: sequence numbers _"allow SMPP PDUs to be exchanged asynchronously"_ — pipelining is explicitly permitted.
- §4.7.1 (`data_sm`): the `sequence_number` _"is used to facilitate transaction windowing."_

So windowing is an **implementation convention** layered on asynchronous, sequence-numbered request/response.

### 8.2 Little's Law — why a window of 1 kills throughput

```txt
Window size (W) = Throughput (λ) × Round-trip time (RTT)
⇒ Max throughput = W / RTT
```

| Window | RTT    | Max TPS     |
| ------ | ------ | ----------- |
| 1      | 50 ms  | 20 msg/s    |
| 10     | 50 ms  | 200 msg/s   |
| 10     | 200 ms | 50 msg/s    |
| 32     | 50 ms  | 640 msg/s   |
| 32     | 200 ms | 160 msg/s   |
| 256    | 50 ms  | 5,120 msg/s |

::: tip Stop-and-wait is the #1 cause of low SMPP throughput
On a 200 ms RTT link, a window of 1 caps you at **5 msg/s** no matter how fast the SMSC is. If a candidate says "we were only getting 5 TPS" and cannot explain RTT × window, that is the answer.
:::

### 8.3 Practical window sizing

- **Kannel default: `max-pending-submits = 10`.** Its docs say _"As a guideline it is recommended that no more than 10 (default) SMPP messages are outstanding at any time."_ Also `enquire-link-interval` default **30 s**, `reconnect-delay` default **10 s**.
- **There is no "spec's typical 16–32 outstanding submits."** No such figure exists in v3.4 or v5.0. Real-world values: Kannel's 10; carrier-facing binds often 10–20; some operators allow 100–256+. It is an **account-level, SMSC-provisioned** limit, not a protocol constant.
- **Size the window from measured RTT and the carrier's advertised TPS**, then cap at the smaller of `advertised_TPS × RTT` and whatever the SMSC tolerates before returning `ESME_RTHROTTLED` (`0x58`) or `ESME_RMSGQFUL` (`0x14`).
- **Exceeding the window does not fail cleanly.** The SMSC may silently queue (raising RTT, which makes you exceed further — a positive feedback loop), return `ESME_RTHROTTLED`, or drop the connection. **Treat `0x58` as a backpressure signal and apply AIMD** (additive increase / multiplicative decrease).

```mermaid
flowchart LR
    A["Submit request"] --> B{"In-flight < window?"}
    B -->|"Yes"| C["Send submit_sm<br/>register seq in in-flight map"]
    B -->|"No"| D["Block on semaphore<br/>NOT reject"]
    C --> E{"submit_sm_resp"}
    E -->|"0x00 OK"| F["Release slot<br/>persist message_id"]
    E -->|"0x58 THROTTLED"| G["AIMD: halve window<br/>retry with backoff"]
    E -->|"0x14 QUEUE FULL"| G
    E -->|"0x08 SYSERR"| H["Circuit-break route<br/>fail over to next candidate"]
    E -->|"0x01/0x02/0x03<br/>encoder bugs"| I["Do NOT retry<br/>dead-letter + alert"]
    F --> J["DLR arrives later<br/>matched by receipted_message_id"]

    style G fill:#FFE0B2
    style H fill:#FFCDD2
    style I fill:#FFCDD2
    style J fill:#C8E6C9
```

### 8.4 `more_data_to_send` and `data_sm` chunking

`more_messages_to_send` (`0x0426`) is a **hint**, not flow control. `0` = no more to follow, `1` = more to follow (**default**), `2`–`255` reserved. Per spec, the SMSC _"may use this setting for network resource optimization"_ — e.g. holding the radio channel or batching delivery attempts to the same MS.

`data_sm` chunking is **not** a spec-defined feature. `data_sm` carries no `short_message` field — user data goes in `message_payload` (`0x0424`), sized "SMSC and network implementation specific" (the `deliver_sm` table mentions up to 64K octets). So:

- A large `message_payload` **may** be segmented by the SMSC using SAR TLVs or UDH.
- If you need to chunk yourself, you must supply the SAR TLVs on each `data_sm` — the SMSC will not necessarily do it for you.
- `data_sm` is **bidirectional** — valid in all three bound states, and either side may originate.
- **There is no SMPP-level "send the next chunk only when the previous is acked."** Sequencing large messages is an application concern.

### 8.5 Implementation pattern — block, do not reject

`fiorix/go-smpp`'s `Transmitter.do()` enforces a window with an atomic counter:

```go
if t.cl.WindowSize > 0 {
    inflight := uint(atomic.AddInt32(&t.tx.count, 1))
    defer func(t *Transmitter) { atomic.AddInt32(&t.tx.count, -1) }(t)
    if inflight > t.cl.WindowSize {
        return nil, ErrMaxWindowSize
    }
}
```

Note this **rejects** rather than blocks — the caller must handle `ErrMaxWindowSize` with its own backoff. `RespTimeout` defaults to 1 s; `EnquireLink` defaults to 10 s; `EnquireLinkTimeout` bounds how long without an `enquire_link` response before the connection counts as down.

**Design guidance for a production gateway:**

- **Blocking with backpressure beats rejecting.** Use a semaphore, not a counter check — rejecting converts backpressure into a retry storm.
- **Per-destination ordering:** SMPP gives no ordering guarantee across sessions, and even on one session the SMSC may reorder. If order matters (OTP then confirmation), serialize per-destination at the application layer.
- **Separate TX and RX binds at high volume** rather than one TRX: MO/DLR traffic on a TRX shares head-of-line blocking with submissions. Most high-volume deployments run **multiple TX binds + one RX bind** per account.
- **More binds ≠ more throughput** unless the SMSC's TPS cap is _per-bind_. Many carriers cap **per account**, in which case extra binds buy latency and connection state, nothing else.

---

## 9. Error and Throttle Codes

### 9.1 `generic_nack` — header-level errors only

**Header-only, 16 octets, no body.** `command_status` carries the error code. `sequence_number` is _"Set to sequence number of original PDU **or to NULL if the original PDU cannot be decoded**."_

When is it sent?

- §2.8: _"If the receiving entity finds an error in the **PDU header**, it should return a generic_nack PDU."_
- §3.3: _"If an SMPP entity receives an unrecognized PDU/command, it must return a generic_nack PDU indicating an invalid command_id."_

::: warning The header-vs-body distinction is a common interview question
A **header-level** error (bad `command_id`, bad `command_length`, undecodable PDU) gets a `generic_nack`. A **body-level** error gets the operation's own response PDU with a non-zero `command_status`. And because `generic_nack` carries no body — and may carry a NULL sequence number — an ESME must match it to its in-flight request **by sequence number alone**, and must have a timeout path that cleans up orphaned in-flight entries.
:::

### 9.2 `command_status` — the complete v3.4 table (spec Table 5-2)

| Code                    | Value        | Dec    | Description                                                     |
| ----------------------- | ------------ | ------ | --------------------------------------------------------------- |
| `ESME_ROK`              | `0x00000000` | 0      | No Error                                                        |
| `ESME_RINVMSGLEN`       | `0x00000001` | 1      | Message Length is invalid                                       |
| `ESME_RINVCMDLEN`       | `0x00000002` | 2      | Command Length is invalid                                       |
| `ESME_RINVCMDID`        | `0x00000003` | 3      | Invalid Command ID                                              |
| `ESME_RINVBNDSTS`       | `0x00000004` | 4      | **Incorrect BIND Status for given command**                     |
| `ESME_RALYBND`          | `0x00000005` | 5      | **ESME Already in Bound State**                                 |
| `ESME_RINVPRTFLG`       | `0x00000006` | 6      | Invalid Priority Flag                                           |
| `ESME_RINVREGDLVFLG`    | `0x00000007` | 7      | Invalid Registered Delivery Flag                                |
| `ESME_RSYSERR`          | `0x00000008` | 8      | System Error                                                    |
| `ESME_RINVSRCADR`       | `0x0000000A` | 10     | Invalid Source Address                                          |
| `ESME_RINVDSTADR`       | `0x0000000B` | 11     | Invalid Dest Addr                                               |
| `ESME_RINVMSGID`        | `0x0000000C` | 12     | Message ID is invalid                                           |
| `ESME_RBINDFAIL`        | `0x0000000D` | 13     | **Bind Failed**                                                 |
| `ESME_RINVPASWD`        | `0x0000000E` | 14     | **Invalid Password**                                            |
| `ESME_RINVSYSID`        | `0x0000000F` | 15     | **Invalid System ID**                                           |
| `ESME_RCANCELFAIL`      | `0x00000011` | 17     | Cancel SM Failed                                                |
| `ESME_RREPLACEFAIL`     | `0x00000013` | 19     | Replace SM Failed                                               |
| `ESME_RMSGQFUL`         | `0x00000014` | 20     | **Message Queue Full**                                          |
| `ESME_RINVSERTYP`       | `0x00000015` | 21     | Invalid Service Type                                            |
| `ESME_RINVNUMDESTS`     | `0x00000033` | 51     | Invalid number of destinations                                  |
| `ESME_RINVDLNAME`       | `0x00000034` | 52     | Invalid Distribution List name                                  |
| `ESME_RINVDESTFLAG`     | `0x00000040` | 64     | Destination flag is invalid (`submit_multi`)                    |
| `ESME_RINVSUBREP`       | `0x00000042` | 66     | Invalid 'submit with replace' request                           |
| `ESME_RINVESMCLASS`     | `0x00000043` | 67     | **Invalid esm_class field data**                                |
| `ESME_RCNTSUBDL`        | `0x00000044` | 68     | Cannot Submit to Distribution List                              |
| `ESME_RSUBMITFAIL`      | `0x00000045` | 69     | `submit_sm` or `submit_multi` failed                            |
| `ESME_RINVSRCTON`       | `0x00000048` | 72     | Invalid Source address TON                                      |
| `ESME_RINVSRCNPI`       | `0x00000049` | 73     | Invalid Source address NPI                                      |
| `ESME_RINVDSTTON`       | `0x00000050` | 80     | Invalid Destination address TON                                 |
| `ESME_RINVDSTNPI`       | `0x00000051` | 81     | Invalid Destination address NPI                                 |
| `ESME_RINVSYSTYP`       | `0x00000053` | 83     | Invalid `system_type` field                                     |
| `ESME_RINVREPFLAG`      | `0x00000054` | 84     | Invalid `replace_if_present` flag                               |
| `ESME_RINVNUMMSGS`      | `0x00000055` | 85     | Invalid number of messages                                      |
| `ESME_RTHROTTLED`       | `0x00000058` | **88** | **Throttling error — ESME has exceeded allowed message limits** |
| `ESME_RINVSCHED`        | `0x00000061` | 97     | Invalid Scheduled Delivery Time                                 |
| `ESME_RINVEXPIRY`       | `0x00000062` | 98     | Invalid message validity period (Expiry time)                   |
| `ESME_RINVDFTMSGID`     | `0x00000063` | 99     | Predefined Message Invalid or Not Found                         |
| `ESME_RX_T_APPN`        | `0x00000064` | 100    | ESME Receiver **Temporary** App Error Code                      |
| `ESME_RX_P_APPN`        | `0x00000065` | 101    | ESME Receiver **Permanent** App Error Code                      |
| `ESME_RX_R_APPN`        | `0x00000066` | 102    | ESME Receiver **Reject Message** Error Code                     |
| `ESME_RQUERYFAIL`       | `0x00000067` | 103    | `query_sm` request failed                                       |
| `ESME_RINVOPTPARSTREAM` | `0x000000C0` | 192    | Error in the optional part of the PDU Body                      |
| `ESME_ROPTPARNOTALLWD`  | `0x000000C1` | 193    | Optional Parameter not allowed                                  |
| `ESME_RINVPARLEN`       | `0x000000C2` | 194    | Invalid Parameter Length                                        |
| `ESME_RMISSINGOPTPARAM` | `0x000000C3` | 195    | Expected Optional Parameter missing                             |
| `ESME_RINVOPTPARAMVAL`  | `0x000000C4` | 196    | Invalid Optional Parameter Value                                |
| `ESME_RDELIVERYFAILURE` | `0x000000FE` | 254    | Delivery Failure (used for `data_sm_resp`)                      |
| `ESME_RUNKNOWNERR`      | `0x000000FF` | 255    | Unknown Error                                                   |

Ranges: `0x00000100`–`0x000003FF` SMPP extension · `0x00000400`–`0x000004FF` **SMSC vendor specific** · `0x00000500`–`0xFFFFFFFF` reserved.

::: tip v5.0 renames the TLV block
v5.0 gives the `0xC0`–`0xC4` codes TLV-centric names with the **same values**: `ESME_RINVTLVSTREAM` (`0xC0`), `ESME_RTLVNOTALLWD` (`0xC1`), `ESME_RINVTLVLEN` (`0xC2`), `ESME_RMISSINGTLV` (`0xC3`), `ESME_RINVTLVVAL` (`0xC4`). v5.0 also adds `ESME_RSERTYPUNAUTH` (`0x100`), `ESME_RPROHIBITED` (`0x101`), `ESME_RSERTYPUNAVAIL` (`0x102`).
:::

### 9.3 Bind failures — the codes are widely mis-cited

::: danger Four bind error codes that get quoted wrong constantly

| Frequently quoted     | Actual spec value                                                | Actual name                                                                  |
| --------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `ESME_RALYBND 0x01`   | **`0x05`**                                                       | `ESME_RALYBND` — ESME Already in Bound State. **0x01 is `ESME_RINVMSGLEN`.** |
| `ESME_RINVBNDST 0x02` | **`0x04`**, and the name has a **trailing S**: `ESME_RINVBNDSTS` | Incorrect BIND Status for given command. **0x02 is `ESME_RINVCMDLEN`.**      |
| `ESME_RINVPASWD 0x11` | **`0x0E`**                                                       | `ESME_RINVPASWD` — Invalid Password. **0x11 is `ESME_RCANCELFAIL`.**         |
| `ESME_RBINDFAIL 0x0d` | `0x0D` ✓                                                         | Bind Failed — correct.                                                       |
| `ESME_RINVSYSID 0x0f` | `0x0F` ✓                                                         | Invalid System ID — correct.                                                 |

:::

::: warning `ESME_RINVPASWD` / `ESME_RINVSYSID` are for **malformed fields**, not wrong credentials
Per smpp.org's expanded definitions, these are returned _"when the **length** is too short or too long. It is **not supposed** to be returned when the ESME has specified the incorrect password / system id."_ For genuinely wrong credentials the SMSC should return the generic **`ESME_RBINDFAIL` (`0x0D`)** — which "may be due to a provisioning error, incorrect password or other reason."

Real SMSCs violate this constantly (many return `0x0E`/`0x0F` for wrong credentials), so **client code must treat all three as "bind rejected, do not retry immediately"** — with exponential backoff, and an alert if it persists.
:::

### 9.4 The `RX_*_APPN` codes — a genuinely deep topic

These are returned by the **ESME** in `deliver_sm_resp` to control the SMSC's retry behaviour:

| Code                    | Meaning                                                                                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ESME_RX_T_APPN` (0x64) | **Temporary** problem. Request retry at a future point.                                                                                                                                 |
| `ESME_RX_P_APPN` (0x65) | **Permanent** problem relating to the **given destination address**. Request that this message **and all other messages queued to the same destination** should NOT be retried further. |
| `ESME_RX_R_APPN` (0x66) | Problem relating to **this specific message**. Request that it is rejected and not retried. **Does not affect other messages** queued for the same ESME or destination.                 |

::: tip `0x65` vs `0x66` — exactly what a senior interviewer probes
`0x65` poisons the **destination**; `0x66` poisons only **this message**. Getting this backwards causes either a retry storm (using `0x66` where you meant `0x65`) or a destination-wide blacklist (using `0x65` for a one-off bad message).
:::

### 9.5 Throttling and backpressure — what to do per signal

| Signal                   | Meaning                                                                                       | Response                                             |
| ------------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `ESME_RTHROTTLED` (0x58) | "ESME has exceeded allowed message limits" — usually an operator rate restriction             | **AIMD backoff**; reduce window; not permanent       |
| `ESME_RMSGQFUL` (0x14)   | Resource error in the MC — max messages to a single destination, or global max of undelivered | Back off; consider **per-destination** rate limiting |
| `ESME_RSYSERR` (0x08)    | MC partially or wholly unavailable. Can be returned in **any** response PDU                   | Retry with backoff; **circuit-break** the route      |
| `ESME_RINVMSGLEN` (0x01) | `short_message` / `message_payload` invalid length — usually too long for the MC/network      | **Do not retry** — fix the message                   |
| `ESME_RINVCMDLEN` (0x02) | PDU length too short or too large for the given PDU                                           | **Do not retry** — encoder bug                       |
| `ESME_RINVCMDID` (0x03)  | Command ID not recognised / operation unsupported                                             | Do not retry on this bind                            |
| `ESME_RINVBNDSTS` (0x04) | PDU sent in wrong session state (e.g. `submit_sm` without BOUND_TX)                           | Rebind / fix the state machine                       |

**Retry policy:** retryable = `{0x08, 0x14, 0x58, 0x64}`; non-retryable = `{0x01, 0x02, 0x03, 0x0A, 0x0B, 0x0C, 0x43, 0x45, 0x61, 0x62, 0x63, 0xC0–0xC4}`.

---

## 10. Operating a Gateway in the Real World

### 10.1 SMSC vs aggregator

|                   | **Direct SMSC / MNO bind**                       | **Aggregator (CPaaS, wholesale)**                                                  |
| ----------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Provisioning      | Weeks–months; per-operator contract, per-country | Minutes–hours; self-serve API                                                      |
| Coverage          | One operator (or one country) per bind           | Many operators behind one API                                                      |
| Throughput        | High, contractual TPS                            | Shared pool, tiered                                                                |
| DLR fidelity      | Full, native `message_state` TLV                 | Often normalized/lossy; some convert TLV DLRs to text or drop `network_error_code` |
| Error granularity | Full SMPP codes + network error codes            | HTTP status codes; SMPP detail often collapsed                                     |
| Cost              | Lower per message at volume                      | Higher; margin is the aggregator's                                                 |
| Sender ID control | Full (subject to local rules)                    | Constrained to registered senders                                                  |
| Compliance burden | Yours entirely                                   | Shared / handled by the aggregator                                                 |

::: warning Treat an aggregator's DLR as an event, not as authoritative delivery truth
Many aggregators emit an intermediate "submitted to carrier" pseudo-DLR, then a final one. Some emit only one. **Normalize at the boundary** — and never let an "accepted"-style intermediate state overwrite a terminal state in your state machine.
:::

### 10.2 Least-cost routing (LCR)

An LCR table maps a destination (country code / MCC-MNC / number prefix) to an ordered candidate list of routes:

```txt
route_id | mcc_mnc / prefix | provider | cost_per_seg | capacity_tps | quality_score | dlr_support | sender_override
```

Selection is usually **cost-then-quality** with constraints:

- **Hard filters:** DLR support required? Sender ID type permitted (numeric vs alphanumeric)? Encoding supported (UCS-2 for a market)? Regulatory clearance (e.g. DLT-registered headers for India)?
- **Health filters:** circuit-breaker on recent failure rate; exclude routes currently throttling.
- **Cost must be modelled per segment**, not per message — a 3-segment UCS-2 message costs 3× a single GSM-7 one on most routes.
- **Retry routing:** a message that fails on the cheapest route (e.g. `ESME_RTHROTTLED`) should be **re-routed to the next candidate**, not retried on the same one. Track per-route attempt in the message record so DLR/`err` attribution stays correct.

::: tip LCR is where the money is actually made or lost
It is also the part of a messaging platform that most interview candidates have never thought about. Being able to say _"cost is per segment, so I route on segment count after encoding, not on message count"_ is a strong senior signal.
:::

### 10.3 Sender ID and shortcode provisioning

| Type                   | TON / NPI                                | Example           | Notes                                                                                          |
| ---------------------- | ---------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------- |
| Dedicated short code   | `0x02` National / `0x01` ISDN            | `55555`           | Highest throughput and trust; expensive, country-specific, slow to provision                   |
| 10DLC long code (US)   | `0x01` International / `0x01` ISDN       | `+14155551234`    | Requires A2P 10DLC registration; throughput capped by trust score                              |
| Alphanumeric sender ID | **`0x05` Alphanumeric** / `0x00` Unknown | `ACME`            | **One-way only** (no MO); not supported in US/Canada; DLR-to-sender unreliable in some markets |
| Shared short code      | `0x02`                                   | `55555` + keyword | Cheap; MO routing by keyword; shared reputation risk                                           |
| Dynamic / "reply-to"   | varies                                   |                   | Some aggregators substitute a pooled number                                                    |

::: danger Deliverability is gated by sender registration
A message from an unregistered or mismatched sender is:

1. **Silently dropped by the SMS firewall** — no DLR, no error. **The worst case, because it looks like success.**
2. Rejected with an SMPP error at submit time.
3. Delivered but heavily filtered, rate-limited, or shunted to a spam-folder equivalent.
   :::

### 10.4 A2P 10DLC (US)

The Campaign Registry (TCR) is the third-party hub designated by AT&T and T-Mobile (and adopted industry-wide) for registering A2P 10DLC brands and campaigns.

- **Two-step registration:** **Brand** (the business, with tax ID / EIN) then **Campaign** (the use case + sample messages). Only ISVs/CSPs can register directly with TCR; end businesses go through their provider.
- **Trust score:** brands are scored (0–100), optionally via third-party vetting. Score bands map to throughput tiers.
- **Throughput is per-carrier MPS**, not a single number — a typical high-trust tier is on the order of 225 total MPS across the major networks / ~75 per carrier. Low-trust tiers are far lower.
- **Fees:** roughly $5 brand + $15 campaign (varies by CSP; vetting is extra).
- **Use-case categories matter:** OTP/2FA gets the best treatment; marketing gets the worst caps and heaviest filtering.
- **Unregistered traffic** is blocked or severely throttled; carriers return `ESME_RTHROTTLED`-like errors or drop outright.

::: warning The 10DLC cap is a system-wide constraint
If your OTP volume spikes, you hit the cap and **your OTPs get throttled** — a P0 incident. Design for **per-campaign MPS budgeting and a fallback route**, not for a single global rate limiter.
:::

### 10.5 DND compliance (India, TRAI DLT)

India's TRAI regime is the most operationally demanding sender-registration regime:

- **DLT (Distributed Ledger Technology) portal:** every business registers as an **Entity** and gets a **PE ID** (Principal Entity ID).
- **Header registration:** the sender ID ("header") must be registered. The header format encodes category — promotional vs service vs transactional — and the operator prefix (e.g. `VM`/`VK` for promotional, `AD`/`AX` for service) indicates category.
- **Content template registration:** every message template must be pre-registered with a **template ID**, and each variable pre-tagged with its purpose. At send time you pass the template ID + variable values.
- **Scrubbing:** operators run a scrubbing layer that validates the message body against the approved template. **A mismatch = drop.** The tolerance is essentially zero: trailing whitespace, a non-breaking space, case differences (`Your otp` vs `Your OTP`) all cause drops.
- **DND / NDNC registry:** promotional SMS to DND-registered numbers is blocked. Service/transactional categories have different rules and consent requirements.
- **Consent templates** must also be registered for opt-in capture.

::: warning DLT is a subsystem, not a config flag
A gateway needs a **per-customer, per-template configuration layer** that maps internal message templates to DLT template IDs and validated variable slots. In practice the PE ID and DLT template ID are passed through SMPP as **carrier-specific TLVs** or as part of `service_type`.
:::

### 10.6 SMS firewall and anti-fraud

An SMS firewall sits in the operator's network (or at an aggregator) and filters traffic:

- **Grey-route / bypass detection:** A2P traffic injected via P2P interconnect or SIM boxes to avoid A2P termination fees. Industry estimates put cumulative grey-route revenue loss in the tens of billions of USD. Detection is by traffic-pattern heuristics (volume per subscriber, destination distribution, message similarity), since on-net SIM-farm traffic looks like P2P.
- **SIM-box / SIM-farm detection:** correlating many messages from one IMSI/cell, abnormal MO volume, unnatural sender diversity.
- **Sender ID spoofing / unauthorized sender:** blocking messages whose source address isn't registered to that ESME.
- **Content filtering:** spam, phishing URLs, known-fraud templates, malware links.
- **GSMA Category 1/2/3 attacks:** signalling-layer attacks — malformed SMPP/SS7 messages, MAP-level manipulation, SMS home-routing abuse.
- **Rate limiting** per ESME and per destination.
- **SS7/SIGTRAN firewall** for the signalling plane (separate from the SMPP plane).

::: tip The canonical operational tell
A "successful" `submit_sm_resp` with `ESME_ROK` is genuinely not delivery, and firewall drops are silent. **Monitor DLR rate per route — a sudden drop in DLR ratio is the canonical signature of a firewall or filtering change.** That single metric catches more silent failures than any other.
:::

### 10.7 How sender registration affects deliverability

| Registration state                                                     | Typical outcome                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Fully registered, correct category, consistent volume                  | Best throughput, best DLR ratio, full `message_state` fidelity     |
| Registered but category mismatch (marketing on a transactional sender) | Filtering, throttling, or drops; template-scrubbing failures       |
| Registered, sudden volume spike                                        | Rate limiting, `ESME_RTHROTTLED`, possible quarantine              |
| **Unregistered sender ID**                                             | **Silent drop at firewall — no error, no DLR**                     |
| Alphanumeric sender not supported in destination market                | Rejected or substituted                                            |
| Sender ID changed mid-campaign                                         | Deliverability cliff; some networks treat new senders as untrusted |

---

## 11. Gateway Software and Client Libraries

### 11.1 Kannel

C, long-established, WAP-era lineage. Kannel is an **ESME** that connects out to an SMSC — it is not an SMSC itself (`gw/smsc/smsc_smpp.c`).

| Option                                     | Default    | Doc text                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `max-pending-submits`                      | **10**     | _"the maximum number of outstanding (i.e. acknowledged) SMPP operations between an ESME and SMSC. This number is not specified explicitly in the SMPP Protocol Specification and will be governed by the SMPP implementation on the SMSC. As a guideline it is recommended that no more than 10 (default) SMPP messages are outstanding at any time."_ |
| `enquire-link-interval`                    | **30** (s) | _"the time lapse allowed between operations after which an SMPP entity should interrogate whether its peer still has an active session."_                                                                                                                                                                                                              |
| `reconnect-delay`                          | **10** (s) | _"the time between attempts to connect an ESME to an SMSC having failed to connect initiating or during an SMPP session."_                                                                                                                                                                                                                             |
| `throughput`                               | —          | messages/sec cap                                                                                                                                                                                                                                                                                                                                       |
| `source-addr-ton/npi`, `dest-addr-ton/npi` | —          | address type overrides                                                                                                                                                                                                                                                                                                                                 |

Architecture: **bearerbox** (core routing, HTTP admin) + **smsbox** (HTTP/email/SMPP-user-facing). Multiple SMSC connections, per-SMSC routing by prefix. Operationally solid, but a dated config model and **no hot reload of SMPP binds**.

### 11.2 Jasmin

Python + **Twisted** (event-driven), a full-featured gateway with a management API rather than a single SMSC bridge.

1. **SMPPClientManagerPB** — a Perspective Broker service managing SMPP client connectors (list, add, remove, start, stop, send SMS).
2. **Router** — routing logic (static/dynamic routes, per-user, per-connector).
3. **AMQP broker (RabbitMQ)** — message exchange between components. Jasmin "runs without a database, everything is in-memory and messages are exchanged through AMQP broker".
4. **Connectors** — HTTP API, SMPP server (user-facing), SMPP client (SMSC-facing), plus telnet/CLI management.

Management CLI: `smppccm -a` to add a connector, then `cid <name>`, `host <host>`, etc. Connectors can be added and removed **at runtime** — a real advantage over Kannel.

Trade-offs: rich features (user accounts, quotas, billing hooks, HTTP+SMPP dual API) but Twisted's single-threaded reactor means **CPU-bound work blocks everything**; high throughput needs process-level scaling. Heavier to operate (RabbitMQ dependency).

### 11.3 A Go SMPP client — `fiorix/go-smpp`

The de-facto Go library is **`github.com/fiorix/go-smpp`** (v2 import path `github.com/fiorix/go-smpp/v2/smpp`), a fork of Kevin Patel's `smpp34` with an idiomatic-Go refactor. The other real one is `github.com/CodeMonkeyKevin/smpp34` (the upstream, lower-level). (`makesense/smpp` is **not** a real SMPP library — a common mis-citation.)

```txt
smpp/
  transmitter.go   Transmitter — bind_transmitter client
  receiver.go      Receiver    — bind_receiver client
  transceiver.go   Transceiver — bind_transceiver client
  client.go        shared client, bind/reconnect loop
  pdu/
    header.go      Header{Len, ID, Status, Seq}; HeaderLen = 16; MaxSize = 4096
    types.go       command ID constants + PDU constructors
    codec.go       generic encoder/decoder
    pdufield/      mandatory fields (types.go, list.go, map.go, receipt.go)
    pdutlv/        TLV tag constants + TLV Field/TLV serialization
    pdutext/       text codecs (gsm7, gsm7packed, ucs2, latin1, iso88595, raw)
  encoding/        golang.org/x/text-compatible GSM 7-bit transformer
```

```go
type Transmitter struct {
    Addr               string        // host:port
    User               string        // system_id
    Passwd             string        // password
    SystemType         string        // default empty
    EnquireLink        time.Duration // default 10s
    EnquireLinkTimeout time.Duration // max time without EnquireLink resp before conn is down
    RespTimeout        time.Duration // default 1s
    BindInterval       time.Duration // if zero, exponential backoff
    TLS                *tls.Config
    RateLimiter        RateLimiter
    WindowSize         uint          // max in-flight requests; 0 = unlimited
    // internal: tx.inflight map[string]chan *tx
}

type ShortMessage struct {
    Src, Dst string
    DstList, DLs []string        // submit_multi
    Text pdutext.Codec
    Validity time.Duration       // encoded as validity_period; omitted if zero
    RelativeValidity bool        // SMPP relative format instead of absolute UTC
    Register pdufield.DeliverySetting
    TLVFields pdutlv.Fields
    ServiceType string
    SourceAddrTON, SourceAddrNPI, DestAddrTON, DestAddrNPI uint8
    ESMClass, ProtocolID, PriorityFlag uint8
    ScheduleDeliveryTime string
    ReplaceIfPresentFlag, SMDefaultMsgID uint8
}
```

**Implementation details worth studying:**

- `Header.Key()` = `fmt.Sprintf("%o-%d", h.ID.Group(), h.Seq)` — groups request and response by masking the response bit, so `submit_sm` (`0x04`) and `submit_sm_resp` (`0x80000004`) share a key. **This is the idiomatic way to correlate PDUs.**
- `handlePDU` dispatches by key to the waiting channel; if no waiter, it calls the user's `HandlerFunc` (only set on a Transceiver, for unsolicited `deliver_sm`). It **auto-responds** to `deliver_sm` with `deliver_sm_resp` and to `data_sm` with `data_sm_resp` — you never see an inbound PDU without an ack going out.
- `SubmitLongMsg` builds a 7-octet UDH with IEI `0x08` (16-bit ref) and sets `esm_class = 0x40`. Segment sizing is per-codec (152 / 132 / 132) as shown in §7.4.
- `RespID()` reads `pdufield.MessageID` from the response — the SMSC's opaque handle.

```go
tx := &smpp.Transceiver{
    Addr: "smsc.example.com:2775",
    User: "esme1", Passwd: "secret", SystemType: "gateway",
    EnquireLink: 30 * time.Second, RespTimeout: 5 * time.Second,
    WindowSize: 20,
}
conn := tx.Bind()   // <-chan ConnStatus
// handle conn status, then:
sm := &smpp.ShortMessage{
    Src: "SENDER", Dst: "+14155551234",
    Text: pdutext.GSM7([]byte("hello")),
    Register: pdufield.RegisteredDelivery,
}
resp, err := tx.Submit(sm)
if err != nil { /* handle */ }
smscMsgID := resp.RespID()
```

### 11.4 A Python SMPP client — `smpplib`

**`smpplib`** (PyPI `smpplib`, repo `python-smpplib/python-smpplib`, a fork of the original Google Code project).

```txt
smpplib/
  client.py      Client — socket, bind, send/receive, handlers
  smpp.py        make_pdu() / parse_pdu() dispatch
  pdu.py         PDU classes with encode()/decode()
  pdu_types.py   field types (C-Octet string, Integer, etc.)
  consts.py      constants (ESME codes, TON/NPI, encodings, lengths)
  gsm.py         make_parts() — encoding + segmentation
  exceptions.py
```

`Client` API surface: `Client(host, port, allow_unknown_opt_params=False, sequence_generator=...)` — note `allow_unknown_opt_params`, needed for SMSCs that send vendor TLVs. Then `connect()` / `disconnect()` (with context-manager support), `bind_transmitter/receiver/transceiver(**kwargs)`, `unbind()`, `send_pdu(p)`, `read_pdu()`, `read_once(ignore_error_codes=None, auto_send_enquire_link=True)`, `poll()`, `listen()`, `send_message(**kwargs)`, `query_message(**kwargs)`, plus handlers `set_message_sent_handler`, `set_message_received_handler`, `set_query_resp_handler`, `set_error_pdu_handler`.

`SimpleSequenceGenerator` is in-memory and **resets on client (re)instantiation** — it restarts from 1 on process restart. A persistent, storage-backed generator can be injected.

```python
import smpplib.gsm, smpplib.client, smpplib.consts

parts, encoding_flag, msg_type_flag = smpplib.gsm.make_parts(u'Привет мир!\n' * 10)

client = smpplib.client.Client('example.com', 2775, allow_unknown_opt_params=True)
client.set_message_sent_handler(lambda pdu: print('sent', pdu.sequence, pdu.message_id))
client.set_message_received_handler(lambda pdu: print('delivered', pdu.receipted_message_id))

client.connect()
client.bind_transceiver(system_id='login', password='secret')

for part in parts:
    pdu = client.send_message(
        source_addr_ton=smpplib.consts.SMPP_TON_INTL,
        source_addr='SENDERPHONENUM',        # bytes, not unicode
        dest_addr_ton=smpplib.consts.SMPP_TON_INTL,
        destination_addr='PHONENUMBER',      # bytes, not unicode
        short_message=part,
        data_coding=encoding_flag,
        esm_class=msg_type_flag,
        registered_delivery=True,
    )
client.listen()   # or: Thread(target=client.listen).start()
```

`make_parts` internals:

```python
ENCODINGS = {
    consts.SMPP_ENCODING_DEFAULT:  (gsm_encode, consts.SEVENBIT_LENGTH, consts.SEVENBIT_PART_SIZE),
    consts.SMPP_ENCODING_ISO88591: (lambda t: t.encode('iso-8859-1'), consts.EIGHTBIT_LENGTH, consts.EIGHTBIT_PART_SIZE),
    consts.SMPP_ENCODING_ISO10646: (lambda t: t.encode('utf-16-be'), consts.UCS2_LENGTH, consts.UCS2_PART_SIZE),
}
# SEVENBIT_LENGTH = 160, EIGHTBIT_LENGTH = 140, UCS2_LENGTH = 140
# SEVENBIT_PART_SIZE = SEVENBIT_LENGTH - 7   # TODO: where does 7 come from?
```

UDH construction uses the **8-bit** concat IE: `b'\x05\x00\x03' + uid + total`, then `<seq>` prepended per chunk — a 6-octet UDH with IEI `0x00` and a 1-octet `random.randint(0,255)` ref.

**Known weaknesses worth calling out:**

- `UCS2_LENGTH = 140` is in **bytes**, not characters — a naming trap; usable is 70 chars single / 67 per segment.
- The `# TODO: where does 7 come from?` comment shows the 7-septet UDH overhead applied without the septet-boundary reasoning, and two `FIXME`s above `make_parts_encoded` admit the escape-split bug.
- `gsm_encode` raises `UnicodeError` for unsupported chars, and `make_parts` **silently falls back to UCS-2** — changing segment count _and billing_ without warning. **A production gateway must not rely on that fallback silently.**
- `listen()` auto-sends `enquire_link` on socket timeout; disable with `auto_send_enquire_link=False` to manage heartbeats yourself.

### 11.5 Java — `cloudhopper-smpp`

The most widely deployed Java SMPP stack (originally Twitter's). Its `SmppConstants` are a useful cross-check on bit masks:

```java
ESM_CLASS_MM_MASK = 0x03;  ESM_CLASS_MM_DEFAULT = 0x00;  ESM_CLASS_MM_DATAGRAM = 0x01;
ESM_CLASS_MM_TRANSACTION = 0x02;  ESM_CLASS_MM_STORE_FORWARD = 0x03;
ESM_CLASS_MT_MASK = 0x1C;  ESM_CLASS_MT_SMSC_DELIVERY_RECEIPT = 0x04;
ESM_CLASS_MT_ESME_DELIVERY_RECEIPT = 0x08;  ESM_CLASS_MT_MANUAL_USER_ACK = 0x10;
ESM_CLASS_UDHI_MASK = 0x40;  ESM_CLASS_REPLY_PATH_MASK = 0x80;

REGISTERED_DELIVERY_SMSC_RECEIPT_MASK = 0x03;
REGISTERED_DELIVERY_SMSC_RECEIPT_NOT_REQUESTED = 0x00;
REGISTERED_DELIVERY_SMSC_RECEIPT_REQUESTED = 0x01;
REGISTERED_DELIVERY_SMSC_RECEIPT_ON_FAILURE = 0x02;   // <- confirms 0x02 = failure-only
REGISTERED_DELIVERY_SMSC_RECEIPT_ON_SUCCESS = 0x03;   // <- v5.0 semantics
REGISTERED_DELIVERY_SME_ACK_MASK = 0x0c;
REGISTERED_DELIVERY_SME_ACK_DELIVERY_REQUESTED = 0x04;
REGISTERED_DELIVERY_SME_ACK_MANUAL_REQUESTED = 0x08;
REGISTERED_DELIVERY_SME_ACK_BOTH_REQUESTED = 0x0c;
REGISTERED_DELIVERY_INTERMEDIATE_NOTIFICATION_MASK = 0x10;
// NOTE: SMPP 3.4 specs originally wrote (bit 5) but their matrix actually used bit 4

STATE_ENROUTE = 0x01; STATE_DELIVERED = 0x02; STATE_EXPIRED = 0x03; STATE_DELETED = 0x04;
STATE_UNDELIVERABLE = 0x05; STATE_ACCEPTED = 0x06; STATE_UNKNOWN = 0x07; STATE_REJECTED = 0x08;
```

Cloudhopper also exposes vendor TLVs beyond the spec: `TAG_ORIG_MSC_ADDR = 0x8081`, `TAG_DEST_MSC_ADDR = 0x8082`, `TAG_CONGESTION_STATE = 0x0428`, and broadcast tags `0x0600`–`0x0610` (v5.0 additions).

---

## 12. Interview Gotchas — the depth-test list

Everything below is something a knowledgeable interviewer uses to separate people who have operated a gateway from people who have read about one.

### 12.1 Frequently mis-cited facts

| #   | Commonly claimed                                                            | Reality                                                                                                                                                                                                             |
| --- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `ESME_RALYBND 0x01`                                                         | **`0x05`**. `0x01` is `ESME_RINVMSGLEN`.                                                                                                                                                                            |
| 2   | `ESME_RINVBNDST 0x02`                                                       | **`0x04`**, and the name has a trailing S: `ESME_RINVBNDSTS`. `0x02` is `ESME_RINVCMDLEN`.                                                                                                                          |
| 3   | `ESME_RINVPASWD 0x11`                                                       | **`0x0E`**. `0x11` is `ESME_RCANCELFAIL`.                                                                                                                                                                           |
| 4   | `registered_delivery`: `0x01` SMSC receipt, `0x02` SME receipt, `0x04` both | **Wrong.** `0x01` = SMSC receipt on success-or-failure; **`0x02` = SMSC receipt on FAILURE ONLY**; `0x04` = SME Delivery Ack. "Both SME acks" is **`0x0C`**. Bit-fields, not flags.                                 |
| 5   | An "ESME_ACK" enum of `0 = DELIVERED … 13 = NO_ACK … through the 30s`       | **Does not exist in any SMPP spec.** The real numeric space is `message_state` 1–8; the text space is 7 chars.                                                                                                      |
| 6   | `err` codes `1 = unavailable, 2 = congestion, 3 = dest invalid`             | **Not spec-defined.** Appendix B explicitly says err codes "are Network or SMSC specific and are not included here." The similar-looking spec values are `delivery_failure_reason` (`0x0425`), `data_sm_resp` only. |
| 7   | An `enquire_link_interval` TLV                                              | **Does not exist** in v3.4 or v5.0. Local config only.                                                                                                                                                              |
| 8   | "The spec's typical 16–32 outstanding submits"                              | **Not in the spec.** The spec defines no window. Kannel's documented default is 10.                                                                                                                                 |
| 9   | `data_coding` `0x06` = UTF-16                                               | **`0x06` = Cyrillic (ISO-8859-5).** UCS-2 (`0x08`) is implemented as big-endian UTF-16.                                                                                                                             |
| 10  | "UDH overhead of 6 or 7 octets" → 153 septets                               | The **octet** overhead is 6 or 7, but the **septet** cost is 7 or 8 (48/7 → 7; 56/7 = 8). Hence 153 (8-bit ref) or **152** (16-bit ref).                                                                            |
| 11  | "The 153rd-septet gotcha is 2 leftover characters"                          | The real gotcha is **ESC / extension-char splitting across the segment boundary**, which is why production encoders cap at 152.                                                                                     |
| 12  | `github.com/makesense/smpp`                                                 | Not a real SMPP library. The real ones: `fiorix/go-smpp` (and `/v2`), `CodeMonkeyKevin/smpp34`.                                                                                                                     |
| 13  | "The Appendix B error code list"                                            | **Appendix B is the Delivery Receipt Format**, not an error code list. Error codes are in §5.1.3 Table 5-2. Appendix A = UNIX regex; Appendix C = Y2K conformance.                                                  |
| 14  | NPI `2` = ISDN                                                              | The v3.4 NPI table has **no value 2**. `NPI_ISDN = 0x02` is a cloudhopper library extension.                                                                                                                        |

### 12.2 The core depth-test facts

**`submit_sm_resp` ≠ delivery.** `command_status = ESME_ROK` means only "the SMSC accepted the PDU for onward delivery" — §2.5.1: the response tells the ESME _"whether the submitted message is valid (i.e. accepted by the SMSC for onward delivery) or invalid."_ Delivery is signalled **only** by a DLR. The two stages are:

1. **Submission ack** — `submit_sm_resp`, `command_status` + `message_id`. Answers "did the SMSC take it?"
2. **Delivery receipt** — `deliver_sm`, `message_state` TLV / `stat` text + `receipted_message_id`. Answers "what happened to it?"

**Bind direction.** All three binds are ESME-initiated. TX/RX/TRX governs what flows after. The only SMSC-initiated setup is `outbind`, and even then the ESME must still send `bind_receiver` to complete it. `outbind` has **no response PDU**.

**Three different status spaces.** `command_status` (header) is protocol/PDU-level, `0x00`–`0xFF` plus extension ranges. `message_state` (`0x0427`) is message-level, 1–8. `stat` text (Appendix B) is 7 chars, SMPP-suggested but vendor-specific in practice. `err` is 3 chars and **entirely network/SMSC-specific**.

**DLRs are matched by `message_id` / `receipted_message_id`, not by your internal ID.** The chain is `internal_id → smsc_message_id → receipted_message_id`. `user_message_reference` (`0x0204`) is the spec's end-to-end mechanism, but support is patchy.

**`sequence_number` is not a message identifier.** It correlates request↔response within a session, ranges `0x00000001`–`0x7FFFFFFF`, and resets on rebind. The top bit is reserved for the response flag, which is why the space is halved.

**The DLR address reversal.** In a DLR, `source_addr` = the original message's **destination**; `destination_addr` = the original message's **source**.

**`data_sm` is bidirectional; `submit_sm` / `deliver_sm` are not.** Per Table 2-1, `data_sm` and `data_sm_resp` are valid in all three bound states and may be issued by either side.

**`alert_notification` and `outbind` have no response PDU.** `0x80000102` and `0x8000000B` are reserved. Don't block waiting for them.

**`enquire_link` is symmetric and header-only.** Both sides may originate it in any bound state. Exactly 16 octets.

**`generic_nack` is for header-level errors only**, and its `sequence_number` may be NULL — so it can be uncorrelatable. Clients need an orphan-cleanup path.

**A failed bind response has an empty body.** On non-zero `command_status` the SMSC's `system_id` is not returned.

**Ignore unknown TLVs; don't error.** §3.3: _"If an Optional Parameter Tag is recognized but not expected for the particular SMPP operation, the optional parameter shall be ignored."_ A strict validator returning `ESME_ROPTPARNOTALLWD` is spec-violating.

**`more_messages_to_send` defaults to `1`, not `0`.** Inverted from what most people assume.

**`sm_length` counts octets.** A 160-character GSM-7 message is `sm_length = 140`; a 10-char message is `9`. Max 254; 255 is "not allowed". Beyond 254 octets use `message_payload` and set `sm_length = 0` — **never both at once**.

**The `esm_class` message-type bits mean different things in each direction.** ESME→SMSC: `0x04` = "contains ESME Delivery Acknowledgement". SMSC→ESME: `0x04` = "**SMSC Delivery Receipt**", `0x08` = SME Delivery Ack, `0x10` = SME Manual/User Ack, `0x20` = Intermediate Delivery Notification. Same bit, different meaning.

**UDH and SAR TLVs are mutually exclusive on GSM.** Choosing both silently breaks segmentation on some SMSCs.

**`ESME_RINVPASWD` / `ESME_RINVSYSID` are for malformed fields, not wrong credentials.** Wrong credentials should get `ESME_RBINDFAIL` (`0x0D`). Many SMSCs violate this; treat all three as terminal bind failures.

**`ESME_RX_P_APPN` (0x65) vs `ESME_RX_R_APPN` (0x66).** `0x65` = permanent problem with the **destination** → stop retrying this message **and all others queued to it**. `0x66` = problem with **this message only**. Getting it backwards causes a retry storm or a destination-wide blacklist.

**`interface_version` is one octet, and mandatory in `bind_transceiver`.** `0x34` = v3.4; `0x00`–`0x33` = v3.3 or earlier; v5.0 adds `0x50`. Added by the Issue 1.2 errata after being omitted from Issue 1.1.

**`address_range` is a UNIX regular expression**, not a prefix string. Max 41 octets. IPv6 not supported in v3.4.

**`submit_multi` is `0x00000021` (33)**, not in the `0x01`–`0x09` block. Table 2-1 calls it `submit_sm_multi`; Table 5-1 calls it `submit_multi`.

**`message_state` 0 (`SCHEDULED`) is a v5.0 addition.** v3.4 message centres return `ENROUTE` (1) for scheduled messages. A client that assumes 0 means "unknown" will misread a v5.0 SMSC.

**A DLR is never guaranteed.** `registered_delivery` is a _request_. Many routes never return DLRs, or the firewall drops them.

**Time format is 16 characters, not 17.** `"YYMMDDhhmmsstnnp"`. Field tables say "1 or 17" because of the NUL terminator. Relative time uses **`R`** as the orientation flag. Century pivot is `xx38`.

**Firewalls drop silently.** A firewall-blocked message still gets `ESME_ROK` and often no DLR. The only reliable signal is a **drop in DLR ratio per route**.

**10DLC throughput is a per-carrier MPS cap** that scales with your brand's trust score. An OTP volume spike can exhaust it and cause a P0 throttling incident.

**DLT scrubbing tolerance in India is essentially zero.** A trailing newline, a non-breaking space, or `Your otp` vs `Your OTP` causes a drop.

---

## 13. Quick Reference Card

```txt
┌─ HEADER (16 octets, big-endian) ──────────────────────────────────────┐
│ command_length (4) · command_id (4) · command_status (4) · seq (4)    │
│ Top bit of command_id set = response. seq range 1..0x7FFFFFFF.       │
└───────────────────────────────────────────────────────────────────────┘

┌─ BINDS ───────────────────────────────────────────────────────────────┐
│ bind_receiver    0x01 → BOUND_RX  (receive deliver_sm only)           │
│ bind_transmitter 0x02 → BOUND_TX  (send submit_sm only)               │
│ bind_transceiver 0x09 → BOUND_TRX  (both, one connection)             │
│ interface_version = 0x34 (1 octet, MANDATORY). ESME always initiates. │
│ outbind 0x0B = only SMSC-initiated PDU. NO response PDU.              │
│ Failed bind → bare 16-octet header, no system_id.                     │
└───────────────────────────────────────────────────────────────────────┘

┌─ DLR REQUEST (registered_delivery) ───────────────────────────────────┐
│ 0x01 = SMSC receipt on success OR failure   ← the canonical value     │
│ 0x02 = SMSC receipt on FAILURE ONLY  (not "SME receipt"!)             │
│ 0x04 = SME Delivery Ack · 0x08 = SME Manual Ack · 0x0C = both         │
│ 0x10 = intermediate notification (spec says "bit 5", matrix uses 4)  │
└───────────────────────────────────────────────────────────────────────┘

┌─ DLR DETECTION & STATE ───────────────────────────────────────────────┐
│ DLR arrives as deliver_sm with esm_class & 0x04                      │
│ message_state: 1 ENROUTE 2 DELIVERED 3 EXPIRED 4 DELETED              │
│                5 UNDELIVERABLE 6 ACCEPTED 7 UNKNOWN 8 REJECTED        │
│ stat (7 chars): DELIVRD EXPIRED DELETED UNDELIV ACCEPTD UNKNOWN       │
│                 REJECTD                                               │
│ err = 3 chars, NETWORK-SPECIFIC, NOT defined by the spec             │
│ Match by receipted_message_id (0x001E), never by address or seq      │
│ DLR addresses are REVERSED: src = original dest, dest = original src │
└───────────────────────────────────────────────────────────────────────┘

┌─ ENCODING ────────────────────────────────────────────────────────────┐
│ 0x00 GSM 7-bit (160 septets / 140 octets) · 0x04 8-bit (140 octets)   │
│ 0x08 UCS-2 (70 chars) · 0x06 = CYRILLIC, NOT UTF-16                  │
│ Extension chars (€ [ ] { } \ ^ ~ |) cost 2 septets                    │
│ sm_length counts OCTETS. 160 GSM-7 chars → sm_length = 140           │
└───────────────────────────────────────────────────────────────────────┘

┌─ CONCATENATION ───────────────────────────────────────────────────────┐
│ UDH 8-bit ref:  05 00 03 <ref:1> <total:1> <seq:1>  = 6 octets        │
│ UDH 16-bit ref: 06 08 04 <ref:2> <total:1> <seq:1>  = 7 octets        │
│ 7-bit usable: 153 septets (8-bit ref) / 152 (16-bit ref)             │
│   — because UDH costs 7 or 8 SEPTETS, not 6 or 7 octets              │
│ 8-bit: 134 octets · UCS-2: 67 chars                                  │
│ Production caps at 152 to avoid splitting ESC + extension char       │
│ UDH and SAR TLVs are MUTUALLY EXCLUSIVE on GSM                       │
└───────────────────────────────────────────────────────────────────────┘

┌─ THROUGHPUT ──────────────────────────────────────────────────────────┐
│ Max TPS = Window / RTT (Little's Law)                                │
│ Window 1 @ 200 ms RTT = 5 TPS. Kannel default window = 10.           │
│ No window is defined in the spec — it is SMSC-provisioned.           │
│ 0x58 ESME_RTHROTTLED → AIMD backoff. 0x14 queue full. 0x08 syserr.   │
└───────────────────────────────────────────────────────────────────────┘

┌─ KEY ERROR CODES ─────────────────────────────────────────────────────┐
│ 0x00 ESME_ROK · 0x01 RINVMSGLEN · 0x02 RINVCMDLEN · 0x03 RINVCMDID   │
│ 0x04 RINVBNDSTS · 0x05 RALYBND · 0x08 RSYSERR · 0x0A RINVSRCADR      │
│ 0x0B RINVDSTADR · 0x0C RINVMSGID · 0x0D RBINDFAIL · 0x0E RINVPASWD   │
│ 0x0F RINVSYSID · 0x14 RMSGQFUL · 0x43 RINVESMCLASS · 0x45 RSUBMITFAIL│
│ 0x58 RTHROTTLED (88) · 0x64/0x65/0x66 RX_T/P/R_APPN                  │
│ 0xC0–0xC4 TLV errors · 0xFE RDELIVERYFAILURE · 0xFF RUNKNOWNERR      │
│ Retryable: 0x08 0x14 0x58 0x64. Everything else: fix, don't retry.    │
└───────────────────────────────────────────────────────────────────────┘
```

---

## 14. Self-Check

Before an interview, you should be able to answer all of these out loud, without notes:

- [ ] I can draw the two-stage model (submit ack vs DLR) and say why `ESME_ROK` is not delivery.
- [ ] I can name the three bind types, the state each produces, and which PDUs are legal in each.
- [ ] I can state the 16-octet header and explain why `sequence_number` tops out at `0x7FFFFFFF`.
- [ ] I can explain `registered_delivery` bit-fields and why `0x02` is not "SME receipt".
- [ ] I can detect a DLR (`esm_class & 0x04`) and parse both the TLV and Appendix B text forms.
- [ ] I can explain the DLR address reversal and why you match on `receipted_message_id`.
- [ ] I can derive 160 septets from 140 octets, and 153 from a 6-octet UDH.
- [ ] I can explain why production encoders cap 7-bit segments at 152, not 153.
- [ ] I can explain why `data_coding = 0x06` produces mojibake Cyrillic.
- [ ] I can apply Little's Law to explain a 5 TPS ceiling on a 200 ms link.
- [ ] I can distinguish `0x65` (poison the destination) from `0x66` (poison this message).
- [ ] I can explain why a firewall drop is invisible and what metric catches it.
- [ ] I can describe why DLT scrubbing needs a subsystem, not a config flag.
- [ ] I can list the v3.4 vs v5.0 differences that matter (`registered_delivery` `0x03`, `SCHEDULED` = 0, `SKIPPED` = 9, the `0xC0`–`0xC4` renames, `interface_version` `0x50`).

---

## Sources

**Primary specification (authoritative — all values on this page were read from it):**

- [SMPP v3.4 Protocol Specification, Issue 1.2, 12-Oct-1999 (PDF, 169 pp)](https://seven.io/documents/SMPP_v3.4.pdf)
- [SMPP v3.4 Specification (mirror)](https://sms-pub.s3.eu-central-1.amazonaws.com/frontend/integration/file/smpp.3.4.pdf)
- [SMPP v5.0 Specification (SMS Forum, 263 pp)](https://smpp.org/SMPP_v5.pdf)
- [SMPP v3.4 GSM/UMTS Implementation Guide v1.0](http://opensmpp.org/specs/smppv34_gsmumts_ig_v10.pdf)
- [opensmpp.org — specifications index](http://opensmpp.org/specifications.html)

**smpp.org reference pages:**

- [SMPP Delivery Receipt Format](https://smpp.org/smpp-delivery-receipt.html) — `message_state` table, DLR TLVs, GSM MAP `err` conventions
- [SMPP Error Codes](https://smpp.org/smpp-error-codes.html) — expanded meanings for every `command_status`
- [SMPP Testing and Development](https://smpp.org/smpp-testing-development.html) — TLV examples

**Encoding:**

- [GSM 03.38 / 3GPP TS 23.038 — Wikipedia](https://en.wikipedia.org/wiki/GSM_03.38) — septet packing, extension table, padding rules, shift tables

**Implementation references (source code, verified):**

- [fiorix/go-smpp — transmitter.go](https://github.com/fiorix/go-smpp/blob/main/smpp/transmitter.go) — window enforcement, `SubmitLongMsg`, 152/132 caps
- [fiorix/go-smpp — pdu/header.go](https://github.com/fiorix/go-smpp/blob/main/smpp/pdu/header.go) — 16-octet header, `Key()` correlation
- [fiorix/go-smpp — pdu/pdutlv/tlv_types.go](https://github.com/fiorix/go-smpp/blob/main/smpp/pdu/pdutlv/tlv_types.go) — TLV tag constants
- [fiorix/go-smpp — pdu/pdufield/receipt.go](https://github.com/fiorix/go-smpp/blob/main/smpp/pdu/pdufield/receipt.go) — Appendix B DLR parser
- [python-smpplib — gsm.py](https://github.com/python-smpplib/python-smpplib/blob/master/smpplib/gsm.py) — `make_parts`, encoding table, UDH
- [cloudhopper-smpp — SmppConstants.java](https://github.com/twitter-archive/cloudhopper-smpp/blob/master/src/main/java/com/cloudhopper/smpp/SmppConstants.java) — `esm_class` / `registered_delivery` masks, bit-4 erratum note
- [cloudhopper-smpp issue #100 — 7-bit UDH septet boundary padding](https://github.com/twitter-archive/cloudhopper-smpp/issues/100)

**Gateway software:**

- [Kannel 1.4.5 User's Guide](https://kannel.org/download/1.4.5/userguide-1.4.5/userguide.html) — `max-pending-submits` (10), `enquire-link-interval` (30 s), `reconnect-delay` (10 s)
- [Jasmin SMS Gateway — architecture](https://docs.jasminsms.com/en/latest/architecture)
- [Jasmin — messaging flows / SMPPClientManagerPB](https://docs.jasminsms.com/en/latest/messaging)

**Operations and compliance:**

- [TRAI — Advice to Senders](http://trai.gov.in/advice-to-senders) — header and content template registration
- [TRAI DLT regulations (Exotel)](https://docs.exotel.com/messaging-apis/trai-regulations-on-commercial-communications-dlt-portal-sms-in-india)
- [The Campaign Registry (A2P 10DLC)](https://www.campaignregistry.com/)
- [A2P 10DLC throughput limits (Vonage)](https://help.nexmo.com/hc/en-us/articles/4406782736532-Throughput-Limits-for-A2P-10-DLC-Numbers)
- [Grey route SMS fraud explained](https://hayo.net/resource-centre/what-Is-grey-route-sms)
- [A2P SMS gateway + SMS firewall guide](https://hayo.net/resource-centre/a2p-sms-gateway-sms-firewall-guide)

---

## Related pages

- [Messaging & Event-Driven Architecture](./README.md) — queues, Kafka vs RabbitMQ, DLQs
- [Dead Letter Queues](./dead-letter-queues.md) — retry classification and re-drive
- [Telecom Messaging Interview Prep](../12-interview-prep/telecom-messaging-interview-prep.md) — the full Q&A drill for this role
- [Idempotency Keys](../09-design-patterns/idempotency-keys.md) — dedup for at-least-once DLR delivery
- [Exponential Backoff & Jitter](../09-design-patterns/exponential-backoff.md) — throttling response
- [Circuit Breakers](../09-design-patterns/circuit-breakers.md) — per-route failure isolation
