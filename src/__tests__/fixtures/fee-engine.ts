// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import { type IFeeScenarioListResponse } from '@typescript/services/fee-engine';

export const feeScenarioResponse: IFeeScenarioListResponse = {
  scenarios: [
    { id: 'SC-101', name: 'PERSON_TO_PERSON', currency: 'GNF', active: true },
    { id: 'SC-102', name: 'PERSON_TO_PERSON', currency: 'USD', active: true },
    { id: 'SC-103', name: 'PERSON_TO_BUSINESS', currency: 'GNF', active: true },
    { id: 'SC-104', name: 'PERSON_TO_BUSINESS', currency: 'USD', active: true }
  ],
  total: 4,
  totalPages: 1
};

export const currentFeePolicy: import('@typescript/services/fee-engine').IFeePolicy =
  {
    id: 'FP-CURRENT',
    name: 'Current API Policy',
    currency: 'USD',
    tiers: [
      {
        min: '1',
        type: 'FIXED',
        value: '1000',
        rounding: 'DOWN',
        splits: [
          {
            recipient: 'Hub',
            type: 'PERCENTAGE',
            value: '20',
            remainder: false
          },
          {
            recipient: 'Payee FSP',
            type: 'PERCENTAGE',
            value: '30',
            remainder: false
          },
          {
            recipient: 'Payer FSP',
            type: 'PERCENTAGE',
            value: '50',
            remainder: true
          }
        ]
      }
    ]
  };

export const feePolicyScheduleResponse: import('@typescript/services/fee-engine').IFeePolicyScheduleListResponse =
  {
    policySchedules: [
      {
        scenarioId: '915564747166846976',
        policyScheduleId: '915565702952259584',
        feePolicyId: '915565538082557952',
        feePolicyName: 'PERSON_TO_PERSON 2',
        startAt: 1793509169,
        status: 'PREVIOUS'
      },
      {
        scenarioId: '915564747166846976',
        policyScheduleId: '915565295932805120',
        feePolicyId: '915565130928885760',
        feePolicyName: 'PERSON_TO_PERSON 1',
        startAt: 1796101169,
        status: 'PREVIOUS'
      },
      {
        scenarioId: '915564747166846976',
        policyScheduleId: '915566428973699072',
        feePolicyId: '915566385822699520',
        feePolicyName: 'PERSON_TO_PERSON 4',
        startAt: 1796101413,
        status: 'CURRENT'
      },
      {
        scenarioId: '915564747166846976',
        policyScheduleId: '915566227378671616',
        feePolicyId: '915566160282390528',
        feePolicyName: 'PERSON_TO_PERSON 3',
        startAt: 1825045169,
        status: 'FUTURE'
      }
    ],
    total: 4,
    totalPages: 1
  };

export const currentFeePolicyResponse: import('@typescript/services/fee-engine').ICurrentFeePolicyResponse =
  {
    id: '915566385822699520',
    name: 'PERSON_TO_PERSON 4',
    transactionCurrency: 'MMK',
    formulaSet: {
      id: '915566385822699521',
      formulas: [
        {
          id: '915566385831088129',
          name: '>=100',
          amountGte: 100,
          type: 'PERCENTAGE',
          value: 20,
          rounding: 'DOWN',
          feeSplitSet: {
            id: '915565492016517120',
            splits: [
              {
                id: '915565492016517121',
                role: 'Payer',
                type: 'PERCENTAGE',
                value: 10,
                isRemainderRecipient: true
              },
              {
                id: '915565492016517122',
                role: 'Payee',
                type: 'PERCENTAGE',
                value: 90,
                isRemainderRecipient: false
              }
            ]
          }
        },
        {
          id: '915566385831088128',
          name: '>=0',
          amountGte: 0,
          type: 'PERCENTAGE',
          value: 10,
          rounding: 'DOWN',
          feeSplitSet: {
            id: '915565492016517120',
            splits: [
              {
                id: '915565492016517121',
                role: 'Payer',
                type: 'PERCENTAGE',
                value: 10,
                isRemainderRecipient: true
              },
              {
                id: '915565492016517122',
                role: 'Payee',
                type: 'PERCENTAGE',
                value: 90,
                isRemainderRecipient: false
              }
            ]
          }
        }
      ]
    }
  };

export const feeApprovalListResponse: import('@typescript/services/fee-engine').IFeeApprovalListResponse =
  {
    pendingApprovalList: [
      {
        approvalRequestId: '917143555025117184',
        requestedAction: 'CREATE_SCENARIO',
        scenario: 'PERSON_TO_GOVERNMENT',
        currency: 'MMK',
        policyTarget: null,
        requestedBy: 'moemoe@gmail.com',
        requestedDateTime: 1796477463,
        respondedBy: null,
        respondedDateTime: null,
        action: PendingApprovalStatus.PENDING,
        requestCategory: 'FEE',
        applicationStatus: 'Awaiting approval'
      }
    ]
  };

export const feePolicyListResponse: import('@typescript/services/fee-engine').IFeePolicyListItem[] =
  [
    {
      id: '915566385822699520',
      name: 'PERSON_TO_PERSON 4',
      transactionCurrency: 'MMK'
    },
    {
      id: '915566160282390528',
      name: 'PERSON_TO_PERSON 3',
      transactionCurrency: 'MMK'
    },
    {
      id: '915565538082557952',
      name: 'PERSON_TO_PERSON 2',
      transactionCurrency: 'MMK'
    },
    {
      id: '915565130928885760',
      name: 'PERSON_TO_PERSON 1',
      transactionCurrency: 'MMK'
    }
  ];
