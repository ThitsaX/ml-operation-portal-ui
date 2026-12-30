// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Heading,
  Input,
  Radio,
  SimpleGrid,
  Stack,
  Text,
  Tooltip
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import Decimal from 'decimal.js';
import CustomSelect from '@components/interface/CustomSelect';
import { useGetRoundingTypeList } from '@hooks/services/catalyst-options';
import { useGetFeeRecipientRoleNameList } from '@hooks/services/fee-engine';
import {
  defaultFeeTiers,
  formatFeeRecipientRoleLabel,
  getFeeRecipientOptions,
  getFeeSplitValueValidation,
  getFeeTierMinimumValidation,
  getFeeTierValueValidation,
  getFeeScenarioPrecision,
  validateFeeTiers
} from '@helpers/fee-engine';
import {
  type IFeeScenario,
  type IFeeSplit,
  type IFeeTier
} from '@typescript/services/fee-engine';

interface FeeTierEditorProps {
  tiers: IFeeTier[];
  scenario: IFeeScenario;
  onTiersChange: (tiers: IFeeTier[]) => void;
}

const FeeTierEditor = ({
  tiers,
  scenario,
  onTiersChange
}: FeeTierEditorProps) => {
  const { t } = useTranslation();
  const roundingTypes = useGetRoundingTypeList();
  const roundingOptions = (roundingTypes.data ?? []).map((value) => ({
    value,
    label: value
  }));
  const recipientRoles = useGetFeeRecipientRoleNameList();
  const recipientOptions = getFeeRecipientOptions(recipientRoles.data ?? []);
  const recipientLimit = recipientOptions.length;
  const recipientRoleCodes = recipientOptions.map((option) => option.value);
  const recipientRolesReady =
    !recipientRoles.isLoading &&
    !recipientRoles.isError &&
    recipientOptions.length > 0;
  const roundingTypesReady =
    !roundingTypes.isLoading &&
    !roundingTypes.isError &&
    roundingOptions.length > 0;

  const normalizeRemainderSelection = (tier: IFeeTier): IFeeTier => {
    const percentageIndexes = tier.splits.reduce<number[]>(
      (indexes, split, splitIndex) =>
        split.type === 'PERCENTAGE' ? [...indexes, splitIndex] : indexes,
      []
    );
    if (percentageIndexes.length !== 1) return tier;
    const remainderIndex = percentageIndexes[0];
    return {
      ...tier,
      splits: tier.splits.map((split, splitIndex) => ({
        ...split,
        remainder: splitIndex === remainderIndex
      }))
    };
  };
  
  const updateTier = (index: number, changes: Partial<IFeeTier>) =>
    onTiersChange(
      tiers.map((tier, i) =>
        i === index
          ? normalizeRemainderSelection({ ...tier, ...changes })
          : tier
      )
    );
  const updateTierSplit = (
    index: number,
    splitIndex: number,
    changes: Partial<IFeeSplit>
  ) =>
    updateTier(index, {
      splits: tiers[index].splits.map((split, i) =>
        i === splitIndex ? { ...split, ...changes } : split
      )
    });
  const feeTypeOptions = [
    { value: 'FIXED', label: t('ui.fe_fixed') },
    { value: 'PERCENTAGE', label: t('ui.fe_percentage') }
  ];
  return (
    <Stack spacing={5}>
      {(roundingTypes.isError || recipientRoles.isError) && (
        <Alert status="error" borderRadius="md">
          <AlertIcon />
          {t('ui.fe_load_failed')}
        </Alert>
      )}
      <Heading fontSize="lg">{t('ui.fe_fee_tiers_distribution')}</Heading>
      <Text color="gray.600">{t('ui.fe_tier_hint')}</Text>
      {tiers.map((tier, index) => {
        const tierValidationError = recipientRolesReady
          ? validateFeeTiers(
              [tier],
              getFeeScenarioPrecision(scenario),
              recipientRoles.data!
            )
          : '';
        const minimumValidation = getFeeTierMinimumValidation(tiers, index);
        const minimumError = minimumValidation
          ? String(
              'values' in minimumValidation
                ? t(minimumValidation.key, minimumValidation.values)
                : t(minimumValidation.key)
            )
          : tierValidationError === 'ui.fe_invalid_minimum'
            ? t('ui.fe_invalid_minimum')
            : '';
        const feeValueError = getFeeTierValueValidation(
          tier,
          getFeeScenarioPrecision(scenario)
        );
        const hasFixedAllocationCoverageWarning =
          tier.type === 'PERCENTAGE' &&
          tier.splits.some(
            (split) => split.type === 'FIXED' && Number(split.value) > 0
          );
        const hasFixedSplitRemainderError = tier.splits.some(
          (split) => split.type === 'FIXED' && split.remainder
        );
        const isInlineTierValidation = [
          'ui.fe_invalid_minimum',
          'ui.fe_invalid_fee',
          'ui.fe_invalid_precision',
          'ui.fe_invalid_split'
        ].includes(tierValidationError);
        const tierNoticeKey =
          tierValidationError &&
          (!isInlineTierValidation &&
            (tierValidationError !== 'ui.fe_invalid_fixed_split' ||
              hasFixedSplitRemainderError))
            ? tierValidationError
            : '';
        return (
          <Box key={index} borderWidth="1px" borderRadius="lg" p={4}>
            <Flex justify="space-between" align="center" mb={4}>
              <Heading fontSize="md">
                {t('ui.fe_tier')} {index + 1}
              </Heading>
              {index > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  colorScheme="red"
                  onClick={(event) => {
                    if (event.detail > 1) return;
                    onTiersChange(tiers.filter((_, i) => i !== index));
                  }}>
                  {t('ui.fe_remove')}
                </Button>
              )}
            </Flex>
            <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} spacing={4}>
              <FormControl isRequired isInvalid={!!minimumError}>
                <FormLabel htmlFor={`tier-${index}-min`}>
                  {t('ui.fe_minimum')} ({scenario.currency})
                </FormLabel>
                <Input
                  id={`tier-${index}-min`}
                  inputMode="decimal"
                  value={tier.min}
                  onChange={(event) =>
                    updateTier(index, { min: event.target.value })
                  }
                />
                <Box h="28px" overflow="visible">
                  <FormErrorMessage>{minimumError}</FormErrorMessage>
                </Box>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>{t('ui.fe_fee_type')}</FormLabel>
                <CustomSelect
                  options={feeTypeOptions}
                  value={
                    feeTypeOptions.find((option) => option.value === tier.type)!
                  }
                  onChange={(option) =>
                    updateTier(index, {
                      type: option?.value as IFeeTier['type']
                    })
                  }
                />
              </FormControl>
              <FormControl isRequired isInvalid={!!feeValueError}>
                <FormLabel htmlFor={`tier-${index}-value`}>
                  {t('ui.fe_fee_value')} (
                  {tier.type === 'FIXED' ? scenario.currency : '%'})
                </FormLabel>
                <Input
                  id={`tier-${index}-value`}
                  inputMode="decimal"
                  value={tier.value}
                  onChange={(event) =>
                    updateTier(index, { value: event.target.value })
                  }
                />
                <Box h="28px" overflow="visible">
                  <FormErrorMessage>
                    {feeValueError ? t(feeValueError) : ''}
                  </FormErrorMessage>
                </Box>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>{t('ui.fe_rounding')}</FormLabel>
                <CustomSelect
                  options={roundingOptions}
                  isLoading={roundingTypes.isFetching}
                  isDisabled={!roundingTypesReady}
                  value={{ value: tier.rounding, label: tier.rounding }}
                  onChange={(option) =>
                    updateTier(index, {
                      rounding: option?.value as IFeeTier['rounding']
                    })
                  }
                />
              </FormControl>
            </SimpleGrid>
            <Heading fontSize="sm" mt={5} mb={3}>
              {t('ui.fe_fee_split_for_tier', { tier: index + 1 })}
            </Heading>
            <Stack spacing={3}>
              {tier.splits.map((split, splitIndex) => {
                const splitValueError = getFeeSplitValueValidation(
                  split,
                  getFeeScenarioPrecision(scenario)
                );
                const percentageSplitCount = tier.splits.filter(
                  (item) => item.type === 'PERCENTAGE'
                ).length;
                return (
                  <SimpleGrid
                    key={splitIndex}
                    columns={{ base: 1, md: 2, xl: 4 }}
                    spacing={4}
                    alignItems="start">
                    <FormControl isRequired>
                      <CustomSelect
                        options={recipientOptions}
                        isLoading={recipientRoles.isFetching}
                        isDisabled={!recipientRolesReady}
                        isOptionDisabled={(option) =>
                          option.value !== split.recipient &&
                          tier.splits.some(
                            (item) => item.recipient === option.value
                          )
                        }
                        value={{
                          value: split.recipient,
                          label:
                            recipientOptions.find(
                              (option) => option.value === split.recipient
                            )?.label ??
                            formatFeeRecipientRoleLabel(split.recipient)
                        }}
                        onChange={(option) =>
                          updateTierSplit(index, splitIndex, {
                            recipient: option?.value as IFeeSplit['recipient']
                          })
                        }
                      />
                    </FormControl>
                    <FormControl isRequired>
                      <CustomSelect
                        options={feeTypeOptions}
                        value={
                          feeTypeOptions.find(
                            (option) => option.value === split.type
                          )!
                        }
                        onChange={(option) =>
                          updateTierSplit(index, splitIndex, {
                            type: option?.value as IFeeSplit['type'],
                            remainder:
                              option?.value === 'FIXED'
                                ? false
                                : split.remainder
                          })
                        }
                      />
                    </FormControl>
                    <FormControl isRequired isInvalid={!!splitValueError}>
                      <Flex align="center" gap={2}>
                        <Input
                          id={`split-${index}-${splitIndex}`}
                          aria-label={`${t('ui.fe_split_value')} ${
                            split.type === 'FIXED' ? scenario.currency : '%'
                          }`}
                          flex={1}
                          minW={0}
                          inputMode="decimal"
                          value={split.value}
                          onChange={(event) =>
                            updateTierSplit(index, splitIndex, {
                              value: event.target.value
                            })
                          }
                        />
                        <Text
                          as="span"
                          color="gray.600"
                          fontSize="sm"
                          whiteSpace="nowrap">
                          {split.type === 'FIXED'
                            ? scenario.currency
                            : t('ui.fe_percentage_after_fixed_splits')}
                        </Text>
                      </Flex>
                      <Box h="28px" overflow="visible">
                        <FormErrorMessage>
                          {splitValueError ? t(splitValueError) : ''}
                        </FormErrorMessage>
                      </Box>
                    </FormControl>
                    <Flex gap={4} align="center">
                      <Tooltip
                        label={t('ui.fe_remainder_percentage_only')}
                        bg="white"
                        color="black"
                        isDisabled={split.type !== 'FIXED'}
                        shouldWrapChildren>
                        <Radio
                          name={`remainder-${index}`}
                          isChecked={
                            split.remainder ||
                            (percentageSplitCount === 1 &&
                              split.type === 'PERCENTAGE')
                          }
                          isDisabled={split.type === 'FIXED'}
                          onChange={() =>
                            updateTier(index, {
                              splits: tier.splits.map((item, i) => ({
                                ...item,
                                remainder: i === splitIndex
                              }))
                            })
                          }>
                          {t('ui.fe_remainder')}
                        </Radio>
                      </Tooltip>
                      <Button
                        variant="ghost"
                        colorScheme="red"
                        onClick={(event) => {
                          if (event.detail > 1) return;
                          updateTier(index, {
                            splits: tier.splits.filter(
                              (_, i) => i !== splitIndex
                            )
                          });
                        }}>
                        {t('ui.fe_remove')}
                      </Button>
                    </Flex>
                  </SimpleGrid>
                );
              })}
              <Button
                alignSelf="start"
                size="sm"
                colorScheme="blue"
                isDisabled={
                  !recipientRolesReady || tier.splits.length >= recipientLimit
                }
                onClick={(event) => {
                  if (event.detail > 1) return;
                  const recipient = recipientRoleCodes.find(
                    (value) =>
                      value.trim() &&
                      !tier.splits.some((item) => item.recipient === value)
                  );
                  if (recipient)
                    updateTier(index, {
                      splits: [
                        ...tier.splits,
                        {
                          recipient,
                          type: 'PERCENTAGE',
                          value: '0',
                          remainder: false
                        }
                      ]
                    });
                }}>
                {t('ui.fe_add_recipient')}
              </Button>
              <Text fontSize="sm" color="gray.600">
                {recipientRolesReady
                  ? t('ui.fe_split_hint', { maximum: recipientLimit })
                  : t('ui.loading')}
              </Text>
              {tierNoticeKey || hasFixedAllocationCoverageWarning ? (
                <Box
                  bg="purple.50"
                  color="purple.700"
                  borderRadius="md"
                  p={3}
                  fontSize="sm"
                  role="status">
                  <Stack spacing={1}>
                    {tierNoticeKey && (
                      <Text>
                        {t(tierNoticeKey, {
                          maximum: recipientLimit,
                          defaultValue: tierNoticeKey
                        })}
                      </Text>
                    )}
                    {hasFixedAllocationCoverageWarning && (
                      <Text>{t('ui.fe_coverage_warning')}</Text>
                    )}
                  </Stack>
                </Box>
              ) : null}
            </Stack>
          </Box>
        );
      })}
      <Button
        alignSelf="start"
        size="sm"
        colorScheme="blue"
        isDisabled={!recipientRolesReady || !roundingTypesReady}
        onClick={(event) => {
          if (event.detail > 1) return;
          const tier = defaultFeeTiers(
            recipientRoles.data ?? [],
            roundingTypes.data ?? []
          )[0];
          if (!tier) return;
          try {
            tier.min = new Decimal(tiers[tiers.length - 1]?.min || 0)
              .plus(1)
              .toString();
          } catch {
            tier.min = '0';
          }
          onTiersChange([...tiers, tier]);
        }}>
        {t('ui.fe_add_tier')}
      </Button>
    </Stack>
  );
};

export default FeeTierEditor;
