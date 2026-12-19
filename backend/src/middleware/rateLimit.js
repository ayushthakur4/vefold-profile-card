/**
 * Lightweight sliding-window rate limiter keyed by client IP.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
  const buckets = new Map();

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const timestamps = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);

    if (timestamps.length >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      res.status(429).json({
        error: 'Too Many Requests',
        message: 'Rate limit exceeded. Please try again shortly.',
      });
      return;
    }

    timestamps.push(now);
    buckets.set(key, timestamps);

    if (buckets.size > 5000) {
      for (const [k, list] of buckets.entries()) {
        if (list.every((ts) => now - ts >= windowMs)) {
          buckets.delete(k);
        }
      }
    }

    next();
  };
}
