// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  FormControl,
  FormErrorMessage,
  FormLabel,
  Heading,
  SimpleGrid,
  Text
} from '@chakra-ui/react';
import { type TFunction } from 'i18next';
import { CustomDateTimePicker } from '@components/interface/CustomDateTimePicker';
import TimezoneSelect from '@components/interface/TimezoneSelect';
import { type IFeePolicyDraft } from '@typescript/services/fee-engine';

interface FeePolicyEffectiveTimeStepProps {
  draft: IFeePolicyDraft;
  isBusy: boolean;
  validationError: string;
  t: TFunction;
  onDraftChange: (changes: Partial<IFeePolicyDraft>) => void;
}

const FeePolicyEffectiveTimeStep = ({
  draft,
  isBusy,
  validationError,
  t,
  onDraftChange
}: FeePolicyEffectiveTimeStepProps) => (
  <>
    <Heading fontSize="lg">{t('ui.fe_when_effective')}</Heading>
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
      <FormControl
        isRequired
        isInvalid={validationError === 'ui.fe_future_required'}>
        <FormLabel>{t('ui.fe_effective_at')}</FormLabel>
        <CustomDateTimePicker
          disabled={isBusy}
          value={draft.effectiveAt}
          onChange={(event) =>
            onDraftChange({ effectiveAt: event.target.value })
          }
        />
        <FormErrorMessage>{t('ui.fe_future_required')}</FormErrorMessage>
      </FormControl>
      <FormControl
        isRequired
        isInvalid={validationError === 'ui.fe_timezone_required'}>
        <FormLabel>{t('ui.fe_scheduling_timezone')}</FormLabel>
        <TimezoneSelect
          isDisabled={isBusy}
          value={draft.timezone}
          onChange={(option) => onDraftChange({ timezone: option.value })}
        />
        <FormErrorMessage>{t('ui.fe_timezone_required')}</FormErrorMessage>
      </FormControl>
    </SimpleGrid>
    <Text fontSize="sm" color="gray.600">
      {t('ui.fe_late_approval_hint')}
    </Text>
  </>
);

export default FeePolicyEffectiveTimeStep;
