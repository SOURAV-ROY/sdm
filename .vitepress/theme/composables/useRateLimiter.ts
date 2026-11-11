/**
 * useRateLimiter — Pure-logic algorithms for the Rate Limiter Demo (Task 2.2.3).
 *
 * Implements the 4 canonical rate limiting algorithms:
 *   1. Token Bucket (allows bursts up to capacity, refills at constant rate)
 *   2. Leaky Bucket (smooths traffic to constant egress rate)
 *   3. Fixed Window Counter (resets counter at discrete window boundaries)
 *   4. Sliding Window (evaluates traffic over a continuous rolling window)
 */

export type RateLimiterAlgorithm =
  | "token-bucket"
  | "leaky-bucket"
  | "fixed-window"
  | "sliding-window";

export interface RateLimitResult {
  allowed: boolean;
  statusCode: 200 | 429;
  remaining: number;
  reason: string;
}

/**
 * 1. Token Bucket logic
 */
export function evaluateTokenBucket(
  currentTokens: number,
  capacity: number,
  refillRatePerSec: number,
  elapsedMs: number,
  cost = 1
): { newTokens: number; result: RateLimitResult } {
  const refilled = Math.min(
    capacity,
    currentTokens + (elapsedMs / 1000) * refillRatePerSec
  );

  if (refilled >= cost) {
    const remaining = refilled - cost;
    return {
      newTokens: remaining,
      result: {
        allowed: true,
        statusCode: 200,
        remaining: Math.floor(remaining),
        reason: `Consumed ${cost} token(s). Remaining: ${Math.floor(remaining)}/${capacity}`,
      },
    };
  }

  return {
    newTokens: refilled,
    result: {
      allowed: false,
      statusCode: 429,
      remaining: Math.floor(refilled),
      reason: `Rate limit exceeded. Bucket empty (${refilled.toFixed(1)}/${capacity} tokens).`,
    },
  };
}

/**
 * 2. Leaky Bucket logic
 */
export function evaluateLeakyBucket(
  currentWater: number,
  capacity: number,
  leakRatePerSec: number,
  elapsedMs: number,
  cost = 1
): { newWater: number; result: RateLimitResult } {
  const leaked = Math.max(
    0,
    currentWater - (elapsedMs / 1000) * leakRatePerSec
  );

  if (leaked + cost <= capacity) {
    const updated = leaked + cost;
    return {
      newWater: updated,
      result: {
        allowed: true,
        statusCode: 200,
        remaining: Math.max(0, Math.floor(capacity - updated)),
        reason: `Enqueued into leaky bucket (${Math.ceil(updated)}/${capacity} capacity).`,
      },
    };
  }

  return {
    newWater: leaked,
    result: {
      allowed: false,
      statusCode: 429,
      remaining: 0,
      reason: `Bucket overflow (${leaked.toFixed(1)}/${capacity}). Request dropped.`,
    },
  };
}

/**
 * 3. Fixed Window Counter logic
 */
export function evaluateFixedWindow(
  windowStartTime: number,
  currentCount: number,
  limit: number,
  windowSizeMs: number,
  currentTime: number,
  cost = 1
): { newWindowStart: number; newCount: number; result: RateLimitResult } {
  let start = windowStartTime;
  let count = currentCount;

  if (currentTime >= start + windowSizeMs) {
    // Window expired, reset counter
    start = currentTime;
    count = 0;
  }

  if (count + cost <= limit) {
    count += cost;
    return {
      newWindowStart: start,
      newCount: count,
      result: {
        allowed: true,
        statusCode: 200,
        remaining: limit - count,
        reason: `Window count: ${count}/${limit}. Allowed.`,
      },
    };
  }

  return {
    newWindowStart: start,
    newCount: count,
    result: {
      allowed: false,
      statusCode: 429,
      remaining: 0,
      reason: `Fixed window limit reached (${count}/${limit}). Resets in ${Math.ceil(
        (start + windowSizeMs - currentTime) / 1000
      )}s.`,
    },
  };
}

/**
 * 4. Sliding Window Log logic
 */
export function evaluateSlidingWindow(
  timestamps: number[],
  limit: number,
  windowSizeMs: number,
  currentTime: number
): { newTimestamps: number[]; result: RateLimitResult } {
  // Evict timestamps outside the rolling window
  const windowStart = currentTime - windowSizeMs;
  const valid = timestamps.filter((t) => t > windowStart);

  if (valid.length < limit) {
    valid.push(currentTime);
    return {
      newTimestamps: valid,
      result: {
        allowed: true,
        statusCode: 200,
        remaining: limit - valid.length,
        reason: `Sliding window: ${valid.length}/${limit} requests in rolling ${windowSizeMs / 1000}s.`,
      },
    };
  }

  return {
    newTimestamps: valid,
    result: {
      allowed: false,
      statusCode: 429,
      remaining: 0,
      reason: `Sliding window quota full (${valid.length}/${limit}). Wait for oldest request to roll off.`,
    },
  };
}
