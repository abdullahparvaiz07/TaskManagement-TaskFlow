import { z } from 'zod'

export const personalProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters.')
    .max(120, 'Project name must be 120 characters or fewer.'),
  description: z
    .string()
    .max(2000, 'Description must be 2,000 characters or fewer.')
    .optional()
    .default(''),
  status: z.enum(['planning', 'in_progress', 'completed']).default('planning'),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Please select a valid hex color.')
    .default('#6366F1'),
  deadline: z
    .string()
    .trim()
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: 'Please enter a valid date (YYYY-MM-DD).',
    })
    .optional()
    .default(''),
})
