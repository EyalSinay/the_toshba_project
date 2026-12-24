export interface MemoryCache<T> {
  get(): Promise<T>;
  invalidate(): void;
}

/**
 * Holds one loaded value per server process and shares a load in progress. A
 * failed load is not kept, and a load that was invalidated midway never becomes
 * the cached value.
 */
export function createMemoryCache<T>(load: () => Promise<T>): MemoryCache<T> {
  let current: Promise<T> | null = null;

  return {
    get() {
      if (current) return current;
      const loading = load();
      current = loading;
      loading.catch(() => {
        if (current === loading) current = null;
      });
      return loading;
    },
    invalidate() {
      current = null;
    },
  };
}
