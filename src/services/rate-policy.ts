// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import AxiosRequest, { generateAccessToken, routes } from '@helpers/api';
import { axiosErrorHandler, getErrorMessageByCode } from '@helpers/errors';
import { store } from '@store';
import { type IApiErrorResponse } from '@typescript/services';
import { type AxiosError } from 'axios';
import {
  type IRatePolicyData,
  type IRatePolicyRequest,
  type RatePolicyChange
} from '@typescript/services/rate-policy';

const createPreviewData = (): IRatePolicyData => {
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

const getRatePolicyOptionList = async (uri: string): Promise<string[]> => {
  const {
    user: { auth }
  } = store.getState();
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .get<string[]>(uri)
    .then((response) => response.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message)
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      throw rest;
    });
};

export const getCurrencyList = async (): Promise<string[]> =>
  getRatePolicyOptionList(routes.getCurrencyList);

export const getRoundingTypeList = async (): Promise<string[]> =>
  getRatePolicyOptionList(routes.getRoundingTypeList);

// UI-only adapter. Replace these functions with API calls once the contract is available.
// Keep requests in memory; never change active configuration before approval.
let previewData: IRatePolicyData | undefined;

const getPreviewData = () => (previewData ??= createPreviewData());

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const getRatePolicyData = async (): Promise<IRatePolicyData> =>
  copy(getPreviewData());

export const requestRatePolicyChange = async (
  change: RatePolicyChange,
  requestedBy: string
): Promise<IRatePolicyRequest> => {
  const data = getPreviewData();
  let ratePair: string;
  let target: string;
  if (change.action === 'CREATE_POLICY') {
    const { sourceCurrency, targetCurrency, rounding } = change.data;
    if (
      !/^[A-Z]{3}$/.test(sourceCurrency) ||
      !/^[A-Z]{3}$/.test(targetCurrency)
    )
      throw new Error('ui.rp_invalid_currency');
    if (sourceCurrency === targetCurrency)
      throw new Error('ui.rp_same_currency');
    if (!rounding)
      throw new Error('ui.rp_invalid_rounding');
    ratePair = sourceCurrency + targetCurrency;
    target = `${ratePair}_${rounding}`;
    if (
      data.policies.some(
        (item) => item.ratePair === ratePair && item.rounding === rounding
      )
    ) {
      throw new Error('ui.rp_duplicate_policy');
    }
    if (
      data.requests.some(
        (item) =>
          item.change.action === 'CREATE_POLICY' &&
          item.ratePair === ratePair &&
          item.change.data.rounding === rounding
      )
    )
      throw new Error('ui.rp_pending_policy');
  } else if (change.action === 'SCHEDULE_RATE') {
    const policy = data.policies.find(
      (item) => item.id === change.data.ratePolicyId
    );
    if (!policy) throw new Error('ui.rp_policy_not_found');
    const { rate, startAt, schedulingTimezone } = change.data;
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(rate) || !/[1-9]/.test(rate))
      throw new Error('ui.rp_invalid_rate');
    if (
      !Number.isFinite(Date.parse(startAt)) ||
      Date.parse(startAt) <= Date.now()
    )
      throw new Error('ui.rp_future_required');
    if (!schedulingTimezone) throw new Error('ui.rp_timezone_required');
    ratePair = policy.ratePair;
    target = policy.name;
    const conflict =
      data.schedules.some(
        (item) =>
          !item.removed &&
          item.ratePair === ratePair &&
          item.startAt === startAt
      ) ||
      data.requests.some(
        (item) =>
          item.ratePair === ratePair &&
          item.change.action === 'SCHEDULE_RATE' &&
          item.change.data.startAt === startAt
      );
    if (conflict) throw new Error('ui.rp_schedule_conflict');
  } else {
    ratePair = change.data.ratePair;
    target = ratePair;
    const pair = data.pairs.find((item) => item.ratePair === ratePair);
    if (!pair) throw new Error('ui.rp_pair_not_found');
    if (
      data.requests.some(
        (item) =>
          item.ratePair === ratePair && item.change.action === 'SET_PAIR_STATUS'
      )
    ) {
      throw new Error('ui.rp_pending_status');
    }
  }
  const request: IRatePolicyRequest = {
    id: `REQ-${Date.now()}-${data.requests.length + 1}`,
    ratePair,
    target,
    requestedAt: new Date().toISOString(),
    requestedBy,
    status: 'PENDING',
    change: copy(change)
  };
  data.requests.unshift(request);
  return copy(request);
};
