import { describe, it, expect } from "vitest";
import { MessageQueueSimulator } from "../../.vitepress/theme/composables/useMQ";

describe("useMQ composable (MessageQueueSimulator)", () => {
  it("routes messages to partitions using order_id % numPartitions", () => {
    const mq = new MessageQueueSimulator(3);

    const m0 = mq.produce(3, "payload0"); // 3 % 3 = 0
    const m1 = mq.produce(4, "payload1"); // 4 % 3 = 1
    const m2 = mq.produce(5, "payload2"); // 5 % 3 = 2
    const m3 = mq.produce(6, "payload3"); // 6 % 3 = 0

    expect(m0.partition).toBe(0);
    expect(m0.offset).toBe(0);

    expect(m1.partition).toBe(1);
    expect(m1.offset).toBe(0);

    expect(m2.partition).toBe(2);
    expect(m2.offset).toBe(0);

    expect(m3.partition).toBe(0);
    expect(m3.offset).toBe(1); // second msg in partition 0
  });

  it("consumes messages sequentially and advances consumer offset", () => {
    const mq = new MessageQueueSimulator(3);
    mq.produce(3, "PaymentSuccess");

    expect(mq.getConsumerLag("payment-svc")).toBe(1);

    const res = mq.consumeNext("payment-svc", 0);
    expect(res.action).toBe("consumed");
    expect(res.message?.orderId).toBe(3);
    expect(mq.getConsumerLag("payment-svc")).toBe(0);

    // Consuming again when caught up returns lag-zero
    const emptyRes = mq.consumeNext("payment-svc", 0);
    expect(emptyRes.action).toBe("lag-zero");
  });

  it("routes poison pill messages to DLQ after 3 retries", () => {
    const mq = new MessageQueueSimulator(3, 3);
    mq.produce(3, "PaymentFail"); // Partition 0

    // Retry 1
    mq.consumeNext("payment-svc", 0);
    expect(mq.dlq.length).toBe(0);

    // Retry 2
    mq.consumeNext("payment-svc", 0);
    expect(mq.dlq.length).toBe(0);

    // Retry 3 -> moves to DLQ and unblocks partition
    const res = mq.consumeNext("payment-svc", 0);
    expect(res.action).toBe("dlq");
    expect(mq.dlq.length).toBe(1);
    expect(mq.dlq[0].payload).toBe("PaymentFail");
  });

  it("replays partition from offset 0", () => {
    const mq = new MessageQueueSimulator(3);
    mq.produce(3, "msg1"); // Part 0
    mq.produce(6, "msg2"); // Part 0

    mq.consumeNext("payment-svc", 0);
    mq.consumeNext("payment-svc", 0);
    expect(mq.getConsumerLag("payment-svc")).toBe(0);

    // Replay from offset 0
    mq.replayFromOffset("payment-svc", 0, 0);
    expect(mq.getConsumerLag("payment-svc")).toBe(2);

    // Can re-consume
    const res = mq.consumeNext("payment-svc", 0);
    expect(res.message?.offset).toBe(0);
  });

  it("resets all queues, DLQ, and offsets", () => {
    const mq = new MessageQueueSimulator(3);
    mq.produce(3, "PaymentFail");
    mq.resetAll();

    expect(mq.partitions.get(0)?.length).toBe(0);
    expect(mq.dlq.length).toBe(0);
    expect(mq.getConsumerLag("payment-svc")).toBe(0);
  });
});
