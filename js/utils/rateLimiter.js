import { sleep } from './errors.js';

// Sliding one-minute window. Callers await acquire() before each API request.
class RateLimiter {
  constructor(rpm = 15) {
    this.rpm = rpm;
    this.stamps = [];
  }

  setLimit(rpm) {
    const n = Number(rpm);
    if (n > 0) this.rpm = n;
  }

  async acquire() {
    for (;;) {
      const now = Date.now();
      this.stamps = this.stamps.filter((t) => now - t < 60_000);
      if (this.stamps.length < this.rpm) {
        this.stamps.push(now);
        return;
      }
      await sleep(60_000 - (now - this.stamps[0]) + 25);
    }
  }
}

export const geminiLimiter = new RateLimiter();
