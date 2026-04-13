/**
 * Rate Limiting
 * Protects against brute force and DoS attacks
 */

import { RateLimiterMemory } from 'rate-limiter-flexible';
import { NextRequest } from 'next/server';

// Rate limiters for different endpoints
const rateLimiters = {
  // Authentication endpoints - strict
  auth: new RateLimiterMemory({
    points: 5, // 5 requests
    duration: 60, // per 60 seconds
    blockDuration: 300, // block for 5 minutes
  }),

  // API endpoints - moderate
  api: new RateLimiterMemory({
    points: 100, // 100 requests
    duration: 60, // per 60 seconds
    blockDuration: 60, // block for 1 minute
  }),

  // Invitation endpoints - moderate
  invitation: new RateLimiterMemory({
    points: 10, // 10 requests
    duration: 60, // per 60 seconds
    blockDuration: 120, // block for 2 minutes
  }),

  // Email endpoints - strict
  email: new RateLimiterMemory({
    points: 5, // 5 requests
    duration: 300, // per 5 minutes
    blockDuration: 600, // block for 10 minutes
  }),
};

/**
 * Get client identifier from request
 */
function getClientIdentifier(req: NextRequest): string {
  // Try to get real IP from headers (for proxies/load balancers)
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const cfConnectingIp = req.headers.get('cf-connecting-ip');

  const ip = cfConnectingIp || realIp || forwardedFor?.split(',')[0] || 'unknown';

  // Also include user agent for better identification
  const userAgent = req.headers.get('user-agent') || 'unknown';

  return `${ip}:${userAgent.substring(0, 50)}`;
}

/**
 * Check rate limit for a request
 * @returns true if allowed, false if rate limited
 */
export async function checkRateLimit(
  req: NextRequest,
  type: keyof typeof rateLimiters = 'api'
): Promise<{ allowed: boolean; remaining?: number; resetTime?: Date }> {
  const identifier = getClientIdentifier(req);
  const limiter = rateLimiters[type];

  try {
    const result = await limiter.consume(identifier);

    return {
      allowed: true,
      remaining: result.remainingPoints,
      resetTime: new Date(Date.now() + result.msBeforeNext),
    };
  } catch (error: any) {
    // Rate limit exceeded
    return {
      allowed: false,
      remaining: 0,
      resetTime: new Date(Date.now() + (error.msBeforeNext || 60000)),
    };
  }
}

/**
 * Rate limit middleware for API routes
 */
export async function rateLimitMiddleware(
  req: NextRequest,
  type: keyof typeof rateLimiters = 'api'
): Promise<Response | null> {
  const result = await checkRateLimit(req, type);

  if (!result.allowed) {
    return new Response(
      JSON.stringify({
        error: 'Too many requests',
        message: 'Rate limit exceeded. Please try again later.',
        retryAfter: result.resetTime?.toISOString(),
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(Math.ceil((result.resetTime!.getTime() - Date.now()) / 1000)),
          'X-RateLimit-Limit': String(rateLimiters[type].points),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': result.resetTime!.toISOString(),
        },
      }
    );
  }

  return null; // Allow request to proceed
}

/**
 * Reset rate limit for a specific identifier (for testing or admin override)
 */
export async function resetRateLimit(identifier: string, type: keyof typeof rateLimiters = 'api'): Promise<void> {
  const limiter = rateLimiters[type];
  await limiter.delete(identifier);
}
