// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  FormControl,
  FormErrorMessage,
  FormLabel,
  HStack,
  Input,
  SimpleGrid,
  Stack,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr
} from '@chakra-ui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Decimal from 'decimal.js';
import { calculateFee, FEE_RECIPIENTS } from '@helpers/fee-engine';
import { getErrorMessage } from '@helpers/errors';
import {
  useCalculateFeeWithPolicy,
  useCalculateScenarioFee
} from '@hooks/services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IFeeCalculationResult,
  type IFeePolicy,
  type IFeeScenario
} from '@typescript/services/fee-engine';

interface FeePolicySummaryProps {
  policy: IFeePolicy;
  scenario: IFeeScenario;
  test?: boolean;
  testOnly?: boolean;
  useApiCalculation?: boolean;
  usePolicyApiCalculation?: boolean;
}

const isFeeCalculationAmountValid = (value: string, precision: number) => {
  const normalizedAmount = value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalizedAmount)) return false;
  const decimalAmount = new Decimal(normalizedAmount);
  return decimalAmount.gte(0) && decimalAmount.decimalPlaces() <= precision;
};

const FeePolicySummary = ({
  policy,
  scenario,
  test = false,
  testOnly = false,
  useApiCalculation = false,
  usePolicyApiCalculation = false
}: FeePolicySummaryProps) => {
  const { t } = useTranslation();
  const calculateMutation = useCalculateScenarioFee();
  const calculatePolicyMutation = useCalculateFeeWithPolicy();
  const isCalculationLoading =
    calculateMutation.isLoading || calculatePolicyMutation.isLoading;
  const [amount, setAmount] = useState('');
  const [calculationResult, setCalculationResult] = useState<
    ReturnType<typeof calculateFee> | IFeeCalculationResult | null
  >(null);
  const [calculationError, setCalculationError] = useState('');
  const [isAmountTouched, setIsAmountTouched] = useState(false);
  const isAmountValid = isFeeCalculationAmountValid(amount, scenario.precision);
  const isAmountInvalid =
    isAmountTouched && amount.trim() !== '' && !isAmountValid;
  const getRecipientLabel = (recipient: string) => {
    if (recipient === 'Hub') return t('ui.fe_hub');
    if (recipient === 'Payee FSP') return t('ui.fe_payee');
    if (recipient === 'Payer FSP') return t('ui.fe_payer');
    return recipient;
  };
  const handleCalculation = async () => {
    const normalizedAmount = amount.trim();
    setIsAmountTouched(true);
    if (!isFeeCalculationAmountValid(normalizedAmount, scenario.precision)) {
      setCalculationResult(null);
      setCalculationError('ui.fe_invalid_amount');
      return;
    }
    setCalculationResult(null);
    setCalculationError('');
    try {
      if (useApiCalculation) {
        const response = await calculateMutation.mutateAsync({
          amount: normalizedAmount,
          currency: scenario.currency,
          scenario: scenario.name
        });
        setCalculationResult(response);
      } else if (usePolicyApiCalculation) {
        if (!policy.id) throw new Error('ui.fe_policy_rules_unavailable');
        const response = await calculatePolicyMutation.mutateAsync({
          amount: normalizedAmount,
          feePolicyId: policy.id
        });
        setCalculationResult(response);
      } else {
        setCalculationResult(
          calculateFee(policy, normalizedAmount, scenario.precision)
        );
      }
    } catch (failure) {
      setCalculationError(
        failure instanceof Error
          ? failure.message
          : getErrorMessage(failure as IApiErrorResponse)
      );
    }
  };
  const isApiCalculationResult = (
    value: typeof calculationResult
  ): value is IFeeCalculationResult =>
    (useApiCalculation || usePolicyApiCalculation) &&
    value !== null &&
    'totalFeeAmount' in value;
  const apiCalculationResult = isApiCalculationResult(calculationResult)
    ? calculationResult
    : null;
  const localCalculationResult =
    calculationResult && !isApiCalculationResult(calculationResult)
      ? calculationResult
      : null;
  return (
    <Stack spacing={4}>
      {!testOnly && (
        <Box
          borderWidth="1px"
          borderColor="gray.100"
          borderRadius="lg"
          overflow="hidden">
          <TableContainer borderTopRadius="lg" overflowX="auto" w="full">
            <Table variant="settings" minW="720px">
              <Thead>
                <Tr>
                  {[
                    t('ui.fe_tier'),
                    t('ui.fe_transfer_range'),
                    t('ui.fe_total_fee'),
                    ...FEE_RECIPIENTS.map(getRecipientLabel)
                  ].map((label) => (
                    <Th key={label}>{label}</Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {policy.tiers.map((tier, index) => {
                  const percentageSplitCount = tier.splits.filter(
                    (item) => item.type === 'PERCENTAGE'
                  ).length;
                  return (
                    <Tr key={`${tier.min}-${index}`}>
                      <Td>{index + 1}</Td>
                      <Td>
                        {new Decimal(tier.min || 0).toFixed(scenario.precision)}{' '}
                        {policy.tiers[index + 1]
                          ? `– ${new Decimal(policy.tiers[index + 1].min || 0).minus(new Decimal(10).pow(-scenario.precision)).toFixed(scenario.precision)}`
                          : t('ui.fe_and_above')}{' '}
                        {scenario.currency}
                      </Td>
                      <Td>
                        {tier.value}
                        {tier.type === 'PERCENTAGE'
                          ? '%'
                          : ` ${scenario.currency}`}
                        <Text mt={1} fontSize="xs" color="gray.500">
                          {tier.rounding}
                        </Text>
                      </Td>
                      {FEE_RECIPIENTS.map((recipient) => {
                        const split = tier.splits.find(
                          (item) => item.recipient === recipient
                        );
                        return (
                          <Td key={recipient}>
                            {split ? (
                              <>
                                {split.value}
                                {split.type === 'PERCENTAGE'
                                  ? '%'
                                  : ` ${scenario.currency}`}
                                <Text fontSize="xs" color="gray.500" mt={1}>
                                  {split.type === 'PERCENTAGE'
                                    ? t('ui.fe_after_fixed')
                                    : ''}
                                  {split.remainder ||
                                  (percentageSplitCount === 1 &&
                                    split.type === 'PERCENTAGE')
                                    ? ` · ${t('ui.fe_remainder')}`
                                    : ''}
                                </Text>
                              </>
                            ) : (
                              '—'
                            )}
                          </Td>
                        );
                      })}
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </TableContainer>
        </Box>
      )}
      {test && (
        <Box
          borderWidth={testOnly ? 0 : '1px'}
          borderRadius="lg"
          p={testOnly ? 0 : 4}>
          {!testOnly && (
            <Text fontWeight="semibold" mb={3}>
              {t('ui.fe_test_policy')}
            </Text>
          )}
          <HStack align="start" flexDirection="column" flexWrap="wrap" gap={2}>
            <FormControl
              maxW={testOnly ? 'full' : '300px'}
              isRequired
              isInvalid={
                isAmountInvalid || calculationError === 'ui.fe_invalid_amount'
              }>
              <FormLabel htmlFor="fee-test-amount">
                {t('ui.fe_transfer_amount')} ({scenario.currency})
              </FormLabel>
              <Input
                id="fee-test-amount"
                inputMode="decimal"
                value={amount}
                onChange={(event) => {
                  setIsAmountTouched(true);
                  setAmount(event.target.value);
                  setCalculationResult(null);
                  setCalculationError('');
                }}
                isDisabled={isCalculationLoading}
              />
              <Box minH={testOnly ? '1.25rem' : '2.5rem'}>
                <FormErrorMessage>{t('ui.fe_invalid_amount')}</FormErrorMessage>
              </Box>
            </FormControl>
            <Button
              colorScheme="blue"
              mt={0}
              onClick={handleCalculation}
              isLoading={isCalculationLoading}
              isDisabled={!isAmountValid || isCalculationLoading}>
              {t('ui.fe_calculate')}
            </Button>
          </HStack>
          {calculationError && calculationError !== 'ui.fe_invalid_amount' && (
            <Alert status="error" mt={4} borderRadius="md">
              <AlertIcon />
              {t(calculationError, { defaultValue: calculationError })}
            </Alert>
          )}
          {calculationResult && (
            <Box mt={4} p={4} bg="blue.50" borderRadius="md" role="status">
              <Text fontWeight="bold" mb={2}>
                {t('ui.fe_total_fee')}:{' '}
                {apiCalculationResult
                  ? apiCalculationResult.totalFeeAmount
                  : localCalculationResult?.total}{' '}
                {apiCalculationResult
                  ? (apiCalculationResult.feeCurrency ?? scenario.currency)
                  : scenario.currency}
              </Text>
              {apiCalculationResult ? (
                <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>
                  {Object.entries(apiCalculationResult.feeSplits ?? {}).map(
                    ([recipient, split]) => {
                      const splitAmount =
                        typeof split === 'object' && split !== null
                          ? split.amount
                          : split;
                      const currency =
                        typeof split === 'object' && split !== null
                          ? split.currency
                          : undefined;
                      const normalizedRecipient =
                        recipient === 'HUB' || recipient === 'Hub'
                          ? 'Hub'
                          : recipient === 'PAYEE_FSP' || recipient === 'Payee'
                            ? 'Payee FSP'
                            : recipient === 'PAYER_FSP' || recipient === 'Payer'
                              ? 'Payer FSP'
                              : recipient;
                      return (
                        <Text key={recipient} fontSize="sm">
                          {getRecipientLabel(normalizedRecipient)}:{' '}
                          {splitAmount}{' '}
                          {currency ??
                            apiCalculationResult.feeCurrency ??
                            scenario.currency}
                        </Text>
                      );
                    }
                  )}
                </SimpleGrid>
              ) : (
                <SimpleGrid columns={{ base: 1, md: 3 }} gap={3}>
                  {localCalculationResult?.splits.map((split) => (
                    <Text key={split.recipient} fontSize="sm">
                      {getRecipientLabel(split.recipient)}: {split.value}{' '}
                      {scenario.currency}
                    </Text>
                  ))}
                </SimpleGrid>
              )}
            </Box>
          )}
        </Box>
      )}
    </Stack>
  );
};

export default FeePolicySummary;
