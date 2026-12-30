// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { type IRatePolicyData } from '@typescript/services/rate-policy';

export const createRatePolicySampleData = (): IRatePolicyData => {
  const now = Date.now();
  const at = (hours: number) => new Date(now + hours * 3600000).toISOString();
  return {
    pairs: [
      { ratePair: 'USDGNF', enabled: true },
      { ratePair: 'EURUSD', enabled: true },
      { ratePair: 'GNFUSD', enabled: false }
    ],
    policies: [
      {
        id: 'RP-1001',
        name: 'USDGNF_HALF_DOWN',
        ratePair: 'USDGNF',
        rounding: 'HALF_DOWN'
      },
      {
        id: 'RP-1002',
        name: 'USDGNF_HALF_UP',
        ratePair: 'USDGNF',
        rounding: 'HALF_UP'
      },
      {
        id: 'RP-1003',
        name: 'USDGNF_DOWN',
        ratePair: 'USDGNF',
        rounding: 'DOWN'
      },
      { id: 'RP-1004', name: 'USDGNF_UP', ratePair: 'USDGNF', rounding: 'UP' },
      {
        id: 'RP-2001',
        name: 'EURUSD_HALF_UP',
        ratePair: 'EURUSD',
        rounding: 'HALF_UP'
      },
      {
        id: 'RP-2002',
        name: 'EURUSD_DOWN',
        ratePair: 'EURUSD',
        rounding: 'DOWN'
      },
      {
        id: 'RP-3001',
        name: 'GNFUSD_HALF_DOWN',
        ratePair: 'GNFUSD',
        rounding: 'HALF_DOWN'
      }
    ],
    schedules: [
      {
        id: 'RS-1',
        ratePolicyId: 'RP-1001',
        ratePair: 'USDGNF',
        rate: '8600',
        startAt: at(-72),
        schedulingTimezone: 'UTC'
      },
      {
        id: 'RS-2',
        ratePolicyId: 'RP-1002',
        ratePair: 'USDGNF',
        rate: '8625.50',
        startAt: at(-24),
        schedulingTimezone: 'UTC'
      },
      {
        id: 'RS-3',
        ratePolicyId: 'RP-1001',
        ratePair: 'USDGNF',
        rate: '8650',
        startAt: at(24),
        schedulingTimezone: 'UTC'
      },
      {
        id: 'RS-4',
        ratePolicyId: 'RP-1002',
        ratePair: 'USDGNF',
        rate: '8675.25',
        startAt: at(48),
        schedulingTimezone: 'UTC'
      },
      {
        id: 'RS-5',
        ratePolicyId: 'RP-1003',
        ratePair: 'USDGNF',
        rate: '8640',
        startAt: at(12),
        schedulingTimezone: 'UTC',
        removed: true
      },
      {
        id: 'RS-6',
        ratePolicyId: 'RP-2001',
        ratePair: 'EURUSD',
        rate: '1.0850',
        startAt: at(-24),
        schedulingTimezone: 'UTC'
      },
      {
        id: 'RS-7',
        ratePolicyId: 'RP-2002',
        ratePair: 'EURUSD',
        rate: '1.0900',
        startAt: at(72),
        schedulingTimezone: 'UTC'
      }
    ],
    requests: []
  };
};
