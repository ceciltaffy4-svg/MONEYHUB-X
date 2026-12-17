import { z } from 'zod';

/** Consistent error envelope returned by every failing endpoint. */
export const ErrorResponseBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().nullable(),
  }),
});

export type ErrorResponseBody = z.infer<typeof ErrorResponseBodySchema>;
