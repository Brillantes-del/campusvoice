import { HttpError } from '../errors.js';

export function createPublicRateLimit({ windowMs = 15 * 60 * 1000, maxRequests = 5, now = Date.now } = {}) {
  const requestsByIp = new Map();

  return function publicRateLimit(request, response, next) {
    const currentTime = now();
    const key = request.ip || request.socket.remoteAddress || 'unknown';
    let entry = requestsByIp.get(key);

    if (!entry || entry.resetAt <= currentTime) {
      entry = { count: 0, resetAt: currentTime + windowMs };
      requestsByIp.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);
    response.set('RateLimit-Limit', String(maxRequests));
    response.set('RateLimit-Remaining', String(remaining));
    response.set('RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > maxRequests) {
      return next(new HttpError(429, 'Too many submissions. Please wait before trying again.', 'RATE_LIMITED'));
    }

    // Expired entries are removed during requests so this map stays bounded in normal use.
    for (const [ip, requestEntry] of requestsByIp) {
      if (requestEntry.resetAt <= currentTime) requestsByIp.delete(ip);
    }
    while (requestsByIp.size > 10_000) {
      const oldestIp = requestsByIp.keys().next().value;
      requestsByIp.delete(oldestIp);
    }

    return next();
  };
}
