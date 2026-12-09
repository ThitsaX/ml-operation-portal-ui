// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Button,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Input,
  Text,
  Textarea
} from '@chakra-ui/react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import CustomSelect from '@components/interface/CustomSelect';
import { useEffect } from 'react';
import { useGetCurrencyList } from '@hooks/services/rate-policy';
import { getErrorMessage } from '@helpers/errors';
import { type IApiErrorResponse } from '@typescript/services';
import { type FeeEngineChange } from '@typescript/services/fee-engine';
import { type ICreateFeeScenarioForm } from '@typescript/form/fee-engine';
import { createFeeScenarioSchema } from '@helpers/form/fee-engine';
import SettingsFormModal from '@components/interface/Settings/SettingsFormModal';

interface CreateScenarioModalProps {
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (change: FeeEngineChange) => Promise<void>;
}

const CreateScenarioModal = ({
  isSaving,
  onClose,
  onSubmit
}: CreateScenarioModalProps) => {
  const { t } = useTranslation();
  const currencies = useGetCurrencyList();
  const currencyList = currencies.data;
  const currencyOptions =
    currencyList?.map((item) => ({ value: item, label: item })) ?? [];
  const currenciesUnavailable =
    currencies.isLoading || currencies.isError || !currencyOptions.length;
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors }
  } = useForm<ICreateFeeScenarioForm>({
    resolver: zodResolver(createFeeScenarioSchema(currencyList ?? [])),
    mode: 'onChange',
    defaultValues: {
      name: 'PERSON_TO_PERSON',
      description: '',
      currency: ''
    }
  });
  useEffect(() => {
    if (currencyList && !currencyList.includes(getValues('currency'))) {
      setValue('currency', currencyList[0] ?? '', { shouldValidate: true });
    }
  }, [currencyList, getValues, setValue]);
  const submit = handleSubmit(async (data) => {
    try {
      await onSubmit({
        action: 'CREATE_SCENARIO',
        data: { ...data, name: data.name.toUpperCase() }
      });
    } catch (error) {
      setError('root', {
        message:
          error instanceof Error
            ? t(error.message)
            : getErrorMessage(error as IApiErrorResponse) ||
              t('ui.rp_request_failed')
      });
    }
  });
  return (
    <SettingsFormModal
      title={t('ui.fe_create_scenario')}
      submitLabel={t('ui.rp_request_approval')}
      onClose={onClose}
      onSubmit={submit}
      isSaving={isSaving}
      isSubmitDisabled={currenciesUnavailable}>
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
      <Text fontSize="sm" color="gray.600">
        {t('ui.fe_scenario_hint')}
      </Text>
      <FormControl isRequired isInvalid={!!errors.name}>
        <FormLabel htmlFor="scenario-name">
          {t('ui.fe_scenario_name')}
        </FormLabel>
        <Input id="scenario-name" {...register('name')} isDisabled={isSaving} />
        <FormErrorMessage>
          {errors.name?.message && t(errors.name.message)}
        </FormErrorMessage>
      </FormControl>
      <FormControl>
        <FormLabel htmlFor="scenario-description">
          {t('ui.fe_description_label')}
        </FormLabel>
        <Textarea
          id="scenario-description"
          placeholder={t('ui.fe_description_placeholder')}
          {...register('description')}
          isDisabled={isSaving}
        />
      </FormControl>
      <FormControl isRequired isInvalid={!!errors.currency}>
        <FormLabel>{t('ui.fe_currency_iso_label')}</FormLabel>
        <Controller
          control={control}
          name="currency"
          render={({ field }) => (
            <CustomSelect
              options={currencyOptions}
              menuPortalTarget
              menuPlacement="top"
              isLoading={currencies.isFetching}
              isDisabled={isSaving || currenciesUnavailable}
              value={
                currencyOptions.find(
                  (option) => option.value === field.value
                ) ?? null
              }
              onChange={(option) => field.onChange(option?.value ?? '')}
            />
          )}
        />
        <Text fontSize="sm" color="gray.600" mt={1}>
          {t('ui.fe_currency_helper')}
        </Text>
        <FormErrorMessage>
          {errors.currency?.message && t(errors.currency.message)}
        </FormErrorMessage>
      </FormControl>
      {errors.root?.message && (
        <Alert status="error" borderRadius="md">
          <AlertIcon />
          {errors.root.message}
        </Alert>
      )}
    </SettingsFormModal>
  );
};

export default CreateScenarioModal;
