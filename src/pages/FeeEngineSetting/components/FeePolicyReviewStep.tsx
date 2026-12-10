// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Box, Heading, SimpleGrid, Text } from '@chakra-ui/react';
import { type TFunction } from 'i18next';
import {
  type IFeePolicyDraft,
  type IFeeScenario
} from '@typescript/services/fee-engine';
import FeePolicySummary from './FeePolicySummary';

interface FeePolicyReviewStepProps {
  draft: IFeePolicyDraft;
  scenario: IFeeScenario;
  formattedEffectiveAt: string;
  policySourceLabels: Record<IFeePolicyDraft['source'], string>;
  sourcePolicyName?: string;
  t: TFunction;
}

const FeePolicyReviewStep = ({
  draft,
  scenario,
  formattedEffectiveAt,
  policySourceLabels,
  sourcePolicyName,
  t
}: FeePolicyReviewStepProps) => (
  <>
    <Heading fontSize="lg">{t('ui.fe_review_policy')}</Heading>
    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
      <Box>
        <Text color="gray.600" fontSize="sm">
          {t('ui.fe_policy_name')}
        </Text>
        <Text fontWeight="semibold" mt={1}>
          {draft.name}
        </Text>
        <Text color="gray.600" fontSize="sm" mt={3}>
          {t('ui.fe_policy_source')}
        </Text>
        <Text fontSize="sm" mt={1}>
          {policySourceLabels[draft.source]}
        </Text>
      </Box>
      <Box>
        <Text color="gray.600" fontSize="sm">
          {t('ui.fe_scenario')}
        </Text>
        <Text mt={1}>{scenario.name}</Text>
        <Text color="gray.600" fontSize="sm" mt={3}>
          {t('ui.fe_currency')}
        </Text>
        <Text mt={1}>{scenario.currency}</Text>
        <Text fontSize="sm" color="gray.600" mt={1}>
          {scenario.id}
        </Text>
      </Box>
      <Box>
        <Text color="gray.600" fontSize="sm">
          {t('ui.fe_effective_time')}
        </Text>
        <Text mt={1}>{formattedEffectiveAt}</Text>
        <Text color="gray.600" fontSize="sm" mt={3}>
          {t('ui.fe_approval')}
        </Text>
        <Text mt={1}>{t('ui.fe_approval_self_review')}</Text>
      </Box>
    </SimpleGrid>
    {draft.source === 'template' && (
      <Text color="gray.600" mt={4}>
        {t('ui.fe_new_policy_based_on', {
          policy: sourcePolicyName ?? draft.policyId
        })}
      </Text>
    )}
    <FeePolicySummary
      policy={{
        id: draft.policyId,
        name: draft.name,
        currency: scenario.currency,
        tiers: draft.tiers
      }}
      scenario={scenario}
    />
  </>
);

export default FeePolicyReviewStep;
