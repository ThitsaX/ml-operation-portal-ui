// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  type IRateSchedule,
  type RateScheduleState
} from '@typescript/services/rate-policy';

export const getRateTimeline = (
  schedules: IRateSchedule[],
  ratePair: string,
  now: number
) => {
  const eligible = schedules.filter(
    (item) => item.ratePair === ratePair && !item.removed
  );
  return {
    current: eligible
      .filter((item) => Date.parse(item.startAt) <= now)
      .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0],
    next: eligible
      .filter((item) => Date.parse(item.startAt) > now)
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0]
  };
};

export const getRateScheduleState = (
  item: IRateSchedule,
  schedules: IRateSchedule[],
  now: number
): RateScheduleState => {
  if (item.removed) return 'Removed';
  if (Date.parse(item.startAt) > now) return 'Future';
  return getRateTimeline(schedules, item.ratePair, now).current?.id === item.id
    ? 'Current'
    : 'Previous';
};
