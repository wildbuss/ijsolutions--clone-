/**
 * Global API request queue — serializes ALL entity requests across the entire app
 * to avoid rate limit (429) errors when multiple pages load simultaneously.
 */

const DELAY_MS = 800;
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2500;

// Global queue shared across all pages
let globalQueue = Promise.resolve();
let lastRequestTime = 0;

async function withRetry(fn, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const isRateLimit =
        err?.response?.status === 429 ||
        err?.message?.includes('Rate limit') ||
        err?.message?.includes('rate limit');
      if (isRateLimit && attempt < retries) {
        await new Promise(res => setTimeout(res, RETRY_DELAY_MS * (attempt + 1)));
      } else {
        throw err;
      }
    }
  }
}

export function queuedRequest(fn) {
  globalQueue = globalQueue.then(async () => {
    const now = Date.now();
    const elapsed = now - lastRequestTime;
    if (elapsed < DELAY_MS) {
      await new Promise(res => setTimeout(res, DELAY_MS - elapsed));
    }
    lastRequestTime = Date.now();
    return withRetry(fn);
  });
  return globalQueue;
}

/**
 * Helper: run entity fetches one by one through the global queue
 * Usage: const [a, b] = await serialFetch([
 *   () => base44.entities.Foo.list(),
 *   () => base44.entities.Bar.list(),
 * ])
 */
export async function serialFetch(fns) {
  const results = [];
  for (const fn of fns) {
    results.push(await queuedRequest(fn));
  }
  return results;
}