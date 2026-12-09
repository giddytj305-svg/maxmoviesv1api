/**
 * Lightweight bounded in-memory TTL cache for stable metadata.
 * Do not use for long-term storage of signed playback/media URLs.
 */
export class MemoryCache {
  /**
   * @param {number} [maxEntries=250]
   */
  constructor(maxEntries = 250) {
    this.maxEntries = maxEntries;
    this.store = new Map();
  }

  /**
   * Retrieves a non-expired cached value.
   * @param {string} key
   * @returns {*|undefined}
   */
  get(key) {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh insertion order for simple LRU eviction.
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /**
   * Stores a value with a TTL in milliseconds.
   * @param {string} key
   * @param {*} value
   * @param {number} ttlMs
   */
  set(key, value, ttlMs) {
    if (ttlMs <= 0) return;

    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }
}

export const metadataCache = new MemoryCache(300);

