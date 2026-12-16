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
  Text,
  useToast
} from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import moment from 'moment-timezone';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft } from 'react-icons/fi';
import { getErrorMessage } from '@helpers/errors';
import { formatEpochToTZ } from '@helpers/dateHelper';
import {
  defaultFeeTiers,
  normalizeFeeRecipientRoles,
  validateFeeTiers
} from '@helpers/fee-engine';
import { parseScheduledDateTime } from '@helpers/settings-date';
import {
  useGetFeePolicyList,
  useGetFeeRecipientRoleNameList,
  useTemplatizeFeePolicy
} from '@hooks/services/fee-engine';
import { useGetRoundingTypeList } from '@hooks/services/rate-policy';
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
  onSubmit: (draft: IFeePolicyDraft, recipientRoles: string[]) => Promise<void>;
}

const FeePolicyWizard = ({
  scenario,
  timezone,
  isSaving,
  onCancel,
  onSubmit
}: FeePolicyWizardProps) => {
  const { t } = useTranslation();
  const toast = useToast();
  const submissionInProgress = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [wizardError, setWizardError] = useState('');
  const recipientRoles = useGetFeeRecipientRoleNameList();
  const roundingTypes = useGetRoundingTypeList();
  const [draft, setDraft] = useState<IFeePolicyDraft>({
    source: 'new',
    policyId: '',
    name: '',
    tiers: [],
    effectiveAt: '',
    timezone
  });

  useEffect(() => {
    if (
      draft.source === 'new' &&
      !draft.tiers.length &&
      recipientRoles.data?.length &&
      roundingTypes.data?.length
    ) {
      setDraft((value) => ({
        ...value,
        tiers: defaultFeeTiers(recipientRoles.data, roundingTypes.data)
      }));
    }
  }, [
    draft.source,
    draft.tiers.length,
    recipientRoles.data,
    roundingTypes.data
  ]);

  const recipientRolesReady =
    !recipientRoles.isLoading &&
    !recipientRoles.isError &&
    !!recipientRoles.data?.length;
  const roundingTypesReady =
    !roundingTypes.isLoading &&
    !roundingTypes.isError &&
    !!roundingTypes.data?.length;

  useEffect(() => {
    if (!recipientRolesReady || !draft.tiers.length) return;
    const normalizedTiers = normalizeFeeRecipientRoles(
      draft.tiers,
      recipientRoles.data ?? []
    );
    const hasRecipientChanges = draft.tiers.some((tier, tierIndex) =>
      tier.splits.some(
        (split, splitIndex) =>
          split.recipient !==
          normalizedTiers[tierIndex].splits[splitIndex].recipient
      )
    );
    if (hasRecipientChanges)
      setDraft((value) => ({ ...value, tiers: normalizedTiers }));
  }, [draft.tiers, recipientRoles.data, recipientRolesReady]);

  const isBusy = isSaving || isSubmitting;
  const updateDraft = (changes: Partial<IFeePolicyDraft>) => {
    setDraft((value) => ({ ...value, ...changes }));
    setWizardError('');
  };
  const policyListQuery = useGetFeePolicyList(scenario.currency, {
    enabled: draft.source !== 'new'
  });
  useEffect(() => {
    if (!policyListQuery.isError) return;
    toast({
      title: t('ui.error'),
      position: 'top',
      description:
        getErrorMessage(policyListQuery.error as IApiErrorResponse) ||
        t('ui.something_went_wrong'),
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [policyListQuery.error, policyListQuery.isError, t, toast]);
  const sourcePolicies = (policyListQuery.data ?? []).filter(
    (policy) => policy.transactionCurrency === scenario.currency
  );
  const selectedSourcePolicy = sourcePolicies.find(
    (policy) => policy.id === draft.policyId
  );
  const policiesUnavailable =
    policyListQuery.isLoading ||
    policyListQuery.isError ||
    !sourcePolicies.length;
  const sourcePolicyQuery = useTemplatizeFeePolicy(draft.policyId, {
    enabled: draft.source !== 'new' && !!selectedSourcePolicy
  });
  useEffect(() => {
    if (!sourcePolicyQuery.isError || !draft.policyId) return;
    toast({
      title: t('ui.error'),
      position: 'top',
      description:
        sourcePolicyQuery.error instanceof Error
          ? t(sourcePolicyQuery.error.message, {
              defaultValue: t('ui.fe_policy_rules_unavailable')
            })
          : getErrorMessage(sourcePolicyQuery.error as IApiErrorResponse) ||
            t('ui.fe_policy_rules_unavailable'),
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [
    draft.policyId,
    sourcePolicyQuery.error,
    sourcePolicyQuery.isError,
    t,
    toast
  ]);
  const sourcePolicyMatches =
    !!sourcePolicyQuery.data &&
    sourcePolicyQuery.data.id === draft.policyId &&
    sourcePolicyQuery.data.currency === scenario.currency;
  const rulesUnavailable =
    sourcePolicyQuery.isError ||
    (sourcePolicyQuery.isSuccess && !sourcePolicyMatches);
  const isNextButtonDisabled =
    isBusy ||
    !recipientRolesReady ||
    !roundingTypesReady ||
    (currentStep === 0 &&
      draft.source !== 'new' &&
      (policiesUnavailable ||
        (!!draft.policyId &&
          (sourcePolicyQuery.isFetching ||
            rulesUnavailable ||
            !draft.tiers.length))));

  useEffect(() => {
    if (!sourcePolicyMatches || !sourcePolicyQuery.data) return;
    const policy = sourcePolicyQuery.data;
    setDraft((value) =>
      value.source !== 'new' && value.policyId === policy.id
        ? { ...value, tiers: JSON.parse(JSON.stringify(policy.tiers)) }
        : value
    );
    setWizardError('');
  }, [
    sourcePolicyQuery.data,
    sourcePolicyMatches,
    draft.source,
    draft.policyId
  ]);

  const wizardSteps = [
    t('ui.fe_policy'),
    t('ui.fe_tiers_distribution'),
    t('ui.fe_effective_time'),
    t('ui.fe_review_test')
  ];

  const policySourceLabels = {
    new: t('ui.fe_new_policy'),
    template: t('ui.fe_copy_policy'),
    existing: t('ui.fe_assign_existing')
  };

  const validateCurrentStep = () => {
    if (!recipientRolesReady || !roundingTypesReady) return '';
    if (
      draft.source !== 'new' &&
      (!selectedSourcePolicy || policiesUnavailable)
    )
      return 'ui.fe_select_policy';
    if (draft.source !== 'new' && !draft.tiers.length)
      return 'ui.fe_policy_rules_unavailable';
    if (!draft.name.trim()) return 'ui.fe_policy_name_required';
    if (currentStep >= 1) {
      const message = validateFeeTiers(
        draft.tiers,
        scenario.precision,
        recipientRoles.data ?? []
      );
      if (message) return message;
    }
    if (currentStep >= 2) {
      if (!moment.tz.zone(draft.timezone)) return 'ui.fe_timezone_required';
      const time = parseScheduledDateTime(draft.effectiveAt, draft.timezone);
      if (!time || Date.parse(time) <= Date.now())
        return 'ui.fe_future_required';
    }
    return '';
  };

  const isInlineError =
    (currentStep === 0 &&
      [
        'ui.fe_select_policy',
        'ui.fe_policy_name_required',
        'ui.fe_policy_rules_unavailable'
      ].includes(wizardError)) ||
    currentStep === 1 ||
    (currentStep === 2 &&
      ['ui.fe_future_required', 'ui.fe_timezone_required'].includes(
        wizardError
      ));

  const effectiveAt = parseScheduledDateTime(draft.effectiveAt, draft.timezone);
  const formattedEffectiveAt = effectiveAt
    ? formatEpochToTZ(
        Date.parse(effectiveAt),
        draft.timezone,
        'YYYY-MM-DDTHH:mm:ssZ'
      )
    : '';

  const renderCurrentStep = () => {
    if (currentStep === 0)
      return (
        <FeePolicySourceStep
          draft={draft}
          scenario={scenario}
          policySourceLabels={policySourceLabels}
          sourcePolicies={sourcePolicies}
          selectedSourcePolicy={selectedSourcePolicy}
          policyListQuery={policyListQuery}
          sourcePolicyQuery={sourcePolicyQuery}
          validationError={wizardError}
          isBusy={isBusy || !recipientRolesReady || !roundingTypesReady}
          recipientRoles={recipientRoles.data ?? []}
          roundingTypes={roundingTypes.data ?? []}
          t={t}
          onDraftChange={updateDraft}
        />
      );
    if (currentStep === 1)
      return (
        <FeePolicyTiersStep
          draft={draft}
          scenario={scenario}
          onTiersChange={(tiers) => updateDraft({ tiers })}
        />
      );
    if (currentStep === 2)
      return (
        <FeePolicyEffectiveTimeStep
          draft={draft}
          isBusy={isBusy}
          validationError={wizardError}
          t={t}
          onDraftChange={updateDraft}
        />
      );
    return (
      <FeePolicyReviewStep
        draft={draft}
        scenario={scenario}
        formattedEffectiveAt={formattedEffectiveAt}
        policySourceLabels={policySourceLabels}
        sourcePolicyName={selectedSourcePolicy?.name}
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
        bg="blue.500"
        color="white"
        leftIcon={<FiArrowLeft />}
        _hover={{ bg: 'blue.600' }}
        _active={{ bg: 'blue.700' }}
        onClick={() => {
          if (!submissionInProgress.current && !isSaving) onCancel();
        }}
        isDisabled={isBusy}>
        {t('ui.fe_back_scenario')}
      </Button>
      <Box>
        <Heading fontSize="xl">{t('ui.fe_create_assign')}</Heading>
        <Text color="gray.600" mt={2}>
          {scenario.name} · {scenario.currency} · {scenario.id}
        </Text>
      </Box>
      <SimpleGrid columns={{ base: 2, lg: 4 }} spacing={3}>
        {wizardSteps.map((label, index) => (
          <Box
            key={label}
            p={3}
            borderRadius="md"
            bg={index === currentStep ? 'blue.50' : 'gray.50'}
            color={index === currentStep ? 'blue.600' : 'gray.600'}
            fontWeight="semibold"
            aria-current={index === currentStep ? 'step' : undefined}>
            {index + 1}. {label}
          </Box>
        ))}
      </SimpleGrid>
      <Box borderWidth="1px" borderRadius="lg" p={{ base: 3, md: 6 }}>
        <Stack spacing={5}>
          {renderCurrentStep()}
          {wizardError && !isInlineError && (
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              {t(wizardError, {
                maximum: recipientRoles.data?.length ?? 0,
                defaultValue: wizardError
              })}
            </Alert>
          )}
          <Flex justify="space-between" gap={3}>
            <Button
              size="sm"
              variant="outline"
              isDisabled={isBusy}
              onClick={(event) => {
                if (
                  event.detail > 1 ||
                  submissionInProgress.current ||
                  isSaving
                )
                  return;
                if (!currentStep) onCancel();
                else {
                  setCurrentStep(currentStep - 1);
                  setWizardError('');
                }
              }}>
              {t(currentStep ? 'ui.fe_back' : 'ui.cancel')}
            </Button>
            <Button
              colorScheme="blue"
              isLoading={isBusy}
              isDisabled={isNextButtonDisabled}
              onClick={async (event) => {
                if (
                  event.detail > 1 ||
                  submissionInProgress.current ||
                  isSaving
                )
                  return;
                const message = validateCurrentStep();
                if (message) {
                  setWizardError(message);
                  return;
                }
                if (currentStep < 3) {
                  setCurrentStep(currentStep + 1);
                  return;
                }
                submissionInProgress.current = true;
                setIsSubmitting(true);
                try {
                  await onSubmit(draft, recipientRoles.data ?? []);
                } catch (failure) {
                  setWizardError(
                    failure instanceof Error
                      ? failure.message
                      : getErrorMessage(failure as IApiErrorResponse) ||
                          'ui.fe_request_failed'
                  );
                } finally {
                  submissionInProgress.current = false;
                  setIsSubmitting(false);
                }
              }}>
              {t(currentStep < 3 ? 'ui.fe_next' : 'ui.fe_request_approval')}
            </Button>
          </Flex>
        </Stack>
      </Box>
    </Stack>
  );
};

export default FeePolicyWizard;
