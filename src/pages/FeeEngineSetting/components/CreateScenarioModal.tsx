// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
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
import { useEffect, useState } from 'react';
import { useGetCurrencyList } from '@hooks/services/rate-policy';
import { getErrorMessage } from '@helpers/errors';
import { type IApiErrorResponse } from '@typescript/services';
import { type FeeEngineChange } from '@typescript/services/fee-engine';
import { type ICreateFeeScenarioForm } from '@typescript/form/fee-engine';
import { createFeeScenarioSchema } from '@helpers/form/fee-engine';
import SettingsFormModal from '@components/interface/Settings/SettingsFormModal';
import { ISO_4217_CURRENCY_CODES } from '@configs/iso4217-currencies';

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
  const [currencyInputValue, setCurrencyInputValue] = useState('');
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors, isValid }
  } = useForm<ICreateFeeScenarioForm>({
    resolver: zodResolver(
      createFeeScenarioSchema([
        ...ISO_4217_CURRENCY_CODES,
        ...(currencyList ?? [])
      ])
    ),
    mode: 'onChange',
    defaultValues: {
      name: '',
      description: '',
      currency: ''
    }
  });

  useEffect(() => {
    if (currencyList?.length && !getValues('currency')) {
      setValue('currency', currencyList[0] ?? '', { shouldValidate: true });
    }
  }, [currencyList, getValues, setValue]);

  const handleScenarioSubmit = handleSubmit(async (data) => {
    try {
      await onSubmit({
        action: 'CREATE_SCENARIO',
        data: { ...data, name: data.name.toUpperCase() }
      });
    } catch (error) {
      setError('root', {
        message:
          error instanceof Error
            ? String(t(error.message, { defaultValue: error.message }))
            : getErrorMessage(error as IApiErrorResponse) ||
              t('ui.fe_request_failed')
      });
    }
  });

  return (
    <SettingsFormModal
      title={t('ui.fe_create_scenario')}
      submitLabel={t('ui.fe_request_approval')}
      onClose={onClose}
      onSubmit={handleScenarioSubmit}
      isSaving={isSaving}
      isSubmitDisabled={!isValid}>
      <Text fontSize="sm" color="gray.600">
        {t('ui.fe_scenario_hint')}
      </Text>
      <FormControl isRequired isInvalid={!!errors.name}>
        <FormLabel htmlFor="scenario-name">
          {t('ui.fe_scenario_name')}
        </FormLabel>
        <Input
          id="scenario-name"
          placeholder={t('ui.fe_scenario_name_placeholder')}
          {...register('name')}
          isDisabled={isSaving}
        />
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
              inputValue={currencyInputValue}
              menuPortalTarget
              menuPlacement="top"
              isLoading={currencies.isFetching}
              isDisabled={isSaving || currencies.isLoading}
              value={
                currencyOptions.find(
                  (option) => option.value === field.value
                ) ?? null
              }
              onChange={(option) => {
                setCurrencyInputValue('');
                field.onChange(option?.value ?? '');
              }}
              onInputChange={(inputValue, actionMeta) => {
                if (actionMeta.action === 'input-change') {
                  setCurrencyInputValue(inputValue);
                  field.onChange(inputValue);
                }
                return inputValue;
              }}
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
