// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { type IApiErrorResponse } from '@typescript/services';
import {
  getFeeEngineData,
  templatizeFeePolicy,
  getFeePolicyList,
  getFeeApprovalList,
  getCurrentFeePolicy,
  getFeePolicyScheduleList,
  calculateScenarioFee,
  calculateFeeWithPolicy,
  getFeeRecipientRoleNameList,
  requestFeeEngineChange,
  requestScenarioActivationApproval,
  requestScenarioDeactivationApproval
} from '@services/fee-engine';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions
} from '@tanstack/react-query';
import {
  type FeeEngineChange,
  type IFeeEngineData,
  type IFeePolicyListItem,
  type IFeeApproval,
  type IFeePolicyScheduleList,
  type IFeePolicy,
  type IRequestScenarioActivationApproval,
  type IRequestScenarioDeactivationApproval,
  type ICalculateFeeRequest,
  type ICalculateFeeWithPolicyRequest,
  type IFeeCalculationResult
} from '@typescript/services/fee-engine';

export const useCalculateScenarioFee = () =>
  useMutation<
    IFeeCalculationResult,
    Error | IApiErrorResponse,
    ICalculateFeeRequest
  >(calculateScenarioFee, { retry: false });

export const useCalculateFeeWithPolicy = () =>
  useMutation<
    IFeeCalculationResult,
    Error | IApiErrorResponse,
    ICalculateFeeWithPolicyRequest
  >(calculateFeeWithPolicy, { retry: false });

export const useGetFeeEngineData = (
  options?: UseQueryOptions<IFeeEngineData, IApiErrorResponse>
) =>
  useQuery<IFeeEngineData, IApiErrorResponse>({
    queryKey: ['getFeeEngineData'],
    queryFn: getFeeEngineData,
    ...options
  });

export const useGetFeeRecipientRoleNameList = (
  options?: UseQueryOptions<string[], IApiErrorResponse>
) =>
  useQuery<string[], IApiErrorResponse>({
    queryKey: ['getSchemeLevelSplitParticipantRoleNameList'],
    queryFn: getFeeRecipientRoleNameList,
    ...options
  });

export const useRequestFeeEngineChange = (
  requestedBy: string,
  options?: UseMutationOptions<
    unknown,
    Error | IApiErrorResponse,
    FeeEngineChange
  >
) => {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error | IApiErrorResponse, FeeEngineChange>(
    (change) => requestFeeEngineChange(change, requestedBy),
    {
      ...options,
      onSuccess: async (data, variables, context) => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['getFeeEngineData'] }),
          queryClient.invalidateQueries({ queryKey: ['getFeeApprovalList'] }),
          queryClient.invalidateQueries({ queryKey: ['getCurrentFeePolicy'] }),
          queryClient.invalidateQueries({
            queryKey: ['getFeePolicyScheduleList']
          })
        ]);
        await options?.onSuccess?.(data, variables, context);
      }
    }
  );
};

export const useRequestScenarioActivationApproval = (
  options?: UseMutationOptions<
    unknown,
    IApiErrorResponse,
    IRequestScenarioActivationApproval
  >
) => {
  const queryClient = useQueryClient();
  return useMutation<
    unknown,
    IApiErrorResponse,
    IRequestScenarioActivationApproval
  >(requestScenarioActivationApproval, {
    ...options,
    onSuccess: async (data, variables, context) => {
      await queryClient.invalidateQueries({ queryKey: ['getFeeEngineData'] });
      await options?.onSuccess?.(data, variables, context);
    }
  });
};

export const useRequestScenarioDeactivationApproval = (
  options?: UseMutationOptions<
    unknown,
    IApiErrorResponse,
    IRequestScenarioDeactivationApproval
  >
) => {
  const queryClient = useQueryClient();
  return useMutation<
    unknown,
    IApiErrorResponse,
    IRequestScenarioDeactivationApproval
  >(requestScenarioDeactivationApproval, {
    ...options,
    onSuccess: async (data, variables, context) => {
      await queryClient.invalidateQueries({ queryKey: ['getFeeEngineData'] });
      await options?.onSuccess?.(data, variables, context);
    }
  });
};

export const useGetCurrentFeePolicy = (
  scenarioId: string,
  options?: UseQueryOptions<IFeePolicy | null, Error | IApiErrorResponse>
) =>
  useQuery<IFeePolicy | null, Error | IApiErrorResponse>({
    queryKey: ['getCurrentFeePolicy', scenarioId],
    queryFn: () => getCurrentFeePolicy(scenarioId),
    enabled: !!scenarioId,
    ...options
  });

export const useGetFeePolicyScheduleList = (
  scenarioId: string,
  options?: UseQueryOptions<IFeePolicyScheduleList, Error | IApiErrorResponse>
) =>
  useQuery<IFeePolicyScheduleList, Error | IApiErrorResponse>({
    queryKey: ['getFeePolicyScheduleList', scenarioId],
    queryFn: () => getFeePolicyScheduleList(scenarioId),
    enabled: !!scenarioId,
    ...options
  });

export const useGetFeeApprovalList = (
  options?: UseQueryOptions<IFeeApproval[], IApiErrorResponse>
) =>
  useQuery<IFeeApproval[], IApiErrorResponse>({
    queryKey: ['getFeeApprovalList'],
    queryFn: getFeeApprovalList,
    ...options
  });

export const useGetFeePolicyList = (
  currency: string,
  options?: UseQueryOptions<IFeePolicyListItem[], IApiErrorResponse>
) =>
  useQuery<IFeePolicyListItem[], IApiErrorResponse>({
    queryKey: ['getFeePolicyList', currency],
    queryFn: () => getFeePolicyList(currency),
    enabled: !!currency,
    ...options
  });

export const useTemplatizeFeePolicy = (
  feePolicyId: string,
  options?: UseQueryOptions<IFeePolicy, Error | IApiErrorResponse>
) =>
  useQuery<IFeePolicy, Error | IApiErrorResponse>({
    queryKey: ['templatizeFeePolicy', feePolicyId],
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: () => templatizeFeePolicy(feePolicyId),
    enabled: !!feePolicyId,
    ...options
  });
