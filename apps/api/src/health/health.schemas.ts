import { z } from 'zod';
import { SERVICE_NAME } from '../app.constants.js';

export const HealthLiveResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal(SERVICE_NAME),
  timestamp: z.iso.datetime(),
});

export type HealthLiveResponse = z.infer<typeof HealthLiveResponseSchema>;

export const DependencyStatusSchema = z.enum(['up', 'down']);

export const HealthReadyResponseSchema = z.object({
  status: z.enum(['ok', 'unavailable']),
  checks: z.object({
    database: DependencyStatusSchema,
  }),
  timestamp: z.iso.datetime(),
});

export type HealthReadyResponse = z.infer<typeof HealthReadyResponseSchema>;
