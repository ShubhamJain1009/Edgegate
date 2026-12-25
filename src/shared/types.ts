export type RateLimitAlgorithm = 'token_bucket' | 'sliding_window' | 'fixed_window';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type PacketOutcome =
  | 'ALLOWED_200'
  | 'RATE_LIMITED_429'
  | 'CIRCUIT_OPEN_503'
  | 'DOWNSTREAM_ERROR_500';

export interface GatewayConfig {
  algorithm: RateLimitAlgorithm;
  /** Token Bucket capacity or Window request limit */
  limit: number;
  /** Token Bucket refill tokens/sec */
  refillPerSec: number;
  /** Window size in seconds for Sliding/Fixed Window */
  windowSec: number;
  /** Consecutive failures before Circuit Breaker trips OPEN */
  failureThreshold: number;
  /** Seconds Circuit Breaker stays OPEN before entering HALF_OPEN */
  cooldownSec: number;
  /** Simulated downstream failure mode */
  downstreamHealthy: boolean;
  /** Simulated downstream latency in ms */
  downstreamLatencyMs: number;
}

export interface PacketEvent {
  id: string;
  ts: number;
  clientKey: string;
  outcome: PacketOutcome;
  statusCode: 200 | 429 | 503 | 500;
  algorithm: RateLimitAlgorithm;
  remainingQuota: number;
  circuitState: CircuitState;
  latencyMs: number;
  detail: string;
}

export interface GatewayTelemetry {
  config: GatewayConfig;
  circuit: {
    state: CircuitState;
    consecutiveFailures: number;
    openUntilTs: number | null;
    halfOpenSuccesses: number;
  };
  limiterSnapshot: {
    remaining: number;
    limit: number;
    usedInWindow: number;
  };
  totals: {
    allowed200: number;
    throttled429: number;
    shortCircuited503: number;
    downstream500: number;
  };
  recentPackets: PacketEvent[];
}
