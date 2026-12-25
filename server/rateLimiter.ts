import type { RateLimitAlgorithm } from '../src/shared/types.ts';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  limit: number;
  usedInWindow: number;
  retryAfterMs: number;
  detail: string;
}

interface TokenBucketState {
  tokens: number;
  lastRefillTs: number;
}

interface FixedWindowState {
  windowStartMs: number;
  count: number;
}

/**
 * Multi-algorithm Rate Limiter supporting Token Bucket, Sliding Window Log,
 * and Fixed Window Counter per clientKey.
 */
export class MultiRateLimiter {
  private buckets = new Map<string, TokenBucketState>();
  private slidingLogs = new Map<string, number[]>();
  private fixedWindows = new Map<string, FixedWindowState>();

  reset() {
    this.buckets.clear();
    this.slidingLogs.clear();
    this.fixedWindows.clear();
  }

  inspect(
    clientKey: string,
    algorithm: RateLimitAlgorithm,
    limit: number,
    refillPerSec: number,
    windowSec: number
  ): { remaining: number; limit: number; usedInWindow: number } {
    const now = Date.now();
    if (algorithm === 'token_bucket') {
      const state = this.buckets.get(clientKey);
      if (!state) return { remaining: limit, limit, usedInWindow: 0 };
      const elapsedSec = (now - state.lastRefillTs) / 1000;
      const tokens = Math.min(limit, state.tokens + elapsedSec * refillPerSec);
      const rem = Math.floor(tokens);
      return { remaining: rem, limit, usedInWindow: Math.max(0, limit - rem) };
    }

    if (algorithm === 'sliding_window') {
      const windowMs = windowSec * 1000;
      const log = (this.slidingLogs.get(clientKey) ?? []).filter(
        (ts) => now - ts < windowMs
      );
      return {
        remaining: Math.max(0, limit - log.length),
        limit,
        usedInWindow: log.length,
      };
    }

    const windowMs = windowSec * 1000;
    const bucket = this.fixedWindows.get(clientKey);
    if (!bucket || now - bucket.windowStartMs >= windowMs) {
      return { remaining: limit, limit, usedInWindow: 0 };
    }
    return {
      remaining: Math.max(0, limit - bucket.count),
      limit,
      usedInWindow: bucket.count,
    };
  }

  evaluate(
    clientKey: string,
    algorithm: RateLimitAlgorithm,
    limit: number,
    refillPerSec: number,
    windowSec: number
  ): RateLimitDecision {
    const now = Date.now();

    if (algorithm === 'token_bucket') {
      let state = this.buckets.get(clientKey);
      if (!state) {
        state = { tokens: limit, lastRefillTs: now };
        this.buckets.set(clientKey, state);
      }

      const elapsedSec = Math.max(0, (now - state.lastRefillTs) / 1000);
      state.tokens = Math.min(limit, state.tokens + elapsedSec * refillPerSec);
      state.lastRefillTs = now;

      if (state.tokens >= 1) {
        state.tokens -= 1;
        const rem = Math.floor(state.tokens);
        return {
          allowed: true,
          remaining: rem,
          limit,
          usedInWindow: limit - rem,
          retryAfterMs: 0,
          detail: `Token Bucket: consumed 1 token (${state.tokens.toFixed(1)}/${limit} left)`,
        };
      }

      const retryAfterMs = Math.ceil(((1 - state.tokens) / Math.max(0.1, refillPerSec)) * 1000);
      return {
        allowed: false,
        remaining: 0,
        limit,
        usedInWindow: limit,
        retryAfterMs,
        detail: `Token Bucket empty: retry after ${retryAfterMs}ms`,
      };
    }

    if (algorithm === 'sliding_window') {
      const windowMs = windowSec * 1000;
      const log = (this.slidingLogs.get(clientKey) ?? []).filter(
        (ts) => now - ts < windowMs
      );

      if (log.length < limit) {
        log.push(now);
        this.slidingLogs.set(clientKey, log);
        return {
          allowed: true,
          remaining: limit - log.length,
          limit,
          usedInWindow: log.length,
          retryAfterMs: 0,
          detail: `Sliding Window: ${log.length}/${limit} requests in last ${windowSec}s`,
        };
      }

      this.slidingLogs.set(clientKey, log);
      const oldest = log[0] ?? now;
      const retryAfterMs = Math.max(50, windowMs - (now - oldest));
      return {
        allowed: false,
        remaining: 0,
        limit,
        usedInWindow: log.length,
        retryAfterMs,
        detail: `Sliding Window full (${limit}/${limit} in ${windowSec}s)`,
      };
    }

    // Fixed Window Counter
    const windowMs = windowSec * 1000;
    let bucket = this.fixedWindows.get(clientKey);
    if (!bucket || now - bucket.windowStartMs >= windowMs) {
      bucket = { windowStartMs: now, count: 0 };
      this.fixedWindows.set(clientKey, bucket);
    }

    if (bucket.count < limit) {
      bucket.count += 1;
      return {
        allowed: true,
        remaining: limit - bucket.count,
        limit,
        usedInWindow: bucket.count,
        retryAfterMs: 0,
        detail: `Fixed Window: ${bucket.count}/${limit} in current ${windowSec}s bucket`,
      };
    }

    const retryAfterMs = Math.max(50, windowMs - (now - bucket.windowStartMs));
    return {
      allowed: false,
      remaining: 0,
      limit,
      usedInWindow: bucket.count,
      retryAfterMs,
      detail: `Fixed Window exhausted (${limit}/${limit}); resets in ${retryAfterMs}ms`,
    };
  }
}
