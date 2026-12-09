// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Button,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  Input,
  SimpleGrid,
  Stack,
  Text
} from '@chakra-ui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import CustomSelect from '@components/interface/CustomSelect';
import { CustomDateTimePicker } from '@components/interface/CustomDateTimePicker';
import TimezoneSelect from '@components/interface/TimezoneSelect';
import { useEffect, useMemo } from 'react';
import {
  useGetCurrencyList,
  useGetRoundingTypeList
} from '@hooks/services/rate-policy';
import SettingsFormModal from '@components/interface/Settings/SettingsFormModal';
import {
  createRatePolicySchema,
  scheduleRateSchema
} from '@helpers/form/rate-policy';
import { type IScheduleRateForm } from '@typescript/form/rate-policy';
import { parseScheduledDateTime } from '@helpers/settings-date';
import {
  type ICreateRatePolicy,
  type IRatePolicy,
  type IRatePolicyData,
  type RatePolicyChange
} from '@typescript/services/rate-policy';

interface RatePolicyModalProps {
  onClose: () => void;
  onSubmit: (change: RatePolicyChange) => Promise<void>;
  isSaving: boolean;
}

interface CreateRatePolicyModalProps extends RatePolicyModalProps {
  data: IRatePolicyData;
}

interface ScheduleRateModalProps extends RatePolicyModalProps {
  policy: IRatePolicy;
  timezone: string;
}

export const CreateRatePolicyModal = ({
  data,
  onClose,
  onSubmit,
  isSaving
}: CreateRatePolicyModalProps) => {
  const { t } = useTranslation();
  const currencies = useGetCurrencyList();
  const roundingTypes = useGetRoundingTypeList();
  const currencyList = useMemo(() => currencies.data ?? [], [currencies.data]);
  const roundingList = useMemo(
    () => roundingTypes.data ?? [],
    [roundingTypes.data]
  );
  const currencyOptions = currencyList.map((currency) => ({
    value: currency,
    label: currency
  }));
  const roundingOptions = roundingList.map((rounding) => ({
    value: rounding,
    label: rounding
  }));
  const currenciesUnavailable =
    currencies.isLoading || currencies.isError || !currencyOptions.length;
  const roundingUnavailable =
    roundingTypes.isLoading || roundingTypes.isError || !roundingOptions.length;
  const {
    control,
    watch,
    trigger,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isSubmitting }
  } = useForm<ICreateRatePolicy>({
    resolver: zodResolver(createRatePolicySchema(currencyList, roundingList)),
    mode: 'onChange',
    defaultValues: {
      sourceCurrency: '',
      targetCurrency: '',
      rounding: '' as ICreateRatePolicy['rounding']
    }
  });
  useEffect(() => {
    if (currencyList.length) {
      const source = currencyList.includes(getValues('sourceCurrency'))
        ? getValues('sourceCurrency')
        : currencyList[0];
      const target = currencyList.includes(getValues('targetCurrency')) &&
        getValues('targetCurrency') !== source
        ? getValues('targetCurrency')
        : (currencyList.find((currency) => currency !== source) ?? '');
      setValue('sourceCurrency', source, { shouldValidate: true });
      setValue('targetCurrency', target, { shouldValidate: true });
    }
    if (
      roundingList.length &&
      !roundingList.includes(getValues('rounding'))
    ) {
      setValue('rounding', roundingList[0] as ICreateRatePolicy['rounding'], {
        shouldValidate: true
      });
    }
  }, [currencyList, roundingList, getValues, setValue]);
  const values = watch();
  const pair = values.sourceCurrency + values.targetCurrency;
  const name =
    values.sourceCurrency &&
    values.targetCurrency &&
    values.sourceCurrency !== values.targetCurrency
      ? `${pair}_${values.rounding}`
      : '';
  const duplicate = data.policies.some(
    (item) => item.ratePair === pair && item.rounding === values.rounding
  )
    ? 'ui.rp_duplicate_policy'
    : data.requests.some(
          (item) =>
            item.ratePair === pair &&
            item.change.action === 'CREATE_POLICY' &&
            item.change.data.rounding === values.rounding
        )
      ? 'ui.rp_pending_policy'
      : '';
  const submit = handleSubmit(async (form) => {
    try {
      await onSubmit({ action: 'CREATE_POLICY', data: form });
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'ui.rp_request_failed'
      });
    }
  });
  const errorText = (key?: string) =>
    key ? t(key, { defaultValue: t('ui.rp_request_failed') }) : '';

  return (
    <SettingsFormModal
      title={t('ui.rp_create_policy')}
      submitLabel={t('ui.rp_request_approval')}
      onClose={onClose}
      onSubmit={submit}
      isSaving={isSaving || isSubmitting}
      isSubmitDisabled={
        !!duplicate || currenciesUnavailable || roundingUnavailable
      }>
      {(currencies.isError ||
        (currencies.isSuccess && !currencyOptions.length)) && (
        <Alert status={currencies.isError ? 'error' : 'info'} borderRadius="md">
          <AlertIcon />
          {t(currencies.isError ? 'ui.load_failed' : 'ui.no_data_found')}
          <Button
            type="button"
            variant="link"
            ml={4}
            isLoading={currencies.isFetching}
            onClick={() => currencies.refetch({ cancelRefetch: false })}>
            {t('ui.rp_retry')}
          </Button>
        </Alert>
      )}
      {(roundingTypes.isError ||
        (roundingTypes.isSuccess && !roundingOptions.length)) && (
        <Alert
          status={roundingTypes.isError ? 'error' : 'info'}
          borderRadius="md">
          <AlertIcon />
          {t(roundingTypes.isError ? 'ui.rp_load_failed' : 'ui.no_data_found')}
          <Button
            type="button"
            variant="link"
            ml={4}
            isLoading={roundingTypes.isFetching}
            onClick={() => roundingTypes.refetch({ cancelRefetch: false })}>
            {t('ui.rp_retry')}
          </Button>
        </Alert>
      )}
      <Text color="gray.600" fontSize="sm">
        {t('ui.rp_create_description')}
      </Text>
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
        {(['sourceCurrency', 'targetCurrency'] as const).map((fieldName) => (
          <FormControl
            key={fieldName}
            isRequired
            isInvalid={!!errors[fieldName]}>
            <FormLabel>
              {t(
                fieldName === 'sourceCurrency'
                  ? 'ui.rp_source_currency'
                  : 'ui.rp_target_currency'
              )}
            </FormLabel>
            <Controller
              name={fieldName}
              control={control}
              render={({ field }) => (
                <CustomSelect
                  options={currencyOptions}
                  menuPortalTarget
                  menuPlacement="auto"
                  isLoading={currencies.isFetching}
                  isDisabled={isSaving || currenciesUnavailable}
                  value={
                    currencyOptions.find(
                      (option) => option.value === field.value
                    ) ?? null
                  }
                  onChange={(option) => {
                    field.onChange(option?.value ?? '');
                    void trigger(['sourceCurrency', 'targetCurrency']);
                  }}
                />
              )}
            />
            <FormErrorMessage>
              {errorText(errors[fieldName]?.message)}
            </FormErrorMessage>
          </FormControl>
        ))}
      </SimpleGrid>
      <FormControl isRequired isInvalid={!!errors.rounding}>
        <FormLabel>{t('ui.rp_rounding')}</FormLabel>
        <Controller
          name="rounding"
          control={control}
          render={({ field }) => (
            <CustomSelect
              options={roundingOptions}
              isLoading={roundingTypes.isFetching}
              isDisabled={isSaving || roundingUnavailable}
              value={{ value: field.value, label: field.value }}
              onChange={(option) => field.onChange(option?.value ?? '')}
            />
          )}
        />
        <FormErrorMessage>
          {errorText(errors.rounding?.message)}
        </FormErrorMessage>
      </FormControl>
      <FormControl>
        <FormLabel htmlFor="rate-policy-name">
          {t('ui.rp_generated_name')}
        </FormLabel>
        <Input
          id="rate-policy-name"
          value={name}
          isReadOnly
          isDisabled
          bg="gray.50"
        />
        <FormHelperText>{t('ui.rp_name_hint')}</FormHelperText>
      </FormControl>
      {(duplicate || errors.root?.message) && (
        <Alert status={duplicate ? 'warning' : 'error'} borderRadius="md">
          <AlertIcon />
          {errorText(duplicate || errors.root?.message)}
        </Alert>
      )}
    </SettingsFormModal>
  );
};

export const ScheduleRateModal = ({
  policy,
  timezone,
  onClose,
  onSubmit,
  isSaving
}: ScheduleRateModalProps) => {
  const { t } = useTranslation();
  const {
    control,
    register,
    watch,
    trigger,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<IScheduleRateForm>({
    resolver: zodResolver(scheduleRateSchema),
    mode: 'onChange',
    defaultValues: { rate: '', effectiveAt: '', timezone }
  });
  const errorText = (key?: string) =>
    key ? t(key, { defaultValue: t('ui.rp_request_failed') }) : '';
  const submit = handleSubmit(async (form) => {
    const startAt = parseScheduledDateTime(form.effectiveAt, form.timezone);
    if (!startAt) {
      setError('effectiveAt', { message: 'ui.rp_future_required' });
      return;
    }
    try {
      await onSubmit({
        action: 'SCHEDULE_RATE',
        data: {
          ratePolicyId: policy.id,
          rate: form.rate,
          startAt,
          schedulingTimezone: form.timezone
        }
      });
    } catch (error) {
      setError('root', {
        message: error instanceof Error ? error.message : 'ui.rp_request_failed'
      });
    }
  });

  return (
    <SettingsFormModal
      title={t('ui.rp_schedule_updated_rate')}
      submitLabel={t('ui.rp_request_approval')}
      onClose={onClose}
      onSubmit={submit}
      isSaving={isSaving || isSubmitting}>
      <Text color="gray.600" fontSize="sm">
        {t('ui.rp_schedule_description')}
      </Text>
      <Stack bg="gray.50" borderRadius="md" p={3} spacing={1}>
        <Text fontWeight="semibold">{policy.name}</Text>
        <Text fontSize="sm">
          {policy.ratePair} · {policy.id} · {policy.rounding}
        </Text>
      </Stack>
      <FormControl isRequired isInvalid={!!errors.rate}>
        <FormLabel htmlFor="updated-rate">{t('ui.rp_updated_rate')}</FormLabel>
        <Input
          id="updated-rate"
          inputMode="decimal"
          placeholder={t('ui.rp_rate_placeholder')}
          {...register('rate')}
          isDisabled={isSaving}
        />
        <FormHelperText>{t('ui.rp_rate_hint')}</FormHelperText>
        <FormErrorMessage>{errorText(errors.rate?.message)}</FormErrorMessage>
      </FormControl>
      <FormControl isRequired isInvalid={!!errors.effectiveAt}>
        <FormLabel>{t('ui.rp_effective_at')}</FormLabel>
        <Controller
          name="effectiveAt"
          control={control}
          render={({ field }) => (
            <CustomDateTimePicker
              value={field.value}
              onChange={(event) => {
                field.onChange(event.target.value);
                void trigger(['effectiveAt', 'timezone']);
              }}
              onBlur={field.onBlur}
              disabled={isSaving}
            />
          )}
        />
        <FormErrorMessage>
          {errorText(errors.effectiveAt?.message)}
        </FormErrorMessage>
      </FormControl>
      <FormControl
        isRequired
        isInvalid={!!errors.timezone}
        isDisabled={isSaving}>
        <FormLabel>{t('ui.rp_scheduling_timezone')}</FormLabel>
        <Controller
          name="timezone"
          control={control}
          render={({ field }) => (
            <TimezoneSelect
              isDisabled={isSaving}
              value={field.value}
              date={
                new Date(
                  parseScheduledDateTime(watch('effectiveAt'), field.value) ??
                    Date.now()
                )
              }
              onChange={(option) => {
                field.onChange(option.value);
                void trigger(['effectiveAt', 'timezone']);
              }}
            />
          )}
        />
        <FormErrorMessage>
          {errorText(errors.timezone?.message)}
        </FormErrorMessage>
      </FormControl>
      {errors.root?.message && (
        <Alert status="error" borderRadius="md">
          <AlertIcon />
          {errorText(errors.root.message)}
        </Alert>
      )}
    </SettingsFormModal>
  );
};
