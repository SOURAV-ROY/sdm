---
title: Circuit Breakers
related:
  - design-patterns/design-patterns-in-system-design
  - design-patterns/event-sourcing
  - design-patterns/exponential-backoff
  - design-patterns/idempotency-keys
  - design-patterns/README
---

# Circuit Breakers (Preventing Cascading Failures)

<DifficultyBadge level="advanced" />

In a microservices architecture, services constantly call other services over the internal network.
Service A calls Service B, which calls Service C.

If **Service C completely crashes**, Service B will sit there actively waiting for a response until it eventually times out. If thousands of requests are coming in simultaneously, Service B will quickly run out of threads and memory just waiting on the dead Service C. Consequently, Service B crashes under the pileup. Then Service A crashes.
This is known as a **Cascading Failure**, and it can absolutely take down your entire company's infrastructure in seconds.

To forcefully prevent this, engineers use the **Circuit Breaker Pattern** (named perfectly after the electrical safety switches in your house's breaker box).

---

## 1. How Circuit Breakers Work

When Service A calls Service B, it doesn't call it directly over the network. It calls it _through_ a Circuit Breaker wrapper.
The Circuit Breaker actively monitors for failures and operates in 3 distinct states:

- 🟢 **CLOSED**: Everything is thoroughly normal. The electricity (data traffic) flows freely.
- 🔴 **OPEN**: The breaker has "tripped" because it statistically noticed Service B failed too many times in a row. It instantly blocks all new requests and returns a predetermined error immediately (Fast-Fail), securely saving Service A from waiting and crashing.
- 🟡 **HALF-OPEN**: After a strict timeout period, the breaker carefully lets _a few_ requests through to test if Service B has biologically recovered. If they succeed, it organically goes back to CLOSED. If they fail, it trips immediately back to OPEN.

---

## 2. Architecture Diagram (Circuit Breaker States)

Here is how the State Machine logically transitions to mechanically protect the primary service.

```mermaid
stateDiagram-v2
    [*] --> CLOSED

    CLOSED --> OPEN : Threshold Exceeded (e.g., 5 consecutive failures)

    OPEN --> HALF_OPEN : Timeout Expires (e.g., waiting 30 seconds)

    HALF_OPEN --> CLOSED : Test Requests Succeed! (System is healthy)
    HALF_OPEN --> OPEN : Test Requests Fail! (System is still broken)
```

```mermaid
sequenceDiagram
    participant API as User API
    participant CB as Circuit Breaker
    participant MS as Unstable Microservice

    Note over API,MS: State: 🟢 CLOSED (Normal Flow)
    API->>CB: GET /data
    CB->>MS: GET /data
    MS-->>CB: 500 Internal Error!
    CB-->>API: Error

    Note over API,MS: State: 🔴 OPEN (Tripped after 5 failures)
    API->>CB: GET /data
    CB-->>API: ❌ Fast Fail (Breaker says NO, network call is CANCELLED)

    Note over API,MS: State: 🟡 HALF-OPEN (Testing recovery)
    API->>CB: GET /data
    CB->>MS: ⚠️ Test Request: GET /data
    MS-->>CB: 200 OK
    Note over API,MS: Breaker sees success. Resets to 🟢 CLOSED.
    CB-->>API: 200 OK
```

---

## 3. Architectural Code Example

Here is a highly readable Node.js implementation of a basic mathematically sound Circuit Breaker wrapping an unstable, external API call.

```javascript
const axios = require("axios");

class CircuitBreaker {
  constructor(failureThreshold, recoveryTimeout) {
    this.failureThreshold = failureThreshold; // e.g., 3 failures trips the breaker
    this.recoveryTimeout = recoveryTimeout; // e.g., Wait 10 seconds before trying again

    this.state = "CLOSED"; // 🟢 CLOSED | 🔴 OPEN | 🟡 HALF-OPEN
    this.failureCount = 0;
    this.nextAttemptTime = null;
  }

  async fire(requestFunction) {
    // 1. If OPEN, check if it's legally time to test if the service is back online
    if (this.state === "OPEN") {
      if (Date.now() > this.nextAttemptTime) {
        console.log("🟡 Breaker is HALF-OPEN. Testing the waters...");
        this.state = "HALF-OPEN";
      } else {
        // Fast-Fail! Do NOT legally make the network request.
        throw new Error(
          "🔴 Circuit Breaker is OPEN. Fast-failing the request to seamlessly protect the system."
        );
      }
    }

    // 2. Try physically executing the actual network request
    try {
      const response = await requestFunction();
      return this.onSuccess(response); // If it works, trigger success
    } catch (error) {
      return this.onFailure(error); // If it crashes, trigger failure
    }
  }

  onSuccess(response) {
    if (this.state === "HALF-OPEN") {
      console.log(
        "🟢 Test succeeded! Service is fully healthy. Closing the breaker."
      );
      this.state = "CLOSED";
    }
    this.failureCount = 0; // Reset failures perfectly on success
    return response;
  }

  onFailure(error) {
    this.failureCount += 1;
    console.log(`⚠️ Failure safely logged. Count: ${this.failureCount}`);

    // If we were testing in HALF-OPEN, or we just organically hit our max failures in CLOSED
    if (
      this.state === "HALF-OPEN" ||
      this.failureCount >= this.failureThreshold
    ) {
      console.log(
        "🔴 CRITICAL FAILURE LIMIT REACHED. Tripping Circuit Breaker securely to OPEN!"
      );
      this.state = "OPEN";
      this.nextAttemptTime = Date.now() + this.recoveryTimeout;
    }

    throw error;
  }
}

// ============================================
// HOW TO USE IT IN AN API
// ============================================
const express = require("express");
const app = express();

// Create a breaker that trips after precisely 3 failures and strategically waits 10,000ms (10s) to retry
const paymentBreaker = new CircuitBreaker(3, 10000);

app.get("/api/checkout", async (req, res) => {
  try {
    // Wrap the notoriously unreliable 3rd-party network call inside our protective Circuit Breaker!
    const result = await paymentBreaker.fire(() =>
      axios.get("http://unstable-payment-gateway.com/charge")
    );

    res.json({ message: "Checkout completed successfully", data: result.data });
  } catch (error) {
    // Instead of bleeding threads waiting 30 seconds for a timeout, the user instantly gets this error
    // if the breaker is OPEN, heavily protecting our server's CPU and RAM resources.
    res.status(503).json({
      error: "Checkout physically unavailable. Please try again later.",
    });
  }
});

app.listen(8080, () => console.log("Protected API running securely..."));
```

---

## 4. Key Takeaways & Real World Use

1. **"Fast Failing" is Scientifically Better**: It is vastly superior to dynamically tell a user "Sorry, service unavailable" immediately, rather than making them stare at a frustrating loading spinner for 60 seconds while your backend threads mathematically bleed out and crash the entire system completely.
2. **Fallback Mechanisms**: In a strictly real-world enterprise app, if the Circuit Breaker actively trips to `OPEN`, you usually algorithmically provide a "Fallback" response instead of just throwing a hard error. For example, if the Netflix "Recommendations Service" functionally crashes (Breaker Opens), Netflix doesn't show you a 500 Error; it mathematically triggers a Fallback routing pattern to just instantly show you a hardcoded generic list of "Top 10 Global Movies" so you logically can still organically use the app!
3. **Production Libraries**: You usually definitively do not write this class structurally from scratch. In deeply enterprise Node.js environments, teams use the famously reliable `Opossum` library. In robust Java/Spring configurations, they actively rely on `Resilience4j` (formerly Netflix Hystrix).
