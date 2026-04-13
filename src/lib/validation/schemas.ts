/**
 * Input Validation Schemas using Zod
 * Protects against injection attacks and invalid data
 */

import { z } from 'zod';

// ============================================
// COMMON SCHEMAS
// ============================================

export const emailSchema = z
  .string()
  .email('Invalid email address')
  .min(3, 'Email too short')
  .max(255, 'Email too long')
  .toLowerCase()
  .trim();

export const uuidSchema = z
  .string()
  .uuid('Invalid UUID format')
  .trim();

export const nameSchema = z
  .string()
  .min(1, 'Name is required')
  .max(255, 'Name too long')
  .trim()
  .regex(/^[a-zA-Z0-9\s\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\-_'.]+$/, 'Name contains invalid characters');

export const slugSchema = z
  .string()
  .min(3, 'Slug too short')
  .max(100, 'Slug too long')
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens');

export const descriptionSchema = z
  .string()
  .max(1000, 'Description too long')
  .trim()
  .optional();

export const roleSchema = z.enum(['owner', 'admin', 'member'], {
  errorMap: () => ({ message: 'Invalid role' }),
});

export const subscriptionTierSchema = z.enum(['free', 'starter', 'pro'], {
  errorMap: () => ({ message: 'Invalid subscription tier' }),
});

export const tokenSchema = z
  .string()
  .min(10, 'Invalid token')
  .max(500, 'Token too long')
  .trim();

// ============================================
// WORKSPACE SCHEMAS
// ============================================

export const createWorkspaceSchema = z.object({
  name: nameSchema,
  slug: slugSchema.optional(),
  description: descriptionSchema,
  subscriptionTier: subscriptionTierSchema.optional(),
});

export const workspaceIdSchema = z.object({
  workspaceId: uuidSchema,
});

// ============================================
// INVITATION SCHEMAS
// ============================================

export const createInvitationSchema = z.object({
  email: emailSchema,
  role: z.enum(['admin', 'member']).optional(),
});

export const acceptInvitationSchema = z.object({
  invitationToken: tokenSchema,
});

export const invitationIdSchema = z.object({
  id: uuidSchema,
});

// ============================================
// MEMBER SCHEMAS
// ============================================

export const updateMemberRoleSchema = z.object({
  userId: z.string().min(1, 'User ID required').max(255, 'User ID too long').trim(),
  role: z.enum(['admin', 'member']),
});

export const removeMemberSchema = z.object({
  userId: z.string().min(1, 'User ID required').max(255, 'User ID too long').trim().optional(),
});

// ============================================
// USER SCHEMAS
// ============================================

export const createUserSchema = z.object({
  uid: z.string().min(1, 'UID required').max(255, 'UID too long').trim(),
  email: emailSchema,
  name: nameSchema.optional(),
  emailVerified: z.boolean().optional(),
});

// ============================================
// PAGINATION SCHEMAS
// ============================================

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ============================================
// VALIDATION HELPERS
// ============================================

/**
 * Validate and parse data with a schema
 * Throws ZodError if validation fails
 */
export function validateData<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

/**
 * Safely validate data and return result
 * Returns { success: true, data } or { success: false, error }
 */
export function safeValidateData<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, error: result.error };
}

/**
 * Format Zod errors for API responses
 */
export function formatZodError(error: z.ZodError): string {
  return error.errors.map((err) => `${err.path.join('.')}: ${err.message}`).join(', ');
}
