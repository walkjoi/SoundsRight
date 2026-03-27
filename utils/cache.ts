export class AudioCache {
  private cache = new Map<string, ArrayBuffer>();
  private maxSize: number;

  constructor(maxSize = 10) {
    this.maxSize = maxSize;
  }

  static makeKey(text: string, rate: string): string {
    return `${text}::${rate}`;
  }

  get(key: string): ArrayBuffer | undefined {
    const value = this.cache.get(key);
    if (value === undefined) return undefined;

    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  set(key: string, data: ArrayBuffer): void {
    // If key exists, delete first to refresh position
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, data);
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }
}
