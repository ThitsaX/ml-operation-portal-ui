// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Flex,
  Heading,
  SimpleGrid,
  Stack,
  Text
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@helpers/errors';
import { formatEpochToTZ } from '@helpers/dateHelper';
import { defaultFeeTiers, validateFeeTiers } from '@helpers/fee-engine';
import { parseScheduledDateTime } from '@helpers/settings-date';
import {
  useGetFeePolicyList,
  useTemplatizeFeePolicy
} from '@hooks/services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IFeePolicyDraft,
  type IFeeScenario
} from '@typescript/services/fee-engine';
import FeePolicyEffectiveTimeStep from './FeePolicyEffectiveTimeStep';
import FeePolicyReviewStep from './FeePolicyReviewStep';
import FeePolicySourceStep from './FeePolicySourceStep';
import FeePolicyTiersStep from './FeePolicyTiersStep';

interface FeePolicyWizardProps {
  scenario: IFeeScenario;
  timezone: string;
  isSaving: boolean;
  onCancel: () => void;
  onSubmit: (draft: IFeePolicyDraft) => Promise<void>;
}

const FeePolicyWizard = ({
  scenario,
  timezone,
  isSaving,
  onCancel,
  onSubmit
}: FeePolicyWizardProps) => {
  const { t } = useTranslation();
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<IFeePolicyDraft>({
    source: 'new',
    policyId: '',
    name: '',
    tiers: defaultFeeTiers(scenario.currency),
    effectiveAt: '',
    timezone
  });
  const isBusy = isSaving || isSubmitting;
  const update = (changes: Partial<IFeePolicyDraft>) => {
    setDraft((value) => ({ ...value, ...changes }));
    setError('');
  };
  const policyList = useGetFeePolicyList(scenario.currency, {
    enabled: draft.source !== 'new'
  });
  const sourcePolicies = (policyList.data ?? []).filter(
    (policy) => policy.transactionCurrency === scenario.currency
  );
  const selectedSourcePolicy = sourcePolicies.find(
    (policy) => policy.id === draft.policyId
  );
  const policiesUnavailable =
    policyList.isLoading || policyList.isError || !sourcePolicies.length;
  const sourcePolicy = useTemplatizeFeePolicy(draft.policyId, {
    enabled: draft.source !== 'new' && !!selectedSourcePolicy
  });
  const sourcePolicyMatches =
    !!sourcePolicy.data &&
    sourcePolicy.data.id === draft.policyId &&
    sourcePolicy.data.currency === scenario.currency;
  const rulesUnavailable =
    sourcePolicy.isError || (sourcePolicy.isSuccess && !sourcePolicyMatches);
  const isNextDisabled =
    isBusy ||
    (step === 0 &&
      draft.source !== 'new' &&
      (policiesUnavailable ||
        (!!draft.policyId &&
          (sourcePolicy.isFetching ||
            rulesUnavailable ||
            !draft.tiers.length))));

  useEffect(() => {
    if (!sourcePolicyMatches || !sourcePolicy.data) return;
    const policy = sourcePolicy.data;
    setDraft((value) =>
      value.source !== 'new' && value.policyId === policy.id
        ? { ...value, tiers: JSON.parse(JSON.stringify(policy.tiers)) }
        : value
    );
    setError('');
  }, [sourcePolicy.data, sourcePolicyMatches, draft.source, draft.policyId]);

  const steps = [
    t('ui.fe_policy'),
    t('ui.fe_tiers_distribution'),
    t('ui.fe_effective_time'),
    t('ui.fe_review_test')
  ];

  const sourceLabels = {
    new: t('ui.fe_new_policy'),
    template: t('ui.fe_copy_policy'),
    existing: t('ui.fe_assign_existing')
  };

  const validation = () => {
    if (
      draft.source !== 'new' &&
      (!selectedSourcePolicy || policiesUnavailable)
    )
      return 'ui.fe_select_policy';
    if (draft.source !== 'new' && !draft.tiers.length)
      return 'ui.fe_policy_rules_unavailable';
    if (!draft.name.trim()) return 'ui.fe_policy_name_required';
    if (step >= 1) {
      const message = validateFeeTiers(draft.tiers, scenario.precision);
      if (message) return message;
    }
    if (step >= 2) {
      if (!moment.tz.zone(draft.timezone)) return 'ui.rp_timezone_required';
      const time = parseScheduledDateTime(draft.effectiveAt, draft.timezone);
      if (!time || Date.parse(time) <= Date.now())
        return 'ui.rp_future_required';
    }
    return '';
  };

  const hasInlineError =
    (step === 0 &&
      [
        'ui.fe_select_policy',
        'ui.fe_policy_name_required',
        'ui.fe_policy_rules_unavailable'
      ].includes(error)) ||
    (step === 2 &&
      ['ui.rp_future_required', 'ui.rp_timezone_required'].includes(error));

  const effectiveAt = parseScheduledDateTime(draft.effectiveAt, draft.timezone);
  const formattedEffectiveAt = effectiveAt
    ? formatEpochToTZ(
        Date.parse(effectiveAt),
        draft.timezone,
        'YYYY-MM-DDTHH:mm:ssZ'
      )
    : '';
    
  const renderStep = () => {
    if (step === 0)
      return (
        <FeePolicySourceStep
          draft={draft}
          scenario={scenario}
          sourceLabels={sourceLabels}
          sourcePolicies={sourcePolicies}
          selectedSourcePolicy={selectedSourcePolicy}
          policyList={policyList}
          sourcePolicy={sourcePolicy}
          policiesUnavailable={policiesUnavailable}
          rulesUnavailable={rulesUnavailable}
          error={error}
          isBusy={isBusy}
          t={t}
          onUpdate={update}
        />
      );
    if (step === 1)
      return (
        <FeePolicyTiersStep
          draft={draft}
          scenario={scenario}
          onUpdate={(tiers) => update({ tiers })}
        />
      );
    if (step === 2)
      return (
        <FeePolicyEffectiveTimeStep
          draft={draft}
          isBusy={isBusy}
          error={error}
          t={t}
          onUpdate={update}
        />
      );
    return (
      <FeePolicyReviewStep
        draft={draft}
        scenario={scenario}
        formattedEffectiveAt={formattedEffectiveAt}
        sourceLabels={sourceLabels}
        t={t}
      />
    );
  };

  return (
    <Stack
      as="fieldset"
      disabled={isBusy}
      border={0}
      p={0}
      m={0}
      minW={0}
      spacing={5}
      w="full"
      pointerEvents={isBusy ? 'none' : undefined}>
      <Button
        alignSelf="start"
        variant="ghost"
        onClick={() => {
          if (!submitting.current && !isSaving) onCancel();
        }}
        isDisabled={isBusy}>
        ← {t('ui.fe_back_scenario')}
      </Button>
      <Box>
        <Heading fontSize="xl">{t('ui.fe_create_assign')}</Heading>
        <Text color="gray.600" mt={2}>
          {scenario.name} · {scenario.currency} · {scenario.id}
        </Text>
      </Box>
      <SimpleGrid columns={{ base: 2, lg: 4 }} spacing={3}>
        {steps.map((label, index) => (
          <Box
            key={label}
            p={3}
            borderRadius="md"
            bg={index === step ? 'blue.50' : 'gray.50'}
            color={index === step ? 'blue.600' : 'gray.600'}
            fontWeight="semibold"
            aria-current={index === step ? 'step' : undefined}>
            {index + 1}. {label}
          </Box>
        ))}
      </SimpleGrid>
      <Box borderWidth="1px" borderRadius="lg" p={{ base: 3, md: 6 }}>
        <Stack spacing={5}>
          {renderStep()}
          {error && !hasInlineError && (
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              {t(error, { defaultValue: error })}
            </Alert>
          )}
          <Flex justify="space-between" gap={3}>
            <Button
              size="sm"
              variant="outline"
              isDisabled={isBusy}
              onClick={(event) => {
                if (event.detail > 1 || submitting.current || isSaving) return;
                if (!step) onCancel();
                else {
                  setStep(step - 1);
                  setError('');
                }
              }}>
              {t(step ? 'ui.fe_back' : 'ui.cancel')}
            </Button>
            <Button
              colorScheme="blue"
              isLoading={isBusy}
              isDisabled={isNextDisabled}
              onClick={async (event) => {
                if (event.detail > 1 || submitting.current || isSaving) return;
                const message = validation();
                if (message) {
                  setError(message);
                  return;
                }
                if (step < 3) {
                  setStep(step + 1);
                  return;
                }
                submitting.current = true;
                setIsSubmitting(true);
                try {
                  await onSubmit(draft);
                } catch (failure) {
                  setError(
                    failure instanceof Error
                      ? failure.message
                      : getErrorMessage(failure as IApiErrorResponse) ||
                          'ui.rp_request_failed'
                  );
                } finally {
                  submitting.current = false;
                  setIsSubmitting(false);
                }
              }}>
              {t(step < 3 ? 'ui.fe_next' : 'ui.rp_request_approval')}
            </Button>
          </Flex>
        </Stack>
      </Box>
    </Stack>
  );
};

export default FeePolicyWizard;
