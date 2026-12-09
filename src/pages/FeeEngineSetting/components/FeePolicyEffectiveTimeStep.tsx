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
  error: string;
  t: TFunction;
  onUpdate: (changes: Partial<IFeePolicyDraft>) => void;
}

const FeePolicyEffectiveTimeStep = ({
  draft,
  isBusy,
  error,
  t,
  onUpdate
}: FeePolicyEffectiveTimeStepProps) => (
  <>
    <Heading fontSize="lg">{t('ui.fe_when_effective')}</Heading>
    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
      <FormControl
        isRequired
        isInvalid={error === 'ui.rp_future_required'}>
        <FormLabel>{t('ui.rp_effective_at')}</FormLabel>
        <CustomDateTimePicker
          disabled={isBusy}
          value={draft.effectiveAt}
          onChange={(event) => onUpdate({ effectiveAt: event.target.value })}
        />
        <FormErrorMessage>{t('ui.rp_future_required')}</FormErrorMessage>
      </FormControl>
      <FormControl
        isRequired
        isInvalid={error === 'ui.rp_timezone_required'}>
        <FormLabel>{t('ui.rp_scheduling_timezone')}</FormLabel>
        <TimezoneSelect
          isDisabled={isBusy}
          value={draft.timezone}
          onChange={(option) => onUpdate({ timezone: option.value })}
        />
        <FormErrorMessage>{t('ui.rp_timezone_required')}</FormErrorMessage>
      </FormControl>
    </SimpleGrid>
    <Text fontSize="sm" color="gray.600">
      {t('ui.fe_late_approval_hint')}
    </Text>
  </>
);

export default FeePolicyEffectiveTimeStep;
