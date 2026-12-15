// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  currentFeePolicyResponse,
  feePolicyListResponse,
  feeApprovalListResponse,
  feePolicyScheduleResponse
} from './fixtures/fee-engine';
import { scheduledDateTimeToEpoch } from '@helpers/settings-date';
import { createFeeScenarioSchema } from '@helpers/form/fee-engine';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import { type FeeEngineApprovalAction } from '@typescript/services/fee-engine';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  calculateFee,
  buildFeePolicyCreationRequest,
  defaultFeeTiers,
  formatFeeRecipientRoleLabel,
  getFeeSplitValueValidation,
  getFeeTierMinimumValidation,
  getFeeTierValueValidation,
  validateFeeTiers,
  feeScheduleState,
  parseCurrentFeePolicy
} from '@helpers/fee-engine';
import {
  type IFeeTier,
  type IFeePolicyDraft
} from '@typescript/services/fee-engine';

const feeRecipientRoles = [
  'schemeFeeCatalyst',
  'payeeFeeCatalyst',
  'payerFeeCatalyst'
];
const defaultTiers = () => defaultFeeTiers(feeRecipientRoles);

it('creates equal starter percentages for every backend recipient role', () => {
  const tiers = defaultFeeTiers([...feeRecipientRoles, 'merchantFeeCatalyst']);

  expect(tiers[0].splits).toEqual([
    {
      recipient: 'schemeFeeCatalyst',
      type: 'PERCENTAGE',
      value: '25',
      remainder: false
    },
    {
      recipient: 'payeeFeeCatalyst',
      type: 'PERCENTAGE',
      value: '25',
      remainder: false
    },
    {
      recipient: 'payerFeeCatalyst',
      type: 'PERCENTAGE',
      value: '25',
      remainder: false
    },
    {
      recipient: 'merchantFeeCatalyst',
      type: 'PERCENTAGE',
      value: '25',
      remainder: true
    }
  ]);
});

it('uses whole-number starter percentages and assigns the remainder to the last role', () => {
  const tiers = defaultFeeTiers(feeRecipientRoles);

  expect(tiers[0].splits.map((split) => split.value)).toEqual([
    '33',
    '33',
    '34'
  ]);
});

it('uses readable fee role labels for recipient selectors', () => {
  expect(formatFeeRecipientRoleLabel('schemeFeeCatalyst')).toBe('Scheme Fee');
  expect(formatFeeRecipientRoleLabel('payeeFeeCatalyst')).toBe('Payee Fee');
  expect(formatFeeRecipientRoleLabel('payerFeeCatalyst')).toBe('Payer Fee');
});

jest.mock('@helpers/api', () => {
  const get = jest.fn(async (uri: string) => ({
    data:
      uri === '/secured/catalyst/getFeePolicyList'
        ? []
        : uri === '/secured/catalyst/getFeePolicyScheduleList'
          ? { policySchedules: [], total: 0, totalPages: 0 }
          : uri === '/secured/catalyst/getCurrentFeePolicy'
            ? null
            : jest.requireActual<typeof import('./fixtures/fee-engine')>(
                './fixtures/fee-engine'
              ).feeScenarioResponse
  }));
  const post = jest.fn(async () => ({ data: {} }));
  return {
    __esModule: true,
    default: jest.fn(() => ({ axios: { get, post } })),
    generateAccessToken: jest.fn(async () => 'signed-token'),
    routes: {
      templatizeFeePolicy: '/secured/catalyst/templatizeFeePolicy',
      processScenarioCreationApproval:
        '/secured/catalyst/processScenarioCreationApproval',
      processScenarioActivationApproval:
        '/secured/catalyst/processScenarioActivationApproval',
      processScenarioDeactivationApproval:
        '/secured/catalyst/processScenarioDeactivationApproval',
      processFeePolicyAssignmentApproval:
        '/secured/catalyst/processFeePolicyAssignmentApproval',
      processFeePolicyScheduleRemovalApproval:
        '/secured/catalyst/processFeePolicyScheduleRemovalApproval',
      getFeeScenarioList: '/secured/catalyst/getFeeScenarioList',
      getFeePolicyList: '/secured/catalyst/getFeePolicyList',
      requestFeePolicyCreationApproval:
        '/secured/catalyst/requestFeePolicyCreationApproval',
      requestFeePolicyAssignmentApproval:
        '/secured/catalyst/requestFeePolicyAssignmentApproval',
      requestFeePolicyScheduleRemovalApproval:
        '/secured/catalyst/requestFeePolicyScheduleRemovalApproval',
      getFeeApprovalList: '/secured/catalyst/getFeeApprovalList',
      getFeePolicyScheduleList: '/secured/catalyst/getFeePolicyScheduleList',
      getCurrentFeePolicy: '/secured/catalyst/getCurrentFeePolicy',
      getSchemeLevelSplitParticipantRoleNameList:
        '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList',
      requestScenarioDeactivationApproval:
        '/secured/catalyst/requestScenarioDeactivationApproval',
      requestScenarioActivationApproval:
        '/secured/catalyst/requestScenarioActivationApproval',
      requestScenarioCreationApproval:
        '/secured/catalyst/requestScenarioCreationApproval'
    }
  };
});
jest.mock('@store', () => ({
  store: {
    getState: () => ({
      user: { auth: { accessKey: 'test-key', secretKey: 'test-secret' } }
    })
  }
}));
jest.mock('@helpers/errors', () => ({
  axiosErrorHandler: (error: unknown) => error,
  getErrorMessageByCode: () => 'Request failed',
  getErrorMessage: (error: { default_error_message?: string }) =>
    error.default_error_message
}));

describe('fee policy preview calculations', () => {
  it('returns field-level fee and split validation messages', () => {
    const tier = defaultTiers()[0];

    expect(
      getFeeTierValueValidation({ ...tier, type: 'PERCENTAGE', value: '-1' }, 2)
    ).toBe('ui.fe_invalid_percentage_fee');
    expect(
      getFeeTierValueValidation({ ...tier, type: 'FIXED', value: '-1' }, 2)
    ).toBe('ui.fe_invalid_fee');
    expect(
      getFeeTierValueValidation(
        { ...tier, type: 'PERCENTAGE', value: '101' },
        2
      )
    ).toBe('ui.fe_invalid_percentage_fee');
    expect(
      getFeeSplitValueValidation({
        ...tier.splits[0],
        value: '-1'
      })
    ).toBe('ui.fe_invalid_split');
  });

  it('returns contextual minimum validation messages in display order', () => {
    const tiers = defaultTiers().concat(defaultTiers());
    tiers[0].min = '10';
    tiers[1].min = '10';

    expect(getFeeTierMinimumValidation(tiers, 0)).toEqual({
      key: 'ui.fe_minimum_less_than_next',
      values: { tier: 1, nextTier: 2, value: '10' }
    });
    expect(getFeeTierMinimumValidation(tiers, 1)).toEqual({
      key: 'ui.fe_minimum_greater_than_previous',
      values: { tier: 2, previousTier: 1, value: '10' }
    });

    tiers[1].min = '-1';
    expect(getFeeTierMinimumValidation(tiers, 1)).toEqual({
      key: 'ui.fe_invalid_minimum_value'
    });
  });

  it('uses the generic starter tier for fee previews', () => {
    const policy = { tiers: defaultTiers() };
    expect(calculateFee(policy, '1', 2)).toEqual({
      total: '0.01',
      splits: [
        { recipient: 'schemeFeeCatalyst', value: '0.00' },
        { recipient: 'payeeFeeCatalyst', value: '0.00' },
        { recipient: 'payerFeeCatalyst', value: '0.01' }
      ]
    });
    expect(calculateFee(policy, '200000', 2).total).toBe('2000.00');
  });

  it('assigns rounding differences to the selected remainder recipient', () => {
    const tiers = defaultTiers();
    tiers[0].type = 'FIXED';
    tiers[0].value = '0.05';
    expect(calculateFee({ tiers }, '10', 2)).toEqual({
      total: '0.05',
      splits: [
        { recipient: 'schemeFeeCatalyst', value: '0.01' },
        { recipient: 'payeeFeeCatalyst', value: '0.01' },
        { recipient: 'payerFeeCatalyst', value: '0.03' }
      ]
    });
    tiers[0].type = 'PERCENTAGE';
    tiers[0].value = '1';
    tiers[0].rounding = 'HALF_UP';
    expect(calculateFee({ tiers }, '2.50', 2).total).toBe('0.03');
    tiers[0].rounding = 'HALF_DOWN';
    expect(calculateFee({ tiers }, '2.50', 2).total).toBe('0.02');
  });

  it('checks tier order, currency precision, unique recipients and percentage allocation', () => {
    const tier = (): IFeeTier => defaultTiers()[0];
    expect(validateFeeTiers([tier(), tier()], 2, feeRecipientRoles)).toBe(
      'ui.fe_invalid_minimum'
    );
    expect(
      validateFeeTiers([{ ...tier(), min: '0.001' }], 2, feeRecipientRoles)
    ).toBe('ui.fe_invalid_minimum');
    const duplicate = tier();
    duplicate.splits[1].recipient = 'schemeFeeCatalyst';
    expect(validateFeeTiers([duplicate], 2, feeRecipientRoles)).toBe(
      'ui.fe_invalid_recipients'
    );
    const invalid = tier();
    invalid.splits[0].value = '19.99';
    expect(validateFeeTiers([invalid], 2, feeRecipientRoles)).toBe(
      'ui.fe_percent_total'
    );
    invalid.splits[0].value = '33';
    invalid.splits[2].remainder = false;
    expect(validateFeeTiers([invalid], 2, feeRecipientRoles)).toBe(
      'ui.fe_remainder_required'
    );

    const dynamicRole = tier();
    dynamicRole.splits[0].recipient = 'merchantFeeCatalyst';
    expect(validateFeeTiers([dynamicRole], 2, feeRecipientRoles)).toBe(
      'ui.fe_invalid_recipients'
    );
    expect(
      validateFeeTiers([dynamicRole], 2, [
        ...feeRecipientRoles,
        'merchantFeeCatalyst'
      ])
    ).toBe('');

    const fourRecipientTier = tier();
    fourRecipientTier.splits.push({
      recipient: 'merchantFeeCatalyst',
      type: 'PERCENTAGE',
      value: '0',
      remainder: false
    });
    expect(
      validateFeeTiers([fourRecipientTier], 2, [
        ...feeRecipientRoles,
        'merchantFeeCatalyst'
      ])
    ).toBe('');
    expect(validateFeeTiers([fourRecipientTier], 2, feeRecipientRoles)).toBe(
      'ui.fe_invalid_recipients'
    );
  });

  it('requires a percentage split for percentage fee tiers', () => {
    const tier = defaultTiers()[0];
    tier.splits = tier.splits.map((split) => ({
      ...split,
      type: 'FIXED',
      remainder: false
    }));

    expect(validateFeeTiers([tier], 2, feeRecipientRoles)).toBe(
      'ui.fe_percentage_split_required'
    );
  });

  it('applies percentages after fixed allocations and rejects insufficient fee coverage', () => {
    const tiers = defaultTiers();
    tiers[0].splits = [
      { recipient: 'Hub', type: 'FIXED', value: '1', remainder: false },
      {
        recipient: 'Payer',
        type: 'PERCENTAGE',
        value: '100',
        remainder: true
      }
    ];
    expect(calculateFee({ tiers }, '200', 2).splits).toEqual([
      { recipient: 'Hub', value: '1.00' },
      { recipient: 'Payer', value: '1.00' }
    ]);
    expect(() => calculateFee({ tiers }, '1', 2)).toThrow(
      'ui.fe_fixed_coverage'
    );
  });
});

describe('Fee request validation', () => {
  let service: typeof import('@services/fee-engine');
  beforeEach(() => {
    jest.isolateModules(() => {
      service = jest.requireActual('@services/fee-engine');
    });
  });

  it('validates unavailable source policies and leaves created policies pending at the backend', async () => {
    const data = await service.getFeeEngineData();
    const draft: IFeePolicyDraft = {
      source: 'existing',
      policyId: 'FP-101',
      name: 'P2P GNF Policy v1',
      tiers: defaultTiers(),
      effectiveAt: '2099-12-08T15:12:40',
      timezone: 'UTC'
    };
    await expect(
      service.requestFeeEngineChange(
        {
          action: 'ASSIGN_POLICY',
          data: {
            scenarioId: 'SC-102',
            draft,
            recipientRoles: feeRecipientRoles
          }
        },
        'Admin'
      )
    ).rejects.toThrow('ui.fe_select_policy');
    draft.source = 'new';
    draft.policyId = '';
    draft.name = 'P2P USD Policy v1';
    draft.tiers = defaultTiers();
    const change = {
      action: 'ASSIGN_POLICY' as const,
      data: { scenarioId: 'SC-102', draft, recipientRoles: feeRecipientRoles }
    };
    await service.requestFeeEngineChange(change, 'Admin');
    expect(
      (await service.getFeeEngineData()).requests.some(
        (item) => item.change.action === 'ASSIGN_POLICY'
      )
    ).toBe(false);
    expect((await service.getFeeEngineData()).policies).toEqual(data.policies);
  });

  it('rejects schedule removals when schedule data is unavailable', async () => {
    await expect(
      service.requestFeeEngineChange(
        { action: 'REMOVE_SCHEDULE', data: { scheduleId: 'FS-2' } },
        'Admin'
      )
    ).rejects.toThrow('ui.fe_future_removal_only');
    expect((await service.getFeeEngineData()).schedules).toEqual([]);
  });
});

it('validates scenario currency against the API-provided list', () => {
  const schema = createFeeScenarioSchema(['EUR']);
  const form = { name: 'SALARY', description: '', currency: 'EUR' };
  expect(schema.safeParse(form).success).toBe(true);
  expect(schema.safeParse({ ...form, currency: 'USD' }).success).toBe(false);
  expect(createFeeScenarioSchema([]).safeParse(form).success).toBe(false);
});

describe('Fee Engine scenario API', () => {
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
        >;
      };
    };
    generateAccessToken: ReturnType<
      typeof jest.fn<(value: unknown) => Promise<string>>
    >;
  }>('@helpers/api');
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const get = api.default().axios.get;

  it('signs the GET request and maps real IDs, names, currency and active status', async () => {
    get.mockResolvedValueOnce({
      data: {
        scenarios: [
          {
            id: '123',
            name: 'Domestic Transfers',
            currency: 'MMK',
            active: true
          }
        ],
        total: 1,
        totalPages: 1
      }
    });
    const data = await service.getFeeEngineData();
    expect(api.generateAccessToken).toHaveBeenCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getFeeScenarioList',
      secret: 'test-secret'
    });
    expect(get.mock.calls.at(-1)?.[0]).toBe(
      '/secured/catalyst/getFeeScenarioList'
    );
    expect(data.scenarios).toEqual([
      expect.objectContaining({
        id: '123',
        name: 'Domestic Transfers',
        currency: 'MMK',
        precision: 2,
        enabled: true
      })
    ]);
    expect(data.total).toBe(1);
    expect(data.totalPages).toBe(1);
    expect(data.policies).toEqual([]);
    expect(data.schedules).toEqual([]);
  });

  it('posts an assignment approval with the backend assignment payload', async () => {
    const payload = {
      scenarioId: '915564747166846976',
      scenarioName: 'PERSON_TO_PERSON',
      currency: 'MMK',
      feePolicyId: '915566385822699520',
      feePolicyName: 'PERSON_TO_PERSON 4',
      effectiveAt: '1796494273'
    };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: {} });
    await service.requestFeePolicyAssignmentApproval(payload);
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestFeePolicyAssignmentApproval',
      payload
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestFeePolicyAssignmentApproval',
      secret: 'test-secret',
      payload
    });
  });

  it('posts a schedule removal approval with the backend removal payload', async () => {
    const payload = {
      scenarioId: '123',
      scenarioName: 'Testing',
      currency: 'MMK',
      feePolicyName: 'PERSON_TO_PERSON 4',
      policyScheduleId: '915566385822699520'
    };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: {} });
    await service.requestFeePolicyScheduleRemovalApproval(payload);
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestFeePolicyScheduleRemovalApproval',
      payload
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestFeePolicyScheduleRemovalApproval',
      secret: 'test-secret',
      payload
    });
  });

  it('returns an empty list without falling back to sample or previously loaded scenarios', async () => {
    get.mockResolvedValueOnce({
      data: { scenarios: [], total: 0, totalPages: 0 }
    });
    expect(await service.getFeeEngineData()).toMatchObject({
      scenarios: [],
      total: 0,
      totalPages: 0
    });
  });

  it('loads the fee recipient roles from the scheme-level API', async () => {
    get.mockResolvedValueOnce({
      data: ['schemeFeeCatalyst', 'payeeFeeCatalyst', 'payerFeeCatalyst']
    });
    expect(await service.getFeeRecipientRoleNameList()).toEqual([
      'schemeFeeCatalyst',
      'payeeFeeCatalyst',
      'payerFeeCatalyst'
    ]);
    expect(api.generateAccessToken).toHaveBeenCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList',
      secret: 'test-secret'
    });
    expect(get.mock.calls.at(-1)?.[0]).toBe(
      '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList'
    );
  });

  it('preserves inactive status if returned by the API', async () => {
    get.mockResolvedValueOnce({
      data: {
        scenarios: [
          {
            id: '456',
            name: 'Inactive scenario',
            currency: 'USD',
            active: false
          }
        ],
        total: 1,
        totalPages: 1
      }
    });
    expect((await service.getFeeEngineData()).scenarios[0].enabled).toBe(false);
  });

  it('uses the existing API error format and allows a later retry', async () => {
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(service.getFeeEngineData()).rejects.toEqual({
      error_code: 'FAILED',
      default_error_message: 'Request failed',
      i18n_error_messages: null
    });
    get.mockResolvedValueOnce({
      data: { scenarios: [], total: 0, totalPages: 0 }
    });
    expect((await service.getFeeEngineData()).scenarios).toEqual([]);
  });
});

const scenarioPost = () =>
  jest
    .requireMock<{
      default: () => {
        axios: {
          post: ReturnType<
            typeof jest.fn<(uri: string, data: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.post;

describe('Scenario creation approval API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  it('signs and posts the exact payload without creating a local preview request', async () => {
    const payload = {
      currency: 'MMK',
      scenarioName: 'PERSON_TO_GOVERNMENT',
      description: 'P2G testing'
    };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: undefined });
    await service.requestFeeEngineChange(
      {
        action: 'CREATE_SCENARIO',
        data: {
          currency: payload.currency,
          name: payload.scenarioName,
          description: payload.description
        }
      },
      'Admin'
    );
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioCreationApproval',
      payload
    );
    const api = jest.requireMock<{
      generateAccessToken: ReturnType<
        typeof jest.fn<(value: unknown) => Promise<string>>
      >;
    }>('@helpers/api');
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestScenarioCreationApproval',
      secret: 'test-secret',
      payload
    });
    expect(
      (await service.getFeeEngineData()).requests.some(
        (item) => item.change.action === 'CREATE_SCENARIO'
      )
    ).toBe(false);
  });
  it('propagates API failures and permits retry without a false local pending record', async () => {
    const post = scenarioPost();
    post.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    const payload = {
      currency: 'MMK',
      scenarioName: 'PERSON_TO_GOVERNMENT',
      description: 'P2G testing'
    };
    await expect(
      service.requestScenarioCreationApproval(payload)
    ).rejects.toMatchObject({
      error_code: 'FAILED',
      default_error_message: 'Request failed'
    });
    post.mockResolvedValueOnce({ data: {} });
    await expect(
      service.requestScenarioCreationApproval(payload)
    ).resolves.toEqual({});
  });
});

describe('Scenario activation approval API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  it('posts the string scenario ID, name and currency and signs the exact activation payload', async () => {
    const payload = {
      scenarioId: '917177295533522944',
      scenarioName: 'PERSON_TO_TESTING',
      currency: 'MMK'
    };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: undefined });
    await service.requestScenarioActivationApproval(payload);
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioActivationApproval',
      payload
    );
    const api = jest.requireMock<{
      generateAccessToken: ReturnType<
        typeof jest.fn<(value: unknown) => Promise<string>>
      >;
    }>('@helpers/api');
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestScenarioActivationApproval',
      secret: 'test-secret',
      payload
    });
  });
  it('propagates activation failures and allows retry', async () => {
    const post = scenarioPost();
    post.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(
      service.requestScenarioActivationApproval({
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      })
    ).rejects.toMatchObject({
      error_code: 'FAILED',
      default_error_message: 'Request failed'
    });
    post.mockResolvedValueOnce({ data: {} });
    await expect(
      service.requestScenarioActivationApproval({
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      })
    ).resolves.toEqual({});
  });
});

describe('Scenario deactivation approval API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  it('posts the string scenario ID, name and currency and signs the exact deactivation payload', async () => {
    const payload = {
      scenarioId: '917177295533522944',
      scenarioName: 'PERSON_TO_TESTING',
      currency: 'MMK'
    };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: undefined });
    await service.requestScenarioDeactivationApproval(payload);
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioDeactivationApproval',
      payload
    );
    const api = jest.requireMock<{
      generateAccessToken: ReturnType<
        typeof jest.fn<(value: unknown) => Promise<string>>
      >;
    }>('@helpers/api');
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestScenarioDeactivationApproval',
      secret: 'test-secret',
      payload
    });
  });
  it('propagates deactivation failures and allows retry', async () => {
    const post = scenarioPost();
    post.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(
      service.requestScenarioDeactivationApproval({
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      })
    ).rejects.toMatchObject({
      error_code: 'FAILED',
      default_error_message: 'Request failed'
    });
    post.mockResolvedValueOnce({ data: {} });
    await expect(
      service.requestScenarioDeactivationApproval({
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      })
    ).resolves.toEqual({});
  });
});

describe('Current fee policy API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
        >;
      };
    };
    generateAccessToken: ReturnType<
      typeof jest.fn<(value: unknown) => Promise<string>>
    >;
  }>('@helpers/api');
  const get = api.default().axios.get;
  it('signs the GET and preserves the full scenario ID in query parameters', async () => {
    get.mockResolvedValueOnce({ data: currentFeePolicyResponse });
    const policy = await service.getCurrentFeePolicy('915564747166846976');
    expect(policy).toMatchObject({
      id: '915566385822699520',
      name: 'PERSON_TO_PERSON 4',
      currency: 'MMK'
    });
    expect(
      policy?.tiers.map((tier) => ({
        min: tier.min,
        type: tier.type,
        value: tier.value,
        rounding: tier.rounding
      }))
    ).toEqual([
      { min: '0', type: 'PERCENTAGE', value: '10', rounding: 'DOWN' },
      { min: '100', type: 'PERCENTAGE', value: '20', rounding: 'DOWN' }
    ]);
    expect(policy?.tiers[0].splits).toEqual([
      {
        recipient: 'Payer',
        type: 'PERCENTAGE',
        value: '10',
        remainder: true
      },
      {
        recipient: 'Payee',
        type: 'PERCENTAGE',
        value: '90',
        remainder: false
      }
    ]);
    expect(get).toHaveBeenLastCalledWith(
      '/secured/catalyst/getCurrentFeePolicy',
      { params: { scenarioId: '915564747166846976' } }
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getCurrentFeePolicy',
      secret: 'test-secret'
    });
  });
  it('loads nullable formula names and uppercase API split roles', async () => {
    const formula = currentFeePolicyResponse.formulaSet.formulas[1];
    get.mockResolvedValueOnce({
      data: {
        ...currentFeePolicyResponse,
        transactionCurrency: 'USD',
        formulaSet: {
          ...currentFeePolicyResponse.formulaSet,
          formulas: [
            {
              ...formula,
              name: null,
              rounding: 'HALF_UP',
              feeSplitSet: {
                ...formula.feeSplitSet,
                splits: [
                  {
                    ...formula.feeSplitSet.splits[0],
                    role: 'HUB',
                    value: 98,
                    isRemainderRecipient: false
                  },
                  {
                    ...formula.feeSplitSet.splits[0],
                    role: 'PAYER',
                    value: 1,
                    isRemainderRecipient: true
                  },
                  { ...formula.feeSplitSet.splits[1], role: 'PAYEE', value: 1 }
                ]
              }
            }
          ]
        }
      }
    });
    const policy = await service.getCurrentFeePolicy('834751790083002368');
    expect(policy).toMatchObject({
      id: currentFeePolicyResponse.id,
      currency: 'USD',
      tiers: [
        {
          min: '0',
          value: '10',
          rounding: 'HALF_UP',
          splits: [
            { recipient: 'HUB', value: '98', remainder: false },
            { recipient: 'PAYER', value: '1', remainder: true },
            { recipient: 'PAYEE', value: '1', remainder: false }
          ]
        }
      ]
    });
  });
  it('maps the live USD policy response with PAYER_FSP and PAYEE_FSP roles', async () => {
    const response = {
      id: '834752163187314688',
      name: 'P2P_FeePolicy_USD_001',
      transactionCurrency: 'USD',
      formulaSet: {
        id: '834752163187314690',
        formulas: [
          {
            id: '834752163187314693',
            name: null,
            amountGte: 0,
            type: 'PERCENTAGE',
            value: 10,
            rounding: 'HALF_UP',
            feeSplitSet: {
              id: '834752163187314689',
              splits: [
                {
                  id: '834752163187314692',
                  role: 'HUB',
                  type: 'PERCENTAGE',
                  value: 98.9,
                  isRemainderRecipient: false
                },
                {
                  id: '834752163187314691',
                  role: 'PAYER_FSP',
                  type: 'PERCENTAGE',
                  value: 1.1,
                  isRemainderRecipient: true
                }
              ]
            }
          }
        ]
      }
    };
    get.mockResolvedValueOnce({ data: response });
    const policy = await service.getCurrentFeePolicy('834751790083002368');
    expect(policy).toMatchObject({
      id: response.id,
      name: response.name,
      currency: 'USD',
      tiers: [
        {
          min: '0',
          value: '10',
          rounding: 'HALF_UP',
          splits: [
            { recipient: 'HUB', value: '98.9', remainder: false },
            { recipient: 'PAYER_FSP', value: '1.1', remainder: true }
          ]
        }
      ]
    });
    response.formulaSet.formulas[0].feeSplitSet.splits[1].role = 'PAYEE_FSP';
    get.mockResolvedValueOnce({ data: response });
    expect(
      (await service.getCurrentFeePolicy('834751790083002368'))?.tiers[0]
        .splits[1].recipient
    ).toBe('PAYEE_FSP');
  });
  it('supports no assigned policy and propagates request errors', async () => {
    get.mockResolvedValueOnce({ data: null });
    expect(await service.getCurrentFeePolicy('123')).toBeNull();
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(service.getCurrentFeePolicy('123')).rejects.toMatchObject({
      error_code: 'FAILED'
    });
  });
  it('rejects unrecognized or invalid tier data instead of rendering an incorrect policy', async () => {
    get.mockResolvedValueOnce({ data: { unrecognized: true } });
    await expect(service.getCurrentFeePolicy('123')).rejects.toThrow(
      'ui.fe_load_failed'
    );
    get.mockResolvedValueOnce({
      data: {
        ...currentFeePolicyResponse,
        formulaSet: {
          ...currentFeePolicyResponse.formulaSet,
          formulas: [
            {
              ...currentFeePolicyResponse.formulaSet.formulas[0],
              amountGte: 'invalid'
            }
          ]
        }
      }
    });
    await expect(service.getCurrentFeePolicy('123')).rejects.toThrow(
      'ui.fe_load_failed'
    );
  });
});

describe('Fee policy schedule list API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
        >;
      };
    };
    generateAccessToken: ReturnType<
      typeof jest.fn<(value: unknown) => Promise<string>>
    >;
  }>('@helpers/api');
  const get = api.default().axios.get;
  it('preserves IDs, maps names and statuses, and converts Unix seconds exactly', async () => {
    get.mockResolvedValueOnce({ data: feePolicyScheduleResponse });
    const result = await service.getFeePolicyScheduleList('915564747166846976');
    expect(get).toHaveBeenLastCalledWith(
      '/secured/catalyst/getFeePolicyScheduleList',
      { params: { scenarioId: '915564747166846976' } }
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getFeePolicyScheduleList',
      secret: 'test-secret'
    });
    expect(result.total).toBe(4);
    expect(result.totalPages).toBe(1);
    expect(result.policySchedules.map((item) => item.status)).toEqual([
      'Previous',
      'Previous',
      'Current',
      'Future'
    ]);
    expect(result.policySchedules[0]).toMatchObject({
      id: '915565702952259584',
      policyId: '915565538082557952',
      policyName: 'PERSON_TO_PERSON 2',
      scenarioId: '915564747166846976'
    });
    expect(Date.parse(result.policySchedules[0].startAt)).toBe(1793509169000);
    expect(
      feeScheduleState(result.policySchedules[2], result.policySchedules, 0)
    ).toBe('Current');
  });
  it('handles empty lists without sample fallback and propagates errors', async () => {
    get.mockResolvedValueOnce({
      data: { policySchedules: [], total: 0, totalPages: 0 }
    });
    expect(
      await service.getFeePolicyScheduleList('915564747166846976')
    ).toEqual({ policySchedules: [], total: 0, totalPages: 0 });
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(service.getFeePolicyScheduleList('123')).rejects.toMatchObject(
      { error_code: 'FAILED' }
    );
  });
});

it('calculates the mapped API tiers at inclusive boundaries and preserves remainder allocation', () => {
  const policy = parseCurrentFeePolicy(currentFeePolicyResponse)!;
  expect(calculateFee(policy, '0', 2).total).toBe('0.00');
  expect(calculateFee(policy, '99.99', 2)).toEqual({
    total: '9.99',
    splits: [
      { recipient: 'Payer', value: '1.00' },
      { recipient: 'Payee', value: '8.99' }
    ]
  });
  expect(calculateFee(policy, '100', 2)).toEqual({
    total: '20.00',
    splits: [
      { recipient: 'Payer', value: '2.00' },
      { recipient: 'Payee', value: '18.00' }
    ]
  });
  expect(
    currentFeePolicyResponse.formulaSet.formulas.map(
      (formula) => formula.amountGte
    )
  ).toEqual([100, 0]);
});

it('preserves fixed splits and dynamically supplied recipient roles', () => {
  const response = JSON.parse(
    JSON.stringify(currentFeePolicyResponse)
  ) as typeof currentFeePolicyResponse;
  const formula = response.formulaSet.formulas[0];
  formula.type = 'FIXED';
  formula.value = 2.5;
  formula.feeSplitSet.splits = [
    {
      ...formula.feeSplitSet.splits[0],
      role: 'Hub',
      type: 'FIXED',
      value: 0.5,
      isRemainderRecipient: false
    },
    {
      ...formula.feeSplitSet.splits[1],
      role: 'Payer',
      value: 100,
      isRemainderRecipient: true
    }
  ];
  const policy = parseCurrentFeePolicy(response)!;
  expect(policy.tiers[1]).toMatchObject({
    type: 'FIXED',
    value: '2.5',
    splits: [
      { recipient: 'Hub', type: 'FIXED', value: '0.5', remainder: false },
      {
        recipient: 'Payer',
        type: 'PERCENTAGE',
        value: '100',
        remainder: true
      }
    ]
  });
  const invalid = {
    ...formula.feeSplitSet.splits[0],
    role: 'merchantFeeCatalyst'
  } as unknown as (typeof formula.feeSplitSet.splits)[number];
  expect(
    parseCurrentFeePolicy({
      ...response,
      formulaSet: {
        ...response.formulaSet,
        formulas: [
          {
            ...formula,
            feeSplitSet: { ...formula.feeSplitSet, splits: [invalid] }
          }
        ]
      }
    })?.tiers[0].splits[0].recipient
  ).toBe('merchantFeeCatalyst');
});

describe('Fee approval list API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, options?: unknown) => Promise<unknown>>
        >;
      };
    };
    generateAccessToken: ReturnType<
      typeof jest.fn<(value: unknown) => Promise<string>>
    >;
  }>('@helpers/api');
  const get = api.default().axios.get;
  it('signs the GET and unwraps pendingApprovalList without changing IDs or statuses', async () => {
    get.mockResolvedValueOnce({ data: feeApprovalListResponse });
    expect(await service.getFeeApprovalList()).toEqual(
      feeApprovalListResponse.pendingApprovalList
    );
    expect(get).toHaveBeenLastCalledWith(
      '/secured/catalyst/getFeeApprovalList'
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getFeeApprovalList',
      secret: 'test-secret'
    });
  });
  it('handles empty responses and errors without local preview records', async () => {
    get.mockResolvedValueOnce({ data: { pendingApprovalList: [] } });
    expect(await service.getFeeApprovalList()).toEqual([]);
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(service.getFeeApprovalList()).rejects.toMatchObject({
      error_code: 'FAILED'
    });
  });
});

it('sends Request Disable through the real deactivation API without changing active state locally', async () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const data = await service.getFeeEngineData();
  const scenario = data.scenarios[0];
  const post = scenarioPost();
  post.mockResolvedValueOnce({ data: {} });
  await service.requestFeeEngineChange(
    {
      action: 'SET_SCENARIO_STATUS',
      data: { scenarioId: scenario.id, enabled: false }
    },
    'Admin'
  );
  expect(post).toHaveBeenLastCalledWith(
    '/secured/catalyst/requestScenarioDeactivationApproval',
    {
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      currency: scenario.currency
    }
  );
  const after = await service.getFeeEngineData();
  expect(after.scenarios.find((row) => row.id === scenario.id)?.enabled).toBe(
    true
  );
  expect(
    after.requests.some(
      (row) =>
        row.change.action === 'SET_SCENARIO_STATUS' && !row.change.data.enabled
    )
  ).toBe(false);
});

describe('Fee scenario approval decision routing', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const cases: [FeeEngineApprovalAction, string][] = [
    ['CREATE_SCENARIO', '/secured/catalyst/processScenarioCreationApproval'],
    ['ENABLE_SCENARIO', '/secured/catalyst/processScenarioActivationApproval'],
    [
      'DISABLE_SCENARIO',
      '/secured/catalyst/processScenarioDeactivationApproval'
    ],
    [
      'ASSIGN_FEE_POLICY',
      '/secured/catalyst/processFeePolicyAssignmentApproval'
    ],
    [
      'REMOVE_FEE_POLICY_SCHEDULE',
      '/secured/catalyst/processFeePolicyScheduleRemovalApproval'
    ]
  ];
  for (const [requestedAction, uri] of cases)
    for (const action of [
      PendingApprovalStatus.APPROVED,
      PendingApprovalStatus.REJECTED
    ] as const) {
      it(
        'routes ' +
          requestedAction +
          ' ' +
          action +
          ' and signs only the decision body',
        async () => {
          const payload = { approvalRequestId: '917182086942834688', action };
          const post = scenarioPost();
          post.mockResolvedValueOnce({ data: {} });
          await service.processFeeScenarioApproval({
            ...payload,
            requestedAction
          });
          expect(post).toHaveBeenLastCalledWith(uri, payload);
          const api = jest.requireMock<{
            generateAccessToken: ReturnType<
              typeof jest.fn<(value: unknown) => Promise<string>>
            >;
          }>('@helpers/api');
          expect(api.generateAccessToken).toHaveBeenLastCalledWith({
            method: 'POST',
            uri,
            secret: 'test-secret',
            payload
          });
        }
      );
    }
  it('propagates failed decisions and rejects unknown requested actions without sending a request', async () => {
    const post = scenarioPost();
    post.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(
      service.processFeeScenarioApproval({
        requestedAction: 'CREATE_SCENARIO',
        approvalRequestId: '917182086942834688',
        action: PendingApprovalStatus.REJECTED
      })
    ).rejects.toMatchObject({ error_code: 'FAILED' });
    post.mockClear();
    await expect(
      service.processFeeScenarioApproval({
        requestedAction: 'UNKNOWN' as FeeEngineApprovalAction,
        approvalRequestId: '917182086942834688',
        action: PendingApprovalStatus.APPROVED
      })
    ).rejects.toThrow('ui.fe_approval_unavailable');
    expect(post).not.toHaveBeenCalled();
  });
});

describe('Fee policy creation request transport', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  it('signs and sends the complete nested creation payload without altering remainder flags', async () => {
    const payload: import('@typescript/services/fee-engine').IRequestFeePolicyCreationApproval =
      {
        scenarioId: '917167803440877568',
        scenarioName: 'PERSON_TO_GOVERNMENT',
        currency: 'MMK',
        policyInfo: {
          name: 'Governement Testing',
          transactionCurrency: 'MMK',
          formulaInfoList: [
            {
              name: 'Tier 1',
              amountGte: 0,
              type: 'PERCENTAGE',
              value: 10,
              rounding: 'DOWN',
              splitSetInfoList: [
                {
                  role: 'payerFeeCatalyst',
                  type: 'PERCENTAGE',
                  value: 50,
                  isRemainderRecipient: true
                },
                {
                  role: 'schemeFeeCatalyst',
                  type: 'PERCENTAGE',
                  value: 50,
                  isRemainderRecipient: false
                }
              ]
            },
            {
              name: 'Tier 2',
              amountGte: 10000,
              type: 'FIXED',
              value: 10,
              rounding: 'DOWN',
              splitSetInfoList: [
                {
                  role: 'payerFeeCatalyst',
                  type: 'FIXED',
                  value: 5,
                  isRemainderRecipient: true
                },
                {
                  role: 'schemeFeeCatalyst',
                  type: 'FIXED',
                  value: 5,
                  isRemainderRecipient: true
                }
              ]
            }
          ]
        },
        effectiveAt: '1796494273'
      };
    const post = scenarioPost();
    post.mockResolvedValueOnce({ data: {} });
    await service.requestFeePolicyCreationApproval(payload);
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestFeePolicyCreationApproval',
      payload
    );
    const api = jest.requireMock<{
      generateAccessToken: ReturnType<
        typeof jest.fn<(value: unknown) => Promise<string>>
      >;
    }>('@helpers/api');
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'POST',
      uri: '/secured/catalyst/requestFeePolicyCreationApproval',
      secret: 'test-secret',
      payload
    });
  });
  it('converts the selected timezone to epoch seconds and rejects invalid local times', () => {
    expect(
      scheduledDateTimeToEpoch('2026-12-08T15:12:40', 'Asia/Rangoon')
    ).toBe(String(Date.parse('2026-12-08T08:42:40Z') / 1000));
    expect(scheduledDateTimeToEpoch('2026-12-08T08:42:40', 'UTC')).toBe(
      String(Date.parse('2026-12-08T08:42:40Z') / 1000)
    );
    expect(
      scheduledDateTimeToEpoch('2026-03-08T02:30:00', 'America/New_York')
    ).toBeNull();
    expect(
      scheduledDateTimeToEpoch('2026-12-08T15:12:40', 'Unknown/Timezone')
    ).toBeNull();
  });
});

describe('Fee policy creation draft mapping', () => {
  const scenario = {
    id: '917167803440877568',
    name: 'PERSON_TO_GOVERNMENT',
    currency: 'MMK',
    description: '',
    precision: 2,
    enabled: true
  };
  const draft: IFeePolicyDraft = {
    source: 'new',
    policyId: '',
    name: 'Governement Testing',
    effectiveAt: '2099-12-08T15:12:40',
    timezone: 'Asia/Rangoon',
    tiers: [
      {
        min: '0',
        type: 'PERCENTAGE',
        value: '10',
        rounding: 'DOWN',
        splits: [
          {
            recipient: 'payerFeeCatalyst',
            type: 'PERCENTAGE',
            value: '50',
            remainder: true
          },
          {
            recipient: 'schemeFeeCatalyst',
            type: 'PERCENTAGE',
            value: '50',
            remainder: false
          }
        ]
      },
      {
        min: '10000',
        type: 'FIXED',
        value: '10',
        rounding: 'DOWN',
        splits: [
          {
            recipient: 'payerFeeCatalyst',
            type: 'FIXED',
            value: '5',
            remainder: false
          },
          {
            recipient: 'schemeFeeCatalyst',
            type: 'FIXED',
            value: '5',
            remainder: false
          }
        ]
      }
    ]
  };
  it('maps every nested tier and split into numeric API fields without leaking UI fields', () => {
    const payload = buildFeePolicyCreationRequest(
      scenario,
      draft,
      '1796494273',
      feeRecipientRoles
    );
    expect(payload).toEqual({
      scenarioId: '917167803440877568',
      scenarioName: 'PERSON_TO_GOVERNMENT',
      currency: 'MMK',
      policyInfo: {
        name: 'Governement Testing',
        transactionCurrency: 'MMK',
        formulaInfoList: [
          {
            name: 'Tier 1',
            amountGte: 0,
            type: 'PERCENTAGE',
            value: 10,
            rounding: 'DOWN',
            splitSetInfoList: [
              {
                role: 'payerFeeCatalyst',
                type: 'PERCENTAGE',
                value: 50,
                isRemainderRecipient: true
              },
              {
                role: 'schemeFeeCatalyst',
                type: 'PERCENTAGE',
                value: 50,
                isRemainderRecipient: false
              }
            ]
          },
          {
            name: 'Tier 2',
            amountGte: 10000,
            type: 'FIXED',
            value: 10,
            rounding: 'DOWN',
            splitSetInfoList: [
              {
                role: 'payerFeeCatalyst',
                type: 'FIXED',
                value: 5,
                isRemainderRecipient: false
              },
              {
                role: 'schemeFeeCatalyst',
                type: 'FIXED',
                value: 5,
                isRemainderRecipient: false
              }
            ]
          }
        ]
      },
      effectiveAt: '1796494273'
    });
    expect(draft.tiers[0].min).toBe('0');
  });
  it('maps copied and assigned policies through the policy approval payload', () => {
    expect(
      buildFeePolicyCreationRequest(
        scenario,
        { ...draft, source: 'template', policyId: 'SOURCE' },
        '1796494273',
        feeRecipientRoles
      ).policyInfo.name
    ).toBe(draft.name);
    expect(
      buildFeePolicyCreationRequest(
        scenario,
        { ...draft, source: 'existing', policyId: 'SOURCE' },
        '1796494273',
        feeRecipientRoles
      ).policyInfo
    ).toEqual(
      buildFeePolicyCreationRequest(
        scenario,
        { ...draft, source: 'template', policyId: 'SOURCE' },
        '1796494273',
        feeRecipientRoles
      ).policyInfo
    );
  });
  it('keeps current fixed-split validation and prevents lossy numeric conversion', () => {
    const tiers = JSON.parse(JSON.stringify(draft.tiers)) as IFeeTier[];
    tiers[1].splits[0].remainder = true;
    expect(() =>
      buildFeePolicyCreationRequest(
        scenario,
        { ...draft, tiers },
        '1796494273',
        feeRecipientRoles
      )
    ).toThrow('ui.fe_invalid_fixed_split');
    const unsafe = [{ ...draft.tiers[0], min: '9007199254740993' }];
    expect(() =>
      buildFeePolicyCreationRequest(
        scenario,
        { ...draft, tiers: unsafe },
        '1796494273',
        feeRecipientRoles
      )
    ).toThrow('ui.fe_api_number_precision');
  });
});

it('propagates policy creation API errors using the portal error format', async () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const post = scenarioPost().mockRejectedValueOnce({
    code: 'FAILED',
    message: 'Backend error'
  });
  const payload = buildFeePolicyCreationRequest(
    {
      id: '917167803440877568',
      name: 'PERSON_TO_GOVERNMENT',
      currency: 'MMK',
      description: '',
      precision: 2,
      enabled: true
    },
    {
      source: 'new',
      policyId: '',
      name: 'Policy',
      tiers: defaultTiers(),
      effectiveAt: '2099-12-08T15:12:40',
      timezone: 'Asia/Rangoon'
    },
    '1796494273',
    feeRecipientRoles
  );
  await expect(
    service.requestFeePolicyCreationApproval(payload)
  ).rejects.toMatchObject({
    error_code: 'FAILED',
    default_error_message: 'Request failed'
  });
  expect(post).toHaveBeenLastCalledWith(
    '/secured/catalyst/requestFeePolicyCreationApproval',
    payload
  );
});

it('loads an unfiltered scenario response for frontend status filtering', async () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  get.mockResolvedValueOnce({
    data: {
      scenarios: [
        {
          id: 'DISABLED-ID',
          name: 'Disabled scenario',
          currency: 'MMK',
          active: false
        },
        {
          id: 'ENABLED-ID',
          name: 'Enabled scenario',
          currency: 'USD',
          active: true
        }
      ],
      total: 2,
      totalPages: 1
    }
  });
  const data = await service.getFeeEngineData();
  expect(get.mock.calls.at(-1)?.[0]).toBe(
    '/secured/catalyst/getFeeScenarioList'
  );
  expect(data.scenarios.map((row) => row.id)).toEqual([
    'DISABLED-ID',
    'ENABLED-ID'
  ]);
  expect(data.scenarios.map((row) => row.enabled)).toEqual([false, true]);
  expect(data.total).toBe(2);
});

it('sends Request Enable through activation approval without locally changing status or creating a preview request', async () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  get.mockResolvedValue({
    data: {
      scenarios: [
        {
          id: '917177295533522944',
          name: 'PERSON_TO_TESTING',
          currency: 'MMK',
          active: false
        }
      ],
      total: 1,
      totalPages: 1
    }
  });
  const post = scenarioPost().mockResolvedValueOnce({ data: {} });
  await service.getFeeEngineData();
  await service.requestFeeEngineChange(
    {
      action: 'SET_SCENARIO_STATUS',
      data: { scenarioId: '917177295533522944', enabled: true }
    },
    'Admin'
  );
  expect(post).toHaveBeenLastCalledWith(
    '/secured/catalyst/requestScenarioActivationApproval',
    {
      scenarioId: '917177295533522944',
      scenarioName: 'PERSON_TO_TESTING',
      currency: 'MMK'
    }
  );
  const after = await service.getFeeEngineData();
  expect(after.scenarios[0].enabled).toBe(false);
  expect(
    after.requests.some((row) => row.change.action === 'SET_SCENARIO_STATUS')
  ).toBe(false);
});

describe('Currency-specific fee policy list API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  it('returns the supplied plain array and signs the request for the selected currency', async () => {
    get.mockResolvedValueOnce({ data: feePolicyListResponse });
    expect(await service.getFeePolicyList('MMK')).toEqual(
      feePolicyListResponse
    );
    expect(get).toHaveBeenLastCalledWith('/secured/catalyst/getFeePolicyList', {
      params: { currency: 'MMK' }
    });
    const api = jest.requireMock<{
      generateAccessToken: ReturnType<
        typeof jest.fn<(value: unknown) => Promise<string>>
      >;
    }>('@helpers/api');
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/getFeePolicyList',
      secret: 'test-secret'
    });
    get.mockResolvedValueOnce({ data: [] });
    expect(await service.getFeePolicyList('USD')).toEqual([]);
    expect(get).toHaveBeenLastCalledWith('/secured/catalyst/getFeePolicyList', {
      params: { currency: 'USD' }
    });
  });
  it('propagates list errors without substituting sample policies', async () => {
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(service.getFeePolicyList('MMK')).rejects.toMatchObject({
      error_code: 'FAILED'
    });
  });
});

describe('Selected fee policy API', () => {
  const service = jest.requireActual<typeof import('@services/fee-engine')>(
    '@services/fee-engine'
  );
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<
            (uri: string, body: unknown, options?: unknown) => Promise<unknown>
          >
        >;
      };
    };
    generateAccessToken: ReturnType<
      typeof jest.fn<(value: unknown) => Promise<string>>
    >;
  }>('@helpers/api');
  const get = api.default().axios.get;
  it('signs the GET, preserves the selected ID, and maps the real formulas', async () => {
    get.mockResolvedValueOnce({ data: currentFeePolicyResponse });
    const policy = await service.templatizeFeePolicy(
      currentFeePolicyResponse.id
    );
    expect(get).toHaveBeenLastCalledWith(
      '/secured/catalyst/templatizeFeePolicy',
      { params: { feePolicyId: currentFeePolicyResponse.id } }
    );
    expect(api.generateAccessToken).toHaveBeenLastCalledWith({
      method: 'GET',
      uri: '/secured/catalyst/templatizeFeePolicy',
      secret: 'test-secret'
    });
    expect(policy.tiers.map((tier) => [tier.min, tier.value])).toEqual([
      ['0', '10'],
      ['100', '20']
    ]);
    expect(policy.tiers[0].splits).toEqual([
      {
        recipient: 'Payer',
        type: 'PERCENTAGE',
        value: '10',
        remainder: true
      },
      {
        recipient: 'Payee',
        type: 'PERCENTAGE',
        value: '90',
        remainder: false
      }
    ]);
  });
  it('reports missing formulas without supplying default tiers', async () => {
    get.mockResolvedValueOnce({
      data: { ...currentFeePolicyResponse, formulaSet: null }
    });
    await expect(
      service.templatizeFeePolicy(currentFeePolicyResponse.id)
    ).rejects.toThrow('ui.fe_policy_no_tiers');
    get.mockResolvedValueOnce({
      data: {
        ...currentFeePolicyResponse,
        formulaSet: { ...currentFeePolicyResponse.formulaSet, formulas: [] }
      }
    });
    await expect(
      service.templatizeFeePolicy(currentFeePolicyResponse.id)
    ).rejects.toThrow('ui.fe_policy_no_tiers');
  });
  it('rejects a different policy and propagates API errors for retry', async () => {
    get.mockResolvedValueOnce({ data: currentFeePolicyResponse });
    await expect(service.templatizeFeePolicy('OTHER')).rejects.toThrow(
      'ui.fe_policy_rules_unavailable'
    );
    get.mockRejectedValueOnce({ code: 'FAILED', message: 'Backend error' });
    await expect(
      service.templatizeFeePolicy(currentFeePolicyResponse.id)
    ).rejects.toMatchObject({ error_code: 'FAILED' });
  });
});
