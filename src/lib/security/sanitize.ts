/**
 * Input Sanitization
 * Protects against XSS and injection attacks
 */

import validator from 'validator';

/**
 * Sanitize string input - removes dangerous characters
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Trim and limit length
  let sanitized = input.trim().substring(0, maxLength);

  // Remove null bytes
  sanitized = sanitized.replace(/\0/g, '');

  // Escape HTML entities
  sanitized = validator.escape(sanitized);

  return sanitized;
}

/**
 * Sanitize email - ensures valid email format
 */
export function sanitizeEmail(email: string): string {
  if (typeof email !== 'string') {
    return '';
  }

  const sanitized = email.trim().toLowerCase().substring(0, 255);

  if (!validator.isEmail(sanitized)) {
    throw new Error('Invalid email format');
  }

  return validator.normalizeEmail(sanitized) || sanitized;
}

/**
 * Sanitize UUID - ensures valid UUID format
 */
export function sanitizeUUID(uuid: string): string {
  if (typeof uuid !== 'string') {
    throw new Error('Invalid UUID');
  }

  const sanitized = uuid.trim();

  if (!validator.isUUID(sanitized)) {
    throw new Error('Invalid UUID format');
  }

  return sanitized;
}

/**
 * Sanitize slug - only allows safe characters
 */
export function sanitizeSlug(slug: string): string {
  if (typeof slug !== 'string') {
    return '';
  }

  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

/**
 * Sanitize integer - ensures valid integer within bounds
 */
export function sanitizeInteger(
  value: any,
  min: number = Number.MIN_SAFE_INTEGER,
  max: number = Number.MAX_SAFE_INTEGER
): number {
  const num = parseInt(value, 10);

  if (isNaN(num)) {
    throw new Error('Invalid integer');
  }

  if (num < min || num > max) {
    throw new Error(`Integer out of bounds (${min} to ${max})`);
  }

  return num;
}

/**
 * Sanitize boolean
 */
export function sanitizeBoolean(value: any): boolean {
  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'string') {
    const lower = value.toLowerCase().trim();
    if (lower === 'true' || lower === '1' || lower === 'yes') {
      return true;
    }
    if (lower === 'false' || lower === '0' || lower === 'no') {
      return false;
    }
  }

  if (typeof value === 'number') {
    return value !== 0;
  }

  throw new Error('Invalid boolean value');
}

/**
 * Sanitize array - ensures array and sanitizes each element
 */
export function sanitizeArray<T>(
  value: any,
  sanitizer: (item: any) => T,
  maxLength: number = 100
): T[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid array');
  }

  if (value.length > maxLength) {
    throw new Error(`Array too long (max ${maxLength})`);
  }

  return value.map(sanitizer);
}

/**
 * Sanitize object keys - removes dangerous keys
 */
export function sanitizeObjectKeys(obj: Record<string, any>): Record<string, any> {
  const dangerousKeys = ['__proto__', 'constructor', 'prototype'];
  const sanitized: Record<string, any> = {};

  for (const key in obj) {
    if (obj.hasOwnProperty(key) && !dangerousKeys.includes(key)) {
      sanitized[key] = obj[key];
    }
  }

  return sanitized;
}

/**
 * Remove SQL injection patterns (defense in depth)
 */
export function detectSQLInjection(input: string): boolean {
  const sqlPatterns = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE|UNION|DECLARE)\b)/gi,
    /(--|;|\/\*|\*\/|xp_|sp_)/gi,
    /('|(\\')|(;)|(--)|(\/\*))/gi,
  ];

  return sqlPatterns.some((pattern) => pattern.test(input));
}

/**
 * Remove command injection patterns
 */
export function detectCommandInjection(input: string): boolean {
  const cmdPatterns = [
    /[;&|`$(){}[\]<>]/g,
    /(bash|sh|cmd|powershell|eval|exec)/gi,
  ];

  return cmdPatterns.some((pattern) => pattern.test(input));
}

/**
 * Comprehensive input sanitization
 */
export function sanitizeInput(input: any, type: 'string' | 'email' | 'uuid' | 'slug' | 'integer' | 'boolean' = 'string'): any {
  switch (type) {
    case 'email':
      return sanitizeEmail(input);
    case 'uuid':
      return sanitizeUUID(input);
    case 'slug':
      return sanitizeSlug(input);
    case 'integer':
      return sanitizeInteger(input);
    case 'boolean':
      return sanitizeBoolean(input);
    case 'string':
    default:
      return sanitizeString(input);
  }
}
