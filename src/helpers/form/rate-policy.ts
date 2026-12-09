// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { z } from 'zod';
import moment from 'moment-timezone';
import { type RateRounding } from '@typescript/services/rate-policy';
import { parseScheduledDateTime } from '@helpers/settings-date';

const currency = (currencies: readonly string[]) =>
  z
    .string()
    .refine(
      (value) => currencies.includes(value),
      'ui.rp_invalid_currency'
    );

export const createRatePolicySchema = (
  currencies: readonly string[],
  roundingTypes: readonly string[]
) =>
  z
    .object({
      sourceCurrency: currency(currencies),
      targetCurrency: currency(currencies),
      rounding: z.custom<RateRounding>(
        (value) => typeof value === 'string' && roundingTypes.includes(value),
        'ui.rp_invalid_rounding'
      )
    })
    .refine((value) => value.sourceCurrency !== value.targetCurrency, {
      message: 'ui.rp_same_currency',
      path: ['targetCurrency']
    });

export const scheduleRateSchema = z
  .object({
    rate: z
      .string()
      .trim()
      .refine(
        (value) =>
          /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) && /[1-9]/.test(value),
        'ui.rp_invalid_rate'
      ),
    effectiveAt: z.string().min(1, 'ui.rp_future_required'),
    timezone: z
      .string()
      .refine((value) => !!moment.tz.zone(value), 'ui.rp_timezone_required')
  })
  .superRefine((value, context) => {
    if (!moment.tz.zone(value.timezone)) return;
    const startAt = parseScheduledDateTime(value.effectiveAt, value.timezone);
    if (!startAt || Date.parse(startAt) <= Date.now()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['effectiveAt'],
        message: 'ui.rp_future_required'
      });
    }
  });
