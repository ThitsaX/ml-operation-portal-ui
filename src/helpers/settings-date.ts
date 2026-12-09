// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import moment from 'moment-timezone';

export const parseScheduledDateTime = (value: string, timezone: string) => {
  if (!moment.tz.zone(timezone)) return null;
  const parsed = moment.tz(value, 'YYYY-MM-DDTHH:mm:ss', true, timezone);
  // Reject nonexistent local times during a daylight-saving clock change.
  return parsed.isValid() && parsed.format('YYYY-MM-DDTHH:mm:ss') === value
    ? parsed.toISOString()
    : null;
};

export const scheduledDateTimeToEpoch = (
  value: string,
  timezone: string
): string | null => {
  const instant = parseScheduledDateTime(value, timezone);
  return instant ? moment(instant).unix().toString() : null;
};
