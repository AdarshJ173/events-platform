import "server-only";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

/**
 * Slows password guessing against one account. Kept in memory, so it covers a
 * single server process; use a shared store when running several.
 */
export class LoginThrottle {
  private failures = new Map<string, number[]>();

  isBlocked(email: string, now = Date.now()): boolean {
    return this.recent(email, now).length >= MAX_FAILURES;
  }

  recordFailure(email: string, now = Date.now()): void {
    if (this.failures.size > 10_000) this.prune(now);
    this.failures.set(email, [...this.recent(email, now), now]);
  }

  clear(email: string): void {
    this.failures.delete(email);
  }

  private recent(email: string, now: number): number[] {
    return (this.failures.get(email) ?? []).filter((t) => now - t < WINDOW_MS);
  }

  private prune(now: number): void {
    for (const email of this.failures.keys()) {
      if (this.recent(email, now).length === 0) this.failures.delete(email);
    }
  }
}

export const loginThrottle = new LoginThrottle();
