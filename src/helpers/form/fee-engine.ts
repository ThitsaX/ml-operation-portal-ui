// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';

export const createFeeScenarioSchema = (currencies: readonly string[]) =>
  z.object({
    name: z.string().trim().min(1, 'ui.fe_invalid_scenario'),
    description: z.string(),
    currency: z
      .string()
      .refine((value) => currencies.includes(value), 'ui.fe_invalid_currency')
  });
