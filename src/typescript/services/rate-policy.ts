// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
export type RateRounding = 'DOWN' | 'UP' | 'HALF_UP' | 'HALF_DOWN';

export type RateScheduleState = 'Previous' | 'Current' | 'Future' | 'Removed';

export interface IRatePolicy {
  id: string;
  name: string;
  ratePair: string;
  rounding: RateRounding;
}

export interface IRateSchedule {
  id: string;
  ratePolicyId: string;
  ratePair: string;
  rate: string;
  startAt: string;
  schedulingTimezone: string;
  removed?: boolean;
}

export interface ICreateRatePolicy {
  sourceCurrency: string;
  targetCurrency: string;
  rounding: RateRounding;
}

export interface IScheduleRate {
  ratePolicyId: string;
  rate: string;
  startAt: string;
  schedulingTimezone: string;
}

export type RatePolicyChange =
  | { action: 'CREATE_POLICY'; data: ICreateRatePolicy }
  | { action: 'SCHEDULE_RATE'; data: IScheduleRate }
  | { action: 'SET_PAIR_STATUS'; data: { ratePair: string; enabled: boolean } };

export interface IRatePolicyRequest {
  id: string;
  ratePair: string;
  target: string;
  requestedAt: string;
  requestedBy: string;
  status: 'PENDING';
  change: RatePolicyChange;
}

export interface IRatePolicyData {
  pairs: Array<{ ratePair: string; enabled: boolean }>;
  policies: IRatePolicy[];
  schedules: IRateSchedule[];
  requests: IRatePolicyRequest[];
}
