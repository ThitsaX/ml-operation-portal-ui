// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { parseScheduledDateTime } from '@helpers/settings-date';
import { getRateScheduleState, getRateTimeline } from '@helpers/rate-policy';
import {
  createRatePolicySchema as getCreateRatePolicySchema,
  scheduleRateSchema
} from '@helpers/form/rate-policy';
import { type IRateSchedule } from '@typescript/services/rate-policy';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const createRatePolicySchema = getCreateRatePolicySchema(
  ['USD', 'GNF', 'EUR'],
  ['DOWN', 'UP', 'HALF_UP', 'HALF_DOWN']
);

describe('rate policy timelines', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  const item = (
    id: string,
    startAt: string,
    removed = false
  ): IRateSchedule => ({
    id,
    ratePolicyId: 'policy',
    ratePair: 'USDGNF',
    rate: '8600',
    startAt,
    schedulingTimezone: 'UTC',
    removed
  });
  const schedules = [
    item('previous', '2026-11-29T00:00:00Z'),
    item('current', '2026-11-30T12:00:00Z'),
    item('next', '2026-12-01T00:00:00Z'),
    item('later', '2026-12-02T00:00:00Z'),
    item('removed', '2026-11-30T18:00:00Z', true),
    { ...item('other', '2026-11-30T11:59:00Z'), ratePair: 'EURUSD' }
  ];

  it('selects the current rate at the effective boundary and the nearest non-removed future rate', () => {
    const timeline = getRateTimeline(schedules, 'USDGNF', now);
    expect(timeline.current?.id).toBe('current');
    expect(timeline.next?.id).toBe('next');
    expect(
      schedules
        .slice(0, 5)
        .map((value) => getRateScheduleState(value, schedules, now))
    ).toEqual(['Previous', 'Current', 'Future', 'Future', 'Removed']);
  });

  it('advances policies when their effective time arrives and handles a pair without rates', () => {
    expect(
      getRateTimeline(schedules, 'USDGNF', Date.parse('2026-12-01T00:00:00Z'))
        .current?.id
    ).toBe('next');
    expect(getRateTimeline(schedules, 'GNFUSD', now)).toEqual({
      current: undefined,
      next: undefined
    });
  });
});

describe('rate policy form validation', () => {
  it('requires known and different currencies', () => {
    expect(
      createRatePolicySchema.safeParse({
        sourceCurrency: 'USD',
        targetCurrency: 'USD',
        rounding: 'UP'
      }).success
    ).toBe(false);
    expect(
      createRatePolicySchema.safeParse({
        sourceCurrency: 'ZZZ',
        targetCurrency: 'GNF',
        rounding: 'UP'
      }).success
    ).toBe(false);
    expect(
      createRatePolicySchema.safeParse({
        sourceCurrency: 'USD',
        targetCurrency: 'GNF',
        rounding: 'HALF_DOWN'
      }).success
    ).toBe(true);
  });

  it('converts the selected timezone and rejects nonexistent local times', () => {
    expect(parseScheduledDateTime('2026-11-30T18:30:00', 'Asia/Rangoon')).toBe(
      '2026-11-30T12:00:00.000Z'
    );
    expect(
      parseScheduledDateTime('2027-03-14T02:30:00', 'America/New_York')
    ).toBeNull();
    expect(parseScheduledDateTime('invalid', 'UTC')).toBeNull();
  });

  it('preserves precise positive decimals and rejects invalid or past schedules', () => {
    const form = {
      rate: '0.00000000000000000001',
      effectiveAt: '2099-12-01T12:00:00',
      timezone: 'UTC'
    };
    expect(scheduleRateSchema.parse(form).rate).toBe(form.rate);
    for (const rate of ['0', '0.000', '-1', '1e3', 'NaN', '1,000', '']) {
      expect(scheduleRateSchema.safeParse({ ...form, rate }).success).toBe(
        false
      );
    }
    expect(
      scheduleRateSchema.safeParse({
        ...form,
        effectiveAt: '2020-01-01T00:00:00'
      }).success
    ).toBe(false);
  });
});

describe('UI-only rate request adapter', () => {
  let service: typeof import('@services/rate-policy');
  beforeEach(() => {
    jest.isolateModules(() => {
      service = jest.requireActual('@services/rate-policy');
    });
  });

  it('keeps creation pending, prevents duplicate requests, and leaves active data unchanged', async () => {
    const before = await service.getRatePolicyData();
    const change = {
      action: 'CREATE_POLICY' as const,
      data: {
        sourceCurrency: 'USD',
        targetCurrency: 'EUR',
        rounding: 'HALF_DOWN' as const
      }
    };
    const request = await service.requestRatePolicyChange(
      change,
      'Preview admin'
    );
    expect(request.status).toBe('PENDING');
    expect(request.target).toBe('USDEUR_HALF_DOWN');
    await expect(
      service.requestRatePolicyChange(change, 'Preview admin')
    ).rejects.toThrow('ui.rp_pending_policy');
    const after = await service.getRatePolicyData();
    expect(after.policies).toEqual(before.policies);
    expect(after.requests).toHaveLength(1);
    await expect(
      service.requestRatePolicyChange(
        {
          action: 'CREATE_POLICY',
          data: {
            sourceCurrency: 'USD',
            targetCurrency: 'GNF',
            rounding: 'HALF_UP'
          }
        },
        'Preview admin'
      )
    ).rejects.toThrow('ui.rp_duplicate_policy');
  });

  it('rejects pair-wide schedule conflicts across policies and preserves rates as strings', async () => {
    const data = await service.getRatePolicyData();
    const existing = data.schedules.find((item) => item.id === 'RS-3')!;
    await expect(
      service.requestRatePolicyChange(
        {
          action: 'SCHEDULE_RATE',
          data: {
            ratePolicyId: 'RP-1002',
            rate: '8650.01',
            startAt: existing.startAt,
            schedulingTimezone: 'UTC'
          }
        },
        'Admin'
      )
    ).rejects.toThrow('ui.rp_schedule_conflict');
    const schedule = {
      ratePolicyId: 'RP-1001',
      rate: '0.000000000000001',
      startAt: '2099-12-01T00:00:00.000Z',
      schedulingTimezone: 'UTC'
    };
    const request = await service.requestRatePolicyChange(
      { action: 'SCHEDULE_RATE', data: schedule },
      'Admin'
    );
    expect(request.change).toEqual({ action: 'SCHEDULE_RATE', data: schedule });
    await expect(
      service.requestRatePolicyChange(
        {
          action: 'SCHEDULE_RATE',
          data: {
            ...schedule,
            ratePolicyId: 'RP-1002'
          }
        },
        'Admin'
      )
    ).rejects.toThrow('ui.rp_schedule_conflict');
    expect((await service.getRatePolicyData()).schedules).toEqual(
      data.schedules
    );
  });

  it('prevents repeated status requests without changing the active pair status', async () => {
    const change = {
      action: 'SET_PAIR_STATUS' as const,
      data: { ratePair: 'USDGNF', enabled: false }
    };
    await service.requestRatePolicyChange(change, 'Admin');
    await expect(
      service.requestRatePolicyChange(change, 'Admin')
    ).rejects.toThrow('ui.rp_pending_status');
    expect(
      (await service.getRatePolicyData()).pairs.find(
        (item) => item.ratePair === 'USDGNF'
      )?.enabled
    ).toBe(true);
  });
});

it('returns translated validation keys on the rounding and timezone fields', () => {
  const policy = createRatePolicySchema.safeParse({
    sourceCurrency: 'USD',
    targetCurrency: 'EUR',
    rounding: ''
  });
  expect(policy.success).toBe(false);
  if (!policy.success)
    expect(policy.error.issues[0]).toMatchObject({
      path: ['rounding'],
      message: 'ui.rp_invalid_rounding'
    });
  const schedule = scheduleRateSchema.safeParse({
    rate: '1.25',
    effectiveAt: '2099-12-01T12:00:00',
    timezone: 'Unknown/Zone'
  });
  expect(schedule.success).toBe(false);
  if (!schedule.success)
    expect(schedule.error.issues).toEqual([
      expect.objectContaining({
        path: ['timezone'],
        message: 'ui.rp_timezone_required'
      })
    ]);
});
