import type { CircuitState } from '../src/shared/types.ts';

/**
 * 3-State Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN) protecting downstream services
 * from cascading failures and allowing safe probe recovery.
 */
export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private consecutiveFailures = 0;
  private openUntilTs: number | null = null;
  private halfOpenSuccesses = 0;

  reset() {
    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.openUntilTs = null;
    this.halfOpenSuccesses = 0;
  }

  getSnapshot(cooldownSec: number): {
    state: CircuitState;
    consecutiveFailures: number;
    openUntilTs: number | null;
    halfOpenSuccesses: number;
  } {
    this.maybeTransitionToHalfOpen();
    void cooldownSec;
    return {
      state: this.state,
      consecutiveFailures: this.consecutiveFailures,
      openUntilTs: this.openUntilTs,
      halfOpenSuccesses: this.halfOpenSuccesses,
    };
  }

  private maybeTransitionToHalfOpen() {
    if (
      this.state === 'OPEN' &&
      this.openUntilTs !== null &&
      Date.now() >= this.openUntilTs
    ) {
      this.state = 'HALF_OPEN';
      this.openUntilTs = null;
      this.halfOpenSuccesses = 0;
    }
  }

  canExecute(): { allowed: boolean; state: CircuitState; reason: string } {
    this.maybeTransitionToHalfOpen();
    if (this.state === 'OPEN') {
      const waitMs = Math.max(0, (this.openUntilTs ?? Date.now()) - Date.now());
      return {
        allowed: false,
        state: 'OPEN',
        reason: `Circuit OPEN: failing fast without hitting downstream (${Math.ceil(
          waitMs / 1000
        )}s left)`,
      };
    }

    if (this.state === 'HALF_OPEN') {
      return {
        allowed: true,
        state: 'HALF_OPEN',
        reason: 'Circuit HALF_OPEN: allowing recovery probe request',
      };
    }

    return {
      allowed: true,
      state: 'CLOSED',
      reason: 'Circuit CLOSED: healthy traffic',
    };
  }

  recordSuccess() {
    if (this.state === 'HALF_OPEN') {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= 2) {
        this.state = 'CLOSED';
        this.consecutiveFailures = 0;
        this.halfOpenSuccesses = 0;
      }
      return;
    }
    this.consecutiveFailures = 0;
  }

  recordFailure(failureThreshold: number, cooldownSec: number) {
    if (this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.openUntilTs = Date.now() + cooldownSec * 1000;
      this.halfOpenSuccesses = 0;
      return;
    }

    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= failureThreshold) {
      this.state = 'OPEN';
      this.openUntilTs = Date.now() + cooldownSec * 1000;
    }
  }
}
