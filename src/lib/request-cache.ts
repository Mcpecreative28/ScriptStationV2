type CacheEntry<T> = { value: T; expiresAt: number };

const cache = new Map<string, CacheEntry<unknown>>();
const pending = new Map<string, Promise<unknown>>();

export async function cachedRequest<T>(
  key: string,
  loader: () => Promise<T>,
  ttlMs = 20_000,
): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const inFlight = pending.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const request = loader()
    .then((value) => {
      if (value !== null && value !== undefined && ttlMs > 0) {
        const timestamp = Date.now();
        for (const [cachedKey, entry] of cache) {
          if (entry.expiresAt <= timestamp) cache.delete(cachedKey);
        }
        while (cache.size >= 80) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey === undefined) break;
          cache.delete(oldestKey);
        }
        cache.set(key, { value, expiresAt: timestamp + ttlMs });
      }
      return value;
    })
    .finally(() => {
      pending.delete(key);
    });

  pending.set(key, request);
  return request;
}

export function invalidateRequestCache(keyPrefix?: string) {
  if (!keyPrefix) {
    cache.clear();
    return;
  }

  for (const key of cache.keys()) {
    if (key.startsWith(keyPrefix)) cache.delete(key);
  }
}
