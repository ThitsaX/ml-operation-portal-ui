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

export const formatFeeRecipientRoleForCreation = (role: string): string => {
  const normalizedRole = role.trim();
  return normalizedRole
    ? `${normalizedRole.charAt(0).toUpperCase()}${normalizedRole.slice(1)}`
    : normalizedRole;
};

export const getFeeRecipientOptions = (roles: string[]) => {
  const optionsByLabel = new Map<
    string,
    { value: string; label: string }
  >();
  roles.forEach((role) => {
    const value = role.trim();
    if (!value) return;
    const label = formatFeeRecipientRoleLabel(value);
    const labelKey = label.toLocaleLowerCase();
    if (!optionsByLabel.has(labelKey))
      optionsByLabel.set(labelKey, { value, label });
  });
  return Array.from(optionsByLabel.values());
};

export const normalizeFeeRecipientRoles = (
  tiers: IFeeTier[],
  roles: string[]
): IFeeTier[] => {
  const options = getFeeRecipientOptions(roles);
  const roleByValue = new Map(
    options.map((option) => [option.value.toLocaleLowerCase(), option.value])
  );
  const roleByLabel = new Map(
    options.map((option) => [option.label.toLocaleLowerCase(), option.value])
  );

  return tiers.map((tier) => ({
    ...tier,
    splits: tier.splits.map((split) => {
      const value = split.recipient.trim();
      const canonicalRole =
        roleByValue.get(value.toLocaleLowerCase()) ??
        roleByLabel.get(value.toLocaleLowerCase()) ??
        roleByLabel.get(formatFeeRecipientRoleLabel(value).toLocaleLowerCase());
      return canonicalRole
        ? { ...split, recipient: canonicalRole }
        : split;
    })
  }));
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

export const getFeeSplitValueValidation = (
  split: IFeeSplit,
  precision?: number
): string => {
  if (!validAmount(split.value)) return 'ui.fe_invalid_split';
  if (
    split.type === 'FIXED' &&
    precision !== undefined &&
    new Decimal(split.value).decimalPlaces() > precision
  )
    return 'ui.fe_invalid_precision';
  return '';
};

const sum = (values: string[]) =>
  values.reduce((total, value) => total.plus(value), new Decimal(0));

export const defaultFeeTiers = (
  recipientRoles: string[],
  roundingTypes: string[]
): IFeeTier[] => {
  const roles = Array.from(
    new Set(recipientRoles.map((role) => role.trim()).filter(Boolean))
  );
  const defaultRounding = roundingTypes
    .find((rounding) => rounding.trim())
    ?.trim();
  if (!roles.length || !defaultRounding) return [];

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
      rounding: defaultRounding,
      splits: defaultRoles.map((recipient, index) => ({
        recipient,
        type: 'PERCENTAGE',
        value: values[index],
        remainder: index === defaultRoles.length - 1
      }))
    }
  ];
};

const validateTierAmounts = (
  tier: IFeeTier,
  precision: number,
  previousMinimum: Decimal
): string => {
  if (!validAmount(tier.min)) return 'ui.fe_invalid_minimum';
  const minimum = new Decimal(tier.min);
  if (minimum.decimalPlaces() > precision || minimum.lte(previousMinimum))
    return 'ui.fe_invalid_minimum';

  if (!validAmount(tier.value)) return 'ui.fe_invalid_fee';
  const feeValue = new Decimal(tier.value);
  if (tier.type === 'PERCENTAGE' && feeValue.gt(100))
    return 'ui.fe_invalid_fee';
  if (tier.type === 'FIXED' && feeValue.decimalPlaces() > precision)
    return 'ui.fe_invalid_precision';

  return '';
};

const validateTierRecipients = (
  tier: IFeeTier,
  maximumRecipients: number,
  allowedRecipients: Set<string>
): string => {
  const hasDuplicateRecipients =
    new Set(tier.splits.map((item) => item.recipient)).size !==
    tier.splits.length;
  const hasInvalidRecipient = tier.splits.some(
    (item) =>
      !item.recipient ||
      !item.recipient.trim() ||
      !allowedRecipients.has(item.recipient.trim())
  );

  if (
    !tier.splits.length ||
    tier.splits.length > maximumRecipients ||
    hasDuplicateRecipients ||
    hasInvalidRecipient
  )
    return 'ui.fe_invalid_recipients';

  return '';
};

const validateTierSplitConfiguration = (
  tier: IFeeTier,
  precision: number
): string => {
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

  if (tier.type === 'FIXED') {
    const fixedTotal = sum(fixed.map((item) => item.value));
    if (
      fixedTotal.gt(tier.value) ||
      (!percentages.length && !fixedTotal.eq(tier.value))
    )
      return 'ui.fe_fixed_total';
  }

  return '';
};

export const validateFeeTiers = (
  tiers: IFeeTier[],
  precision: number,
  recipientRoles: string[]
): string => {
  if (!tiers.length) return 'ui.fe_tier_required';
  const maximumRecipients = recipientRoles.length;
  const allowedRecipients = new Set(
    recipientRoles.map((role) => role.trim()).filter(Boolean)
  );
  let previous = new Decimal(-1);
  for (const tier of tiers) {
    const amountError = validateTierAmounts(tier, precision, previous);
    if (amountError) return amountError;
    previous = new Decimal(tier.min);
    const recipientError = validateTierRecipients(
      tier,
      maximumRecipients,
      allowedRecipients
    );
    if (recipientError) return recipientError;
    const splitError = validateTierSplitConfiguration(tier, precision);
    if (splitError) return splitError;
  }
  return '';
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
          role: formatFeeRecipientRoleForCreation(split.recipient),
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
