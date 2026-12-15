// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  feeScheduleState,
  feeCurrencyPrecision,
  validateFeeTiers,
  parseCurrentFeePolicy,
  buildFeePolicyCreationRequest
} from '@helpers/fee-engine';
import AxiosRequest, { generateAccessToken, routes } from '@helpers/api';
import { axiosErrorHandler, getErrorMessageByCode } from '@helpers/errors';
import { store } from '@store';
import { type IApiErrorResponse } from '@typescript/services';
import { type AxiosError } from 'axios';
import { scheduledDateTimeToEpoch } from '@helpers/settings-date';
import {
  type FeeEngineChange,
  type IFeeEngineData,
  type IFeePolicyListItem,
  type ICurrentFeePolicyResponse,
  type IFeePolicyTemplateResponse,
  type IRequestFeePolicyCreationApproval,
  type IFeeApproval,
  type IProcessFeeScenarioApproval,
  type FeeEngineApprovalAction,
  type IFeeApprovalListResponse,
  type IFeePolicyScheduleList,
  type IFeePolicySchedule,
  type IFeePolicyScheduleListResponse,
  type FeeScheduleState,
  type IFeePolicy,
  type IFeeScenario,
  type IFeeEngineRequest,
  type IRequestScenarioCreationApproval,
  type IRequestScenarioActivationApproval,
  type IRequestScenarioDeactivationApproval,
  type IFeeScenarioListResponse,
  type ICalculateFeeRequest,
  type ICalculateFeeWithPolicyRequest,
  type ICalculateFeeResponse,
  type IFeeCalculationResult,
  type IRequestFeePolicyAssignmentApproval,
  type IRequestFeePolicyScheduleRemovalApproval
} from '@typescript/services/fee-engine';

// Session data for remaining preview operations and loaded scenario metadata.
const previewData: IFeeEngineData = {
  total: 0,
  totalPages: 0,
  scenarios: [],
  policies: [],
  schedules: [],
  requests: []
};

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

const scheduleStates: Record<
  IFeePolicyScheduleListResponse['policySchedules'][number]['status'],
  FeeScheduleState
> = {
  PREVIOUS: 'Previous',
  CURRENT: 'Current',
  FUTURE: 'Future',
  REMOVED: 'Removed'
};

const getFeeEngineOptionList = async (uri: string): Promise<string[]> => {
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

export const getFeeRecipientRoleNameList = async (): Promise<string[]> =>
  getFeeEngineOptionList(routes.getSchemeLevelSplitParticipantRoleNameList);

const mapFeePolicySchedule = (
  item: IFeePolicyScheduleListResponse['policySchedules'][number]
): IFeePolicySchedule => {
  const status = scheduleStates[item.status];
  if (!status) throw new Error('ui.fe_load_failed');

  return {
    id: item.policyScheduleId,
    scenarioId: item.scenarioId,
    policyId: item.feePolicyId,
    policyName: item.feePolicyName,
    startAt: new Date(item.startAt * 1000).toISOString(),
    status
  };
};

export const calculateScenarioFee = async (
  data: ICalculateFeeRequest
): Promise<IFeeCalculationResult> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.calculateFee;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  const response = await axios
    .post<ICalculateFeeResponse>(uri, data)
    .then((result) => result.data)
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
  return response.feeCalculationResultData;
};

export const calculateFeeWithPolicy = async (
  data: ICalculateFeeWithPolicyRequest
): Promise<IFeeCalculationResult> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.calculateFeeWithPolicy;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  const response = await axios
    .post<ICalculateFeeResponse>(uri, data)
    .then((result) => result.data)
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
  return response.feeCalculationResultData;
};

export const processFeeScenarioApproval = async ({
  requestedAction,
  approvalRequestId,
  action
}: IProcessFeeScenarioApproval): Promise<unknown> => {
  const approvalRoutes: Record<FeeEngineApprovalAction, string> = {
    CREATE_SCENARIO: routes.processScenarioCreationApproval,
    ENABLE_SCENARIO: routes.processScenarioActivationApproval,
    DISABLE_SCENARIO: routes.processScenarioDeactivationApproval,
    CREATE_FEE_POLICY: routes.processFeePolicyCreationApproval,
    ASSIGN_FEE_POLICY: routes.processFeePolicyAssignmentApproval,
    REMOVE_FEE_POLICY_SCHEDULE: routes.processFeePolicyScheduleRemovalApproval
  };
  const uri = approvalRoutes[requestedAction];
  if (!uri || !['APPROVED', 'REJECTED'].includes(action))
    throw new Error('ui.fe_approval_unavailable');
  const data = { approvalRequestId, action };
  const {
    user: { auth }
  } = store.getState();
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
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

export const templatizeFeePolicy = async (
  feePolicyId: string
): Promise<IFeePolicy> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.templatizeFeePolicy;
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  const response = await axios
    .get<IFeePolicyTemplateResponse>(uri, {
      params: { feePolicyId }
    })
    .then((result) => result.data)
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
  if (!response.formulaSet?.formulas?.length)
    throw new Error('ui.fe_policy_no_tiers');
  const policy = parseCurrentFeePolicy({
    ...response,
    formulaSet: response.formulaSet
  });
  if (!policy || policy.id !== feePolicyId)
    throw new Error('ui.fe_policy_rules_unavailable');
  previewData.policies = [
    ...previewData.policies.filter((item) => item.id !== policy.id),
    copy(policy)
  ];
  return policy;
};

export const getFeePolicyList = async (
  currency: string
): Promise<IFeePolicyListItem[]> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.getFeePolicyList;
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .get<IFeePolicyListItem[]>(uri, { params: { currency } })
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

export const getFeeApprovalList = async (): Promise<IFeeApproval[]> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.getFeeApprovalList;
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .get<IFeeApprovalListResponse>(uri)
    .then((response) => response.data.pendingApprovalList)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
};

export const getFeeScenarioList =
  async (): Promise<IFeeScenarioListResponse> => {
    const {
      user: { auth }
    } = store.getState();
    const uri = routes.getFeeScenarioList;
    const accessToken = await generateAccessToken({
      method: 'GET',
      uri,
      secret: auth?.secretKey as string
    });
    const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
    const response = await axios
      .get<IFeeScenarioListResponse>(uri)
      .then((result) => result.data)
      .catch((error: AxiosError<IApiErrorResponse>) => {
        const { code, message, ...rest } = axiosErrorHandler(error);
        if (code && message) {
          throw {
            error_code: code,
            default_error_message: getErrorMessageByCode(code),
            i18n_error_messages: null
          };
        }
        throw rest;
      });
    return response;
  };

export const getFeePolicyScheduleList = async (
  scenarioId: string
): Promise<IFeePolicyScheduleList> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.getFeePolicyScheduleList;
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  const response = await axios
    .get<IFeePolicyScheduleListResponse>(uri, { params: { scenarioId } })
    .then((result) => result.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
  const policySchedules = response.policySchedules.map(mapFeePolicySchedule);
  previewData.schedules = [
    ...previewData.schedules.filter((item) => item.scenarioId !== scenarioId),
    ...policySchedules
  ];
  return {
    policySchedules,
    total: response.total,
    totalPages: response.totalPages
  };
};

export const getCurrentFeePolicy = async (
  scenarioId: string
): Promise<IFeePolicy | null> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.getCurrentFeePolicy;
  const accessToken = await generateAccessToken({
    method: 'GET',
    uri,
    secret: auth?.secretKey as string
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  const response = await axios
    .get<ICurrentFeePolicyResponse | null>(uri, { params: { scenarioId } })
    .then((result) => result.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
  return parseCurrentFeePolicy(response);
};

export const requestFeePolicyCreationApproval = async (
  data: IRequestFeePolicyCreationApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestFeePolicyCreationApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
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

export const requestFeePolicyAssignmentApproval = async (
  data: IRequestFeePolicyAssignmentApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestFeePolicyAssignmentApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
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

export const requestFeePolicyScheduleRemovalApproval = async (
  data: IRequestFeePolicyScheduleRemovalApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestFeePolicyScheduleRemovalApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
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

export const requestScenarioCreationApproval = async (
  data: IRequestScenarioCreationApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestScenarioCreationApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
    .then((response) => response.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
};

export const requestScenarioActivationApproval = async (
  data: IRequestScenarioActivationApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestScenarioActivationApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
    .then((response) => response.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
};

export const requestScenarioDeactivationApproval = async (
  data: IRequestScenarioDeactivationApproval
): Promise<unknown> => {
  const {
    user: { auth }
  } = store.getState();
  const uri = routes.requestScenarioDeactivationApproval;
  const accessToken = await generateAccessToken({
    method: 'POST',
    uri,
    secret: auth?.secretKey as string,
    payload: data
  });
  const { axios } = AxiosRequest(accessToken, auth?.accessKey as string);
  return axios
    .post<unknown>(uri, data)
    .then((response) => response.data)
    .catch((error: AxiosError<IApiErrorResponse>) => {
      const { code, message, ...rest } = axiosErrorHandler(error);
      if (code && message) {
        throw {
          error_code: code,
          default_error_message: getErrorMessageByCode(code),
          i18n_error_messages: null
        };
      }
      throw rest;
    });
};

export const getFeeEngineData = async (): Promise<IFeeEngineData> => {
  const response = await getFeeScenarioList();
  const scenarios = response.scenarios.map((scenario) => ({
    id: scenario.id,
    name: scenario.name,
    currency: scenario.currency,
    enabled: scenario.active,
    description: scenario.description ?? '',
    precision: feeCurrencyPrecision(scenario.currency)
  }));
  // Preserve scenario metadata used by follow-up approval actions.
  const knownScenarios = new Map(
    previewData.scenarios.map((scenario) => [scenario.id, scenario])
  );
  scenarios.forEach((scenario) => knownScenarios.set(scenario.id, scenario));
  previewData.scenarios = [...knownScenarios.values()];
  return {
    ...copy(previewData),
    scenarios: copy(scenarios),
    total: response.total,
    totalPages: response.totalPages
  };
};

const requestScenarioCreation = (
  change: Extract<FeeEngineChange, { action: 'CREATE_SCENARIO' }>
) =>
  requestScenarioCreationApproval({
    currency: change.data.currency,
    scenarioName: change.data.name.trim().toUpperCase(),
    description: change.data.description
  });

const requestScenarioStatusChange = (
  change: Extract<FeeEngineChange, { action: 'SET_SCENARIO_STATUS' }>,
  scenario: IFeeScenario
) => {
  const payload = {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    currency: scenario.currency
  };
  return change.data.enabled
    ? requestScenarioActivationApproval(payload)
    : requestScenarioDeactivationApproval(payload);
};

const requestPolicyCreation = (
  change: Extract<FeeEngineChange, { action: 'ASSIGN_POLICY' }>,
  scenario: IFeeScenario
) => {
  const { draft, recipientRoles } = change.data;
  const data = previewData;
  if (!draft.name.trim()) throw new Error('ui.fe_policy_name_required');
  const source = data.policies.find((item) => item.id === draft.policyId);
  if (
    draft.source !== 'new' &&
    (!source || source.currency !== scenario.currency)
  )
    throw new Error('ui.fe_select_policy');
  const tiers = draft.source === 'existing' ? source!.tiers : draft.tiers;
  const error = validateFeeTiers(tiers, scenario.precision, recipientRoles);
  if (error) throw new Error(error);
  const effectiveAtEpoch = scheduledDateTimeToEpoch(
    draft.effectiveAt,
    draft.timezone
  );
  if (!effectiveAtEpoch || Number(effectiveAtEpoch) * 1000 <= Date.now())
    throw new Error('ui.fe_future_required');
  const effectiveAt = new Date(Number(effectiveAtEpoch) * 1000).toISOString();
  if (
    data.schedules.some(
      (item) =>
        item.scenarioId === scenario.id &&
        !item.removed &&
        item.status !== 'Removed' &&
        item.startAt === effectiveAt
    )
  )
    throw new Error('ui.fe_schedule_conflict');
  if (
    draft.source === 'existing' &&
    data.requests.some(
      (item) =>
        item.change.action === 'ASSIGN_POLICY' &&
        item.change.data.scenarioId === scenario.id &&
        item.effectiveAt === effectiveAt
    )
  )
    throw new Error('ui.fe_duplicate_request');
  if (draft.source === 'existing')
    return requestFeePolicyAssignmentApproval({
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      currency: scenario.currency,
      feePolicyId: source!.id,
      feePolicyName: source!.name,
      effectiveAt: effectiveAtEpoch
    });
  return requestFeePolicyCreationApproval(
    buildFeePolicyCreationRequest(
      scenario,
      draft,
      effectiveAtEpoch,
      recipientRoles
    )
  );
};

const createScheduleRemovalRequest = (
  change: Extract<FeeEngineChange, { action: 'REMOVE_SCHEDULE' }>,
  requestedBy: string
) => {
  const data = previewData;
  const schedule = data.schedules.find(
    (item) => item.id === change.data.scheduleId
  );
  const now = Date.now();
  const scheduleStartAt = schedule ? Date.parse(schedule.startAt) : NaN;
  if (
    !schedule ||
    !Number.isFinite(scheduleStartAt) ||
    scheduleStartAt <= now ||
    feeScheduleState(schedule, data.schedules, now) !== 'Future'
  )
    throw new Error('ui.fe_future_removal_only');
  const scenario = data.scenarios.find(
    (item) => item.id === schedule.scenarioId
  );
  if (!scenario) throw new Error('ui.fe_scenario_not_found');
  if (
    data.requests.some(
      (item) =>
        item.change.action === 'REMOVE_SCHEDULE' &&
        item.change.data.scheduleId === schedule.id
    )
  )
    throw new Error('ui.fe_duplicate_request');
  const feePolicyName =
    data.policies.find((item) => item.id === schedule.policyId)?.name ??
    schedule.policyName ??
    schedule.policyId;
  const request: IFeeEngineRequest = {
    id: `FREQ-${Date.now()}-${data.requests.length + 1}`,
    target: feePolicyName,
    scenario: scenario.name,
    currency: scenario.currency,
    requestedBy,
    requestedAt: new Date().toISOString(),
    effectiveAt: null,
    status: 'PENDING',
    change: copy(change)
  };
  return requestFeePolicyScheduleRemovalApproval({
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    currency: scenario.currency,
    feePolicyName,
    policyScheduleId: schedule.id
  }).then(() => {
    data.requests.unshift(request);
    return copy(request);
  });
};

export const requestFeeEngineChange = async (
  change: FeeEngineChange,
  requestedBy: string
): Promise<unknown> => {
  if (change.action === 'CREATE_SCENARIO')
    return requestScenarioCreation(change);

  if (change.action === 'REMOVE_SCHEDULE')
    return createScheduleRemovalRequest(change, requestedBy);

  const scenario = previewData.scenarios.find(
    (item) => item.id === change.data.scenarioId
  );
  if (!scenario) throw new Error('ui.fe_scenario_not_found');

  if (change.action === 'SET_SCENARIO_STATUS')
    return requestScenarioStatusChange(change, scenario);

  return requestPolicyCreation(change, scenario);
};
