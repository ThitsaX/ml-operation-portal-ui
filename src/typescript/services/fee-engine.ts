// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { type PendingApprovalStatus } from './pending-approvals';
import { type RateRounding } from './rate-policy';

export type FeeType = 'FIXED' | 'PERCENTAGE';

export type FeeRecipient = 'Hub' | 'Payee FSP' | 'Payer FSP';

export interface IFeeSplit {
  recipient: FeeRecipient;
  type: FeeType;
  value: string;
  remainder: boolean;
}

export interface IFeeTier {
  min: string;
  type: FeeType;
  value: string;
  rounding: RateRounding;
  splits: IFeeSplit[];
}

export interface IFeePolicy {
  id: string;
  name: string;
  currency: string;
  tiers: IFeeTier[];
}

export interface IFeeScenario {
  id: string;
  name: string;
  description: string;
  currency: string;
  precision: number;
  enabled: boolean;
}

export interface ICalculateFeeRequest {
  amount: string;
  currency: string;
  scenario: string;
}

export interface ICalculateFeeWithPolicyRequest {
  amount: string;
  feePolicyId: string;
}

export interface IFeeCalculationSplit {
  amount: string | number;
  currency?: string;
}

export interface IFeeCalculationResult {
  totalFeeAmount: string | number;
  feeCurrency?: string;
  feeSplits?: Record<string, IFeeCalculationSplit | string | number>;
}

export interface ICalculateFeeResponse {
  feeCalculationResultData: IFeeCalculationResult;
}

export type FeeScheduleState = 'Previous' | 'Current' | 'Future' | 'Removed';

export interface IFeeSchedule {
  id: string;
  scenarioId: string;
  policyId: string;
  startAt: string;
  removed?: boolean;
  policyName?: string;
  status?: FeeScheduleState;
}

export interface IFeePolicyDraft {
  source: 'new' | 'template' | 'existing';
  policyId: string;
  name: string;
  tiers: IFeeTier[];
  effectiveAt: string;
  timezone: string;
}

export type FeeEngineChange =
  | {
      action: 'CREATE_SCENARIO';
      data: { name: string; description: string; currency: string };
    }
  | {
      action: 'ASSIGN_POLICY';
      data: { scenarioId: string; draft: IFeePolicyDraft };
    }
  | {
      action: 'SET_SCENARIO_STATUS';
      data: { scenarioId: string; enabled: boolean };
    }
  | { action: 'REMOVE_SCHEDULE'; data: { scheduleId: string } };

export interface IFeeEngineRequest {
  id: string;
  target: string;
  scenario: string;
  currency: string;
  requestedBy: string;
  requestedAt: string;
  effectiveAt: string | null;
  status: 'PENDING';
  change: FeeEngineChange;
}

export interface IFeeEngineData {
  total: number;
  totalPages: number;
  scenarios: IFeeScenario[];
  policies: IFeePolicy[];
  schedules: IFeeSchedule[];
  requests: IFeeEngineRequest[];
}

export interface IFeeScenarioListItem {
  id: string;
  name: string;
  currency: string;
  description?: string | null;
  active: boolean;
}

export interface IFeeScenarioListResponse {
  scenarios: IFeeScenarioListItem[];
  total: number;
  totalPages: number;
}

export interface IRequestScenarioCreationApproval {
  currency: string;
  scenarioName: string;
  description: string;
}

export interface IRequestScenarioActivationApproval {
  scenarioId: string;
  scenarioName: string;
  currency: string;
}

export interface IRequestScenarioDeactivationApproval {
  scenarioId: string;
  scenarioName: string;
  currency: string;
}

export interface IFeePolicySchedule extends IFeeSchedule {
  policyName: string;
  status: FeeScheduleState;
}

export interface IFeePolicyScheduleListResponse {
  policySchedules: {
    scenarioId: string;
    policyScheduleId: string;
    feePolicyId: string;
    feePolicyName: string;
    startAt: number;
    status: 'PREVIOUS' | 'CURRENT' | 'FUTURE' | 'REMOVED';
  }[];
  total: number;
  totalPages: number;
}

export interface IFeePolicyScheduleList {
  policySchedules: IFeePolicySchedule[];
  total: number;
  totalPages: number;
}

export interface ICurrentFeePolicyResponse {
  id: string;
  name: string;
  transactionCurrency: string;
  formulaSet: {
    id: string;
    formulas: {
      id: string;
      name: string | null;
      amountGte: number;
      type: FeeType;
      value: number;
      rounding: RateRounding;
      feeSplitSet: {
        id: string;
        splits: {
          id: string;
          role:
            | 'Hub'
            | 'Payer'
            | 'Payee'
            | 'HUB'
            | 'PAYER'
            | 'PAYEE'
            | 'PAYER_FSP'
            | 'PAYEE_FSP'
            | 'payerFeeCatalyst'
            | 'payeeFeeCatalyst'
            | 'schemeFeeCatalyst'
            | 'PayerFeeCatalyst'
            | 'PayeeFeeCatalyst'
            | 'SchemeFeeCatalyst';
          type: FeeType;
          value: number;
          isRemainderRecipient: boolean;
        }[];
      };
    }[];
  };
}

export interface IFeeApproval {
  approvalRequestId: string;
  requestedAction: string;
  scenario: string;
  currency: string;
  policyTarget: string | null;
  requestedBy: string;
  requestedDateTime: number;
  respondedBy: string | null;
  respondedDateTime: number | null;
  action: PendingApprovalStatus;
  requestCategory: string;
  applicationStatus: string;
}

export interface IFeeApprovalListResponse {
  pendingApprovalList: IFeeApproval[];
}

export type FeeScenarioApprovalAction =
  | 'CREATE_SCENARIO'
  | 'ENABLE_SCENARIO'
  | 'DISABLE_SCENARIO';

export type FeeEngineApprovalAction =
  | FeeScenarioApprovalAction
  | 'CREATE_FEE_POLICY'
  | 'ASSIGN_FEE_POLICY'
  | 'REMOVE_FEE_POLICY_SCHEDULE';

export type FeeApprovalDecision =
  | PendingApprovalStatus.APPROVED
  | PendingApprovalStatus.REJECTED;

export interface IProcessFeeScenarioApproval {
  requestedAction: FeeEngineApprovalAction;
  approvalRequestId: string;
  action: FeeApprovalDecision;
}

export type FeePolicyCreationSplitRole =
  | 'payerFeeCatalyst'
  | 'payeeFeeCatalyst'
  | 'schemeFeeCatalyst';

export interface IRequestFeePolicyCreationApproval {
  scenarioId: string;
  scenarioName: string;
  currency: string;
  policyInfo: {
    name: string;
    transactionCurrency: string;
    formulaInfoList: {
      name: string;
      amountGte: number;
      type: FeeType;
      value: number;
      rounding: RateRounding;
      splitSetInfoList: {
        role: FeePolicyCreationSplitRole;
        type: FeeType;
        value: number;
        isRemainderRecipient: boolean;
      }[];
    }[];
  };
  effectiveAt: string;
}

export interface IRequestFeePolicyAssignmentApproval {
  scenarioId: string;
  scenarioName: string;
  currency: string;
  feePolicyId: string;
  feePolicyName: string;
  effectiveAt: string;
}

export interface IRequestFeePolicyScheduleRemovalApproval {
  scenarioId: string;
  scenarioName: string;
  currency: string;
  feePolicyName: string;
  policyScheduleId: string;
}

export interface IFeePolicyListItem {
  id: string;
  name: string;
  transactionCurrency: string;
}

export interface IFeePolicyTemplateResponse extends Omit<
  ICurrentFeePolicyResponse,
  'formulaSet'
> {
  formulaSet: ICurrentFeePolicyResponse['formulaSet'] | null;
}
