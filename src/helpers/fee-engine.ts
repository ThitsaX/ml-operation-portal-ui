// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import Decimal from 'decimal.js';
import {
  type IFeePolicy,
  type IFeePolicyDraft,
  type IFeeScenario,
  type IRequestFeePolicyCreationApproval,
  type FeeEngineApprovalAction,
  type FeeScenarioApprovalAction,
  type ICurrentFeePolicyResponse,
  type IFeeSchedule,
  type IFeeSplit,
  type IFeeTier
} from '@typescript/services/fee-engine';
import { type RateRounding } from '@typescript/services/rate-policy';

export const formatFeeRecipientRoleLabel = (role: string): string => {
  const normalizedRole = role
    .trim()
    .replace(/Catalyst$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  return normalizedRole
    .split(' ')
    .filter(Boolean)
    .map((word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
    .join(' ');
};

const roundingModes: Record<RateRounding, Decimal.Rounding> = {
  DOWN: Decimal.ROUND_DOWN,
  UP: Decimal.ROUND_UP,
  HALF_UP: Decimal.ROUND_HALF_UP,
  HALF_DOWN: Decimal.ROUND_HALF_DOWN
};

// The agreed reference uses two MMK minor units; Intl formatting can use zero.
export const feeCurrencyPrecision = (currency: string): number =>
  currency === 'MMK'
    ? 2
    : (new Intl.NumberFormat('en', {
        style: 'currency',
        currency
      }).resolvedOptions().maximumFractionDigits ?? 2);

const validAmount = (value: string) => /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value);

export type FeeTierMinimumValidation =
  | { key: 'ui.fe_invalid_minimum_value' }
  | {
      key: 'ui.fe_minimum_greater_than_previous';
      values: { tier: number; previousTier: number; value: string };
    }
  | {
      key: 'ui.fe_minimum_less_than_next';
      values: { tier: number; nextTier: number; value: string };
    };

export const getFeeTierMinimumValidation = (
  tiers: IFeeTier[],
  index: number
): FeeTierMinimumValidation | undefined => {
  const minimum = tiers[index]?.min ?? '';
  if (!validAmount(minimum)) return { key: 'ui.fe_invalid_minimum_value' };

  const value = new Decimal(minimum);
  const previous = tiers[index - 1];
  if (previous && validAmount(previous.min)) {
    const previousValue = new Decimal(previous.min);
    if (value.lte(previousValue))
      return {
        key: 'ui.fe_minimum_greater_than_previous',
        values: {
          tier: index + 1,
          previousTier: index,
          value: previous.min
        }
      };
  }

  const next = tiers[index + 1];
  if (next && validAmount(next.min)) {
    const nextValue = new Decimal(next.min);
    if (value.gte(nextValue))
      return {
        key: 'ui.fe_minimum_less_than_next',
        values: {
          tier: index + 1,
          nextTier: index + 2,
          value: next.min
        }
      };
  }

  return undefined;
};

export const getFeeTierValueValidation = (
  tier: IFeeTier,
  precision: number
): string => {
  if (tier.type === 'PERCENTAGE') {
    if (
      !validAmount(tier.value) ||
      new Decimal(tier.value || 0).lt(0) ||
      new Decimal(tier.value || 0).gt(100)
    )
      return 'ui.fe_invalid_percentage_fee';
  } else if (!validAmount(tier.value)) return 'ui.fe_invalid_fee';
  if (
    tier.type === 'FIXED' &&
    new Decimal(tier.value).decimalPlaces() > precision
  )
    return 'ui.fe_invalid_precision';
  return '';
};

export const getFeeSplitValueValidation = (split: IFeeSplit): string =>
  validAmount(split.value) ? '' : 'ui.fe_invalid_split';

const sum = (values: string[]) =>
  values.reduce((total, value) => total.plus(value), new Decimal(0));

export const defaultFeeTiers = (recipientRoles: string[]): IFeeTier[] => {
  const roles = Array.from(
    new Set(recipientRoles.map((role) => role.trim()).filter(Boolean))
  );
  if (!roles.length) return [];

  // Keep the standard roles in their established display order, then include
  // every additional backend role returned by the API.
  const preferredRoles = ['scheme', 'payee', 'payer']
    .map((fragment) =>
      roles.find((role) => role.toLowerCase().includes(fragment))
    )
    .filter((role): role is string => !!role);
  const defaultRoles = Array.from(new Set([...preferredRoles, ...roles]));
  const basePercentage = new Decimal(100)
    .div(defaultRoles.length)
    .toDecimalPlaces(0, Decimal.ROUND_DOWN);
  const values = defaultRoles.map((_, index) =>
    index === defaultRoles.length - 1
      ? new Decimal(100)
          .minus(basePercentage.times(defaultRoles.length - 1))
          .toFixed(0)
      : basePercentage.toFixed(0)
  );
  return [
    {
      min: '0',
      type: 'PERCENTAGE',
      value: '1',
      rounding: 'DOWN',
      splits: defaultRoles.map((recipient, index) => ({
        recipient,
        type: 'PERCENTAGE',
        value: values[index],
        remainder: index === defaultRoles.length - 1
      }))
    }
  ];
};

export const validateFeeTiers = (
  tiers: IFeeTier[],
  precision: number,
  recipientRoles: string[]
): string => {
  if (!tiers.length) return 'ui.fe_tier_required';
  const maximumRecipients = recipientRoles.length;
  const allowedRecipients = recipientRoles
    ? new Set(recipientRoles.map((role) => role.trim()).filter(Boolean))
    : undefined;
  let previous = new Decimal(-1);
  for (const tier of tiers) {
    if (
      !validAmount(tier.min) ||
      new Decimal(tier.min).decimalPlaces() > precision ||
      new Decimal(tier.min).lte(previous)
    )
      return 'ui.fe_invalid_minimum';
    previous = new Decimal(tier.min);
    if (
      !validAmount(tier.value) ||
      (tier.type === 'PERCENTAGE' && new Decimal(tier.value).gt(100))
    )
      return 'ui.fe_invalid_fee';
    if (
      tier.type === 'FIXED' &&
      new Decimal(tier.value).decimalPlaces() > precision
    )
      return 'ui.fe_invalid_precision';
    if (
      !tier.splits.length ||
      tier.splits.length > maximumRecipients ||
      new Set(tier.splits.map((item) => item.recipient)).size !==
        tier.splits.length ||
      tier.splits.some(
        (item) =>
          !item.recipient ||
          !item.recipient.trim() ||
          (!!allowedRecipients && !allowedRecipients.has(item.recipient.trim()))
      )
    )
      return 'ui.fe_invalid_recipients';
    if (tier.splits.some((item) => !validAmount(item.value)))
      return 'ui.fe_invalid_split';
    const fixed = tier.splits.filter((item) => item.type === 'FIXED');
    if (
      fixed.some(
        (item) =>
          item.remainder || new Decimal(item.value).decimalPlaces() > precision
      )
    )
      return 'ui.fe_invalid_fixed_split';
    const percentages = tier.splits.filter(
      (item) => item.type === 'PERCENTAGE'
    );
    if (tier.type === 'PERCENTAGE' && !percentages.length)
      return 'ui.fe_percentage_split_required';
    if (
      percentages.length &&
      !sum(percentages.map((item) => item.value)).eq(100)
    )
      return 'ui.fe_percent_total';
    if (
      percentages.length > 1 &&
      percentages.filter((item) => item.remainder).length !== 1
    )
      return 'ui.fe_remainder_required';
    if (
      tier.type === 'FIXED' &&
      (sum(fixed.map((item) => item.value)).gt(tier.value) ||
        (!percentages.length &&
          !sum(fixed.map((item) => item.value)).eq(tier.value)))
    )
      return 'ui.fe_fixed_total';
  }
  return '';
};

export const calculateFee = (
  policy: Pick<IFeePolicy, 'tiers'>,
  amount: string,
  precision: number
) => {
  if (!validAmount(amount) || new Decimal(amount).decimalPlaces() > precision)
    throw new Error('ui.fe_invalid_amount');
  const policyRecipients = Array.from(
    new Set(
      policy.tiers.flatMap((tier) =>
        tier.splits.map((split) => split.recipient.trim()).filter(Boolean)
      )
    )
  );
  const validation = validateFeeTiers(
    policy.tiers,
    precision,
    policyRecipients
  );
  if (validation) throw new Error(validation);
  const tier = [...policy.tiers]
    .reverse()
    .find((item) => new Decimal(amount).gte(item.min));
  if (!tier) throw new Error('ui.fe_no_coverage');
  const rawFee =
    tier.type === 'FIXED'
      ? new Decimal(tier.value)
      : new Decimal(amount).times(tier.value).div(100);
  const total = rawFee.toDecimalPlaces(precision, roundingModes[tier.rounding]);
  const fixedTotal = sum(
    tier.splits
      .filter((item) => item.type === 'FIXED')
      .map((item) => item.value)
  );
  if (
    fixedTotal.gt(total) ||
    (tier.splits.every((item) => item.type === 'FIXED') &&
      !fixedTotal.eq(total))
  )
    throw new Error('ui.fe_fixed_coverage');
  const remaining = total.minus(fixedTotal);
  const percentageSplitCount = tier.splits.filter(
    (item) => item.type === 'PERCENTAGE'
  ).length;
  const allocations = tier.splits.map((item) => ({
    recipient: item.recipient,
    value:
      item.type === 'FIXED'
        ? new Decimal(item.value)
        : remaining
            .times(item.value)
            .div(100)
            .toDecimalPlaces(precision, Decimal.ROUND_DOWN)
  }));
  const remainder = tier.splits.findIndex(
    (item) =>
      item.remainder ||
      (percentageSplitCount === 1 && item.type === 'PERCENTAGE')
  );
  if (remainder >= 0)
    allocations[remainder].value = allocations[remainder].value.plus(
      total.minus(
        allocations.reduce(
          (value, item) => value.plus(item.value),
          new Decimal(0)
        )
      )
    );
  return {
    total: total.toFixed(precision),
    splits: Array.from(
      new Set(
        policy.tiers.flatMap((item) =>
          item.splits.map((split) => split.recipient)
        )
      )
    ).map((recipient) => ({
      recipient,
      value: (
        allocations.find((item) => item.recipient === recipient)?.value ??
        new Decimal(0)
      ).toFixed(precision)
    }))
  };
};

export const feeScheduleState = (
  schedule: IFeeSchedule,
  schedules: IFeeSchedule[],
  now: number
) => {
  if (schedule.status) return schedule.status;
  if (schedule.removed) return 'Removed';
  if (Date.parse(schedule.startAt) > now) return 'Future';
  const current = schedules
    .filter(
      (item) =>
        item.scenarioId === schedule.scenarioId &&
        !item.removed &&
        Date.parse(item.startAt) <= now
    )
    .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0];
  return current?.id === schedule.id ? 'Current' : 'Previous';
};

export const parseCurrentFeePolicy = (
  policy: ICurrentFeePolicyResponse | null
): IFeePolicy | null => {
  if (!policy) return null;
  if (!Array.isArray(policy.formulaSet?.formulas))
    throw new Error('ui.fe_load_failed');
  return {
    id: policy.id,
    name: policy.name,
    currency: policy.transactionCurrency,
    tiers: policy.formulaSet.formulas
      .map((formula) => {
        if (
          !Number.isFinite(formula.amountGte) ||
          !Number.isFinite(formula.value)
        )
          throw new Error('ui.fe_load_failed');
        return {
          min: String(formula.amountGte),
          type: formula.type,
          value: String(formula.value),
          rounding: formula.rounding,
          splits: formula.feeSplitSet.splits.map((split) => {
            const recipient = split.role.trim();
            if (!recipient) throw new Error('ui.fe_load_failed');
            return {
              recipient,
              type: split.type,
              value: String(split.value),
              remainder: split.isRemainderRecipient
            };
          })
        };
      })
      .sort((first, second) => new Decimal(first.min).comparedTo(second.min))
  };
};

export const isFeeScenarioApprovalAction = (
  action: string
): action is FeeScenarioApprovalAction =>
  ['CREATE_SCENARIO', 'ENABLE_SCENARIO', 'DISABLE_SCENARIO'].includes(action);

export const getFeeEngineApprovalAction = (
  action: string
): FeeEngineApprovalAction | null => {
  const normalized = action
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (isFeeScenarioApprovalAction(normalized)) return normalized;
  if (normalized.includes('SCENARIO')) {
    if (normalized.includes('CREAT')) return 'CREATE_SCENARIO';
    if (normalized.includes('DISABLE') || normalized.includes('DEACTIVAT'))
      return 'DISABLE_SCENARIO';
    if (normalized.includes('ENABLE') || normalized.includes('ACTIVAT'))
      return 'ENABLE_SCENARIO';
  }
  if (
    ['ASSIGN_FEE_POLICY', 'ASSIGN_POLICY', 'ASSIGN_EXISTING_POLICY'].includes(
      normalized
    )
  )
    return 'ASSIGN_FEE_POLICY';
  if (normalized.includes('CREAT') && normalized.includes('POLICY'))
    return 'CREATE_FEE_POLICY';
  if (
    normalized.includes('REMOV') &&
    (normalized.includes('SCHEDULE') || normalized.includes('POLICY'))
  )
    return 'REMOVE_FEE_POLICY_SCHEDULE';
  return null;
};

const feePolicyApiNumber = (value: string): number => {
  const decimal = new Decimal(value);
  const number = decimal.toNumber();
  if (!Number.isFinite(number) || !new Decimal(number).eq(decimal))
    throw new Error('ui.fe_api_number_precision');
  return number;
};

export const buildFeePolicyCreationRequest = (
  scenario: IFeeScenario,
  draft: IFeePolicyDraft,
  effectiveAt: string,
  recipientRoles: string[]
): IRequestFeePolicyCreationApproval => {
  if (!draft.name.trim()) throw new Error('ui.fe_policy_name_required');
  const validation = validateFeeTiers(
    draft.tiers,
    scenario.precision,
    recipientRoles
  );
  if (validation) throw new Error(validation);
  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    currency: scenario.currency,
    policyInfo: {
      name: draft.name.trim(),
      transactionCurrency: scenario.currency,
      formulaInfoList: draft.tiers.map((tier, index) => ({
        name: 'Tier ' + (index + 1),
        amountGte: feePolicyApiNumber(tier.min),
        type: tier.type,
        value: feePolicyApiNumber(tier.value),
        rounding: tier.rounding,
        splitSetInfoList: tier.splits.map((split) => ({
          role: split.recipient,
          type: split.type,
          value: feePolicyApiNumber(split.value),
          isRemainderRecipient:
            split.remainder ||
            (tier.splits.filter((item) => item.type === 'PERCENTAGE').length ===
              1 &&
              split.type === 'PERCENTAGE')
        }))
      }))
    },
    effectiveAt
  };
};
