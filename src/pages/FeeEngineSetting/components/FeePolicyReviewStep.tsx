// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { Box, Heading, SimpleGrid, Text } from '@chakra-ui/react';
import { type TFunction } from 'i18next';
import { type IFeePolicyDraft, type IFeeScenario } from '@typescript/services/fee-engine';
import FeePolicySummary from './FeePolicySummary';

interface FeePolicyReviewStepProps {
  draft: IFeePolicyDraft;
  scenario: IFeeScenario;
  formattedEffectiveAt: string;
  sourceLabels: Record<IFeePolicyDraft['source'], string>;
  t: TFunction;
}

const FeePolicyReviewStep = ({
  draft,
  scenario,
  formattedEffectiveAt,
  sourceLabels,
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
        <Text fontSize="sm" mt={1}>
          {sourceLabels[draft.source]}
        </Text>
      </Box>
      <Box>
        <Text color="gray.600" fontSize="sm">
          {t('ui.fe_scenario')}
        </Text>
        <Text mt={1}>
          {scenario.name} · {scenario.currency}
        </Text>
      </Box>
      <Box>
        <Text color="gray.600" fontSize="sm">
          {t('ui.fe_effective_time')}
        </Text>
        <Text mt={1}>{formattedEffectiveAt}</Text>
      </Box>
    </SimpleGrid>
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
