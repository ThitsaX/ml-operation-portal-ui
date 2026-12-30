// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { getCurrencyList, getRoundingTypeList } from '@services/rate-policy';
import { useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { type IApiErrorResponse } from '@typescript/services';

export const useGetCurrencyList = (
  options?: UseQueryOptions<string[], IApiErrorResponse>
) =>
  useQuery<string[], IApiErrorResponse>({
    queryKey: ['getCatalystCurrencyList'],
    queryFn: getCurrencyList,
    ...options
  });

export const useGetRoundingTypeList = (
  options?: UseQueryOptions<string[], IApiErrorResponse>
) =>
  useQuery<string[], IApiErrorResponse>({
    queryKey: ['getRoundingTypeList'],
    queryFn: getRoundingTypeList,
    ...options
  });
