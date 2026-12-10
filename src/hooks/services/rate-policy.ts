// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  getCurrencyList,
  getRoundingTypeList,
  getRatePolicyData,
  requestRatePolicyChange
} from '@services/rate-policy';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions
} from '@tanstack/react-query';
import {
  type IRatePolicyData,
  type IRatePolicyRequest,
  type RatePolicyChange
} from '@typescript/services/rate-policy';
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

export const useGetRatePolicyData = (
  options?: UseQueryOptions<IRatePolicyData, IApiErrorResponse>
) =>
  useQuery<IRatePolicyData, IApiErrorResponse>({
    queryKey: ['getRatePolicyData'],
    queryFn: getRatePolicyData,
    ...options
  });

export const useRequestRatePolicyChange = (
  requestedBy: string,
  options?: UseMutationOptions<IRatePolicyRequest, Error, RatePolicyChange>
) => {
  const queryClient = useQueryClient();

  return useMutation<IRatePolicyRequest, Error, RatePolicyChange>(
    (change) => requestRatePolicyChange(change, requestedBy),
    {
      ...options,
      onSuccess: async (data, variables, context) => {
        await queryClient.invalidateQueries({
          queryKey: ['getRatePolicyData']
        });
        await options?.onSuccess?.(data, variables, context);
      }
    }
  );
};
