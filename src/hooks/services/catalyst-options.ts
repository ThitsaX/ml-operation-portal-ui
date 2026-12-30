// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  getCurrencyList,
  getRoundingTypeList,
  getSchemeLevelCurrencyList
} from '@services/catalyst-options';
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

export const useGetSchemeLevelCurrencyList = (
  options?: UseQueryOptions<string[], IApiErrorResponse>
) =>
  useQuery<string[], IApiErrorResponse>({
    queryKey: ['getSchemeLevelCurrencyList'],
    queryFn: getSchemeLevelCurrencyList,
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
