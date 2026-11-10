import type { RuxSurface } from './types';

type Session = { id: string; start: number; mask: number; firstFeed: RuxSurface };

export class ProductSession {
  private active = false;
  private current?: Session;

  constructor(private readonly newID: () => string) {}

  setActive(active: boolean, now: number) {
    this.active = active;
    return active ? undefined : this.close(now);
  }

  seen(feed: RuxSurface, now: number) {
    if (!this.active) return;
    const mask = feed === 'pods' ? 1 : 2;
    if (this.current) {
      this.current.mask |= mask;
      return;
    }
    this.current = { id: this.newID(), start: now, mask, firstFeed: feed };
    return this.current;
  }

  close(now: number) {
    const session = this.current;
    this.current = undefined;
    if (!session) return;
    const duration = Math.round(now - session.start);
    if (!Number.isFinite(duration) || duration < 0 || duration > 12 * 60 * 60 * 1000) return;
    return { ...session, duration };
  }
}
