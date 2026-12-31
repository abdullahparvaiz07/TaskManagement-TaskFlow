import { z } from 'zod'

export const teamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Team name must be at least 2 characters.')
    .max(100, 'Team name must be 100 characters or fewer.'),
  description: z
    .string()
    .max(1000, 'Description must be 1,000 characters or fewer.')
    .optional()
    .default(''),
})

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  role: z.enum(['admin', 'member']).default('member'),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
})

export const teamProjectSchema = z.object({
  teamId: z.string().min(1, 'Please select a team.'),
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

export const teamTaskSchema = z.object({
  teamId: z.string().min(1, 'Please select a team.'),
  title: z
    .string()
    .trim()
    .min(1, 'Task title is required.')
    .max(200, 'Task title must be 200 characters or fewer.'),
  description: z
    .string()
    .max(5000, 'Description must be 5,000 characters or fewer.')
    .optional()
    .default(''),
  status: z.enum(['todo', 'in_progress', 'completed']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  dueDate: z
    .string()
    .trim()
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: 'Please enter a valid date (YYYY-MM-DD).',
    })
    .optional()
    .default(''),
  projectId: z.string().trim().optional().default(''),
})

export const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty.')
    .max(4000, 'Comment must be 4,000 characters or fewer.'),
})
