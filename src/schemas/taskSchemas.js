import { z } from 'zod'

export const personalTaskSchema = z.object({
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
