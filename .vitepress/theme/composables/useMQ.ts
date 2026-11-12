/**
 * useMQ — Pure-logic algorithms for the Message Queue Visualizer (Task 2.2.6).
 *
 * Implements:
 *   • Partition routing by entity key (order_id % numPartitions)
 *   • Ordered, immutable append-only commit log with discrete offsets
 *   • Independent consumer groups with consumer lag tracking
 *   • Poison pill failure & Dead Letter Queue (DLQ) routing after max retries
 *   • Offset rewind / Replay from offset 0
 */

export interface MQMessage {
  id: string;
  key: string;
  orderId: number;
  payload: string;
  partition: number;
  offset: number;
  status: "queued" | "consumed" | "failed" | "dlq";
  retryCount: number;
}

export interface ConsumerGroup {
  id: string;
  name: string;
  color: string;
  offsets: Record<number, number>; // partition -> committed offset
}

export class MessageQueueSimulator {
  numPartitions: number;
  partitions: Map<number, MQMessage[]>;
  dlq: MQMessage[];
  consumerGroups: ConsumerGroup[];
  maxRetries: number;
  private idSeq: number;

  constructor(numPartitions = 3, maxRetries = 3) {
    this.numPartitions = numPartitions;
    this.maxRetries = maxRetries;
    this.partitions = new Map();
    for (let i = 0; i < numPartitions; i++) {
      this.partitions.set(i, []);
    }
    this.dlq = [];
    this.idSeq = 0;

    // Default 2 independent consumer groups matching course text
    this.consumerGroups = [
      {
        id: "payment-svc",
        name: "Payment Service",
        color: "#10b981", // Emerald
        offsets: { 0: 0, 1: 0, 2: 0 },
      },
      {
        id: "email-svc",
        name: "Email Service",
        color: "#3b82f6", // Blue
        offsets: { 0: 0, 1: 0, 2: 0 },
      },
    ];
  }

  getPartitionKey(orderId: number): number {
    return Math.abs(orderId) % this.numPartitions;
  }

  produce(orderId: number, payload: string): MQMessage {
    this.idSeq++;
    const partition = this.getPartitionKey(orderId);
    const log = this.partitions.get(partition)!;
    const offset = log.length;

    const message: MQMessage = {
      id: `msg-${this.idSeq}`,
      key: `order_${orderId}`,
      orderId,
      payload,
      partition,
      offset,
      status: "queued",
      retryCount: 0,
    };

    log.push(message);
    return message;
  }

  consumeNext(
    groupId: string,
    partition: number
  ): {
    message: MQMessage | null;
    action: "consumed" | "dlq" | "lag-zero";
  } {
    const cg = this.consumerGroups.find((g) => g.id === groupId);
    if (!cg) throw new Error(`Consumer group ${groupId} not found`);

    const log = this.partitions.get(partition);
    if (!log) throw new Error(`Partition ${partition} not found`);

    const currentOffset = cg.offsets[partition] ?? 0;
    if (currentOffset >= log.length) {
      return { message: null, action: "lag-zero" };
    }

    const msg = log[currentOffset];

    // Check for simulated poison pill failure (e.g. invalid orders)
    if (
      msg.payload.toLowerCase().includes("fail") ||
      msg.payload.toLowerCase().includes("error")
    ) {
      msg.retryCount++;
      if (msg.retryCount >= this.maxRetries) {
        // Exceeded retries -> route to Dead Letter Queue
        msg.status = "dlq";
        this.dlq.push({ ...msg });
        // Advance offset so main queue is not blocked
        cg.offsets[partition] = currentOffset + 1;
        return { message: msg, action: "dlq" };
      }
      msg.status = "failed";
      return { message: msg, action: "dlq" };
    }

    msg.status = "consumed";
    cg.offsets[partition] = currentOffset + 1;
    return { message: msg, action: "consumed" };
  }

  replayFromOffset(groupId: string, partition: number, targetOffset = 0): void {
    const cg = this.consumerGroups.find((g) => g.id === groupId);
    if (!cg) throw new Error(`Consumer group ${groupId} not found`);

    const log = this.partitions.get(partition);
    const maxOffset = log ? log.length : 0;
    cg.offsets[partition] = Math.max(0, Math.min(targetOffset, maxOffset));
  }

  getConsumerLag(groupId: string): number {
    const cg = this.consumerGroups.find((g) => g.id === groupId);
    if (!cg) return 0;

    let totalLag = 0;
    for (let p = 0; p < this.numPartitions; p++) {
      const logLen = this.partitions.get(p)?.length ?? 0;
      const currentOffset = cg.offsets[p] ?? 0;
      totalLag += Math.max(0, logLen - currentOffset);
    }
    return totalLag;
  }

  resetAll(): void {
    this.partitions.clear();
    for (let i = 0; i < this.numPartitions; i++) {
      this.partitions.set(i, []);
    }
    this.dlq = [];
    this.idSeq = 0;
    this.consumerGroups.forEach((cg) => {
      cg.offsets = { 0: 0, 1: 0, 2: 0 };
    });
  }
}
