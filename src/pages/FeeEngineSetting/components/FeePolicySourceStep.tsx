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
  Heading,
  Input,
  SimpleGrid,
  Text
} from '@chakra-ui/react';
import CustomSelect from '@components/interface/CustomSelect';
import { getErrorMessage } from '@helpers/errors';
import { defaultFeeTiers } from '@helpers/fee-engine';
import {
  useGetFeePolicyList,
  useTemplatizeFeePolicy
} from '@hooks/services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IFeePolicyDraft,
  type IFeePolicyListItem,
  type IFeeScenario
} from '@typescript/services/fee-engine';
import { type TFunction } from 'i18next';

type PolicyListQuery = ReturnType<typeof useGetFeePolicyList>;
type SourcePolicyQuery = ReturnType<typeof useTemplatizeFeePolicy>;

interface FeePolicySourceStepProps {
  draft: IFeePolicyDraft;
  scenario: IFeeScenario;
  sourceLabels: Record<IFeePolicyDraft['source'], string>;
  sourcePolicies: IFeePolicyListItem[];
  selectedSourcePolicy?: IFeePolicyListItem;
  policyList: PolicyListQuery;
  sourcePolicy: SourcePolicyQuery;
  policiesUnavailable: boolean;
  rulesUnavailable: boolean;
  error: string;
  isBusy: boolean;
  t: TFunction;
  onUpdate: (changes: Partial<IFeePolicyDraft>) => void;
}

const FeePolicySourceStep = ({
  draft,
  scenario,
  sourceLabels,
  sourcePolicies,
  selectedSourcePolicy,
  policyList,
  sourcePolicy,
  policiesUnavailable,
  rulesUnavailable,
  error,
  isBusy,
  t,
  onUpdate
}: FeePolicySourceStepProps) => (
  <>
    <Heading fontSize="lg">{t('ui.fe_choose_source')}</Heading>
    <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={4}>
      {(['new', 'template', 'existing'] as const).map((source) => (
        <Button
          key={source}
          h="auto"
          whiteSpace="normal"
          p={4}
          variant="outline"
          borderColor={draft.source === source ? 'blue.600' : 'gray.200'}
          bg={draft.source === source ? 'blue.50' : 'transparent'}
          _hover={{
            bg: draft.source === source ? 'blue.100' : 'gray.50'
          }}
          _active={{
            bg: draft.source === source ? 'blue.100' : 'gray.100'
          }}
          isDisabled={isBusy}
          onClick={() =>
            onUpdate({
              source,
              policyId: '',
              name: '',
              tiers:
                source === 'new' ? defaultFeeTiers(scenario.currency) : []
            })
          }>
          {sourceLabels[source]}
        </Button>
      ))}
    </SimpleGrid>
    {draft.source !== 'new' && (
      <FormControl
        isRequired
        isInvalid={[
          'ui.fe_select_policy',
          'ui.fe_policy_rules_unavailable'
        ].includes(error)}>
        <FormLabel>
          {t('ui.fe_select_source_policy')} · {scenario.currency}
        </FormLabel>
        <CustomSelect
          isLoading={
            policyList.isFetching ||
            (!!draft.policyId && sourcePolicy.isFetching)
          }
          isDisabled={isBusy || policiesUnavailable}
          menuPortalTarget
          menuPlacement="auto"
          options={sourcePolicies.map((policy) => ({
            value: policy.id,
            label: `${policy.name} · ${policy.id}`
          }))}
          placeholder={t('ui.fe_search_policy')}
          value={
            draft.policyId
              ? {
                  value: draft.policyId,
                  label: selectedSourcePolicy?.name ?? ''
                }
              : null
          }
          onChange={(option) => {
            const policy = sourcePolicies.find(
              (item) => item.id === option?.value
            );
            if (policy)
              onUpdate({
                policyId: policy.id,
                name:
                  policy.name +
                  (draft.source === 'template' ? ' (copy)' : ''),
                tiers: []
              });
          }}
        />
        <FormHelperText>
          {selectedSourcePolicy
            ? `${selectedSourcePolicy.id} · ${selectedSourcePolicy.transactionCurrency}`
            : t('ui.fe_source_currency_hint')}
        </FormHelperText>
        <FormErrorMessage>
          {t(
            error === 'ui.fe_policy_rules_unavailable'
              ? error
              : 'ui.fe_select_policy'
          )}
        </FormErrorMessage>
        {rulesUnavailable && (
          <Alert mt={3} status="error" borderRadius="md">
            <AlertIcon />
            {sourcePolicy.error instanceof Error
              ? t(sourcePolicy.error.message, {
                  defaultValue: t('ui.fe_policy_rules_unavailable')
                })
              : getErrorMessage(sourcePolicy.error as IApiErrorResponse) ||
                t('ui.fe_policy_rules_unavailable')}
            <Button
              type="button"
              variant="link"
              ml={4}
              isLoading={sourcePolicy.isFetching}
              onClick={() => sourcePolicy.refetch({ cancelRefetch: false })}>
              {t('ui.rp_retry')}
            </Button>
          </Alert>
        )}
        {(policyList.isError ||
          (policyList.isSuccess && !sourcePolicies.length)) && (
          <Alert
            mt={3}
            status={policyList.isError ? 'error' : 'info'}
            borderRadius="md">
            <AlertIcon />
            {t(policyList.isError ? 'ui.load_failed' : 'ui.no_data_found')}
            <Button
              type="button"
              variant="link"
              ml={4}
              isLoading={policyList.isFetching}
              onClick={() => policyList.refetch({ cancelRefetch: false })}>
              {t('ui.rp_retry')}
            </Button>
          </Alert>
        )}
      </FormControl>
    )}
    {draft.source !== 'existing' && (
      <FormControl
        isRequired
        isInvalid={error === 'ui.fe_policy_name_required'}>
        <FormLabel htmlFor="fee-policy-name">
          {t('ui.fe_policy_name')}
        </FormLabel>
        <Input
          id="fee-policy-name"
          value={draft.name}
          onChange={(event) => onUpdate({ name: event.target.value })}
        />
        <FormErrorMessage>{t('ui.fe_policy_name_required')}</FormErrorMessage>
      </FormControl>
    )}
    <Text fontSize="sm" color="gray.600">
      {t('ui.fe_immutable_hint')}
    </Text>
  </>
);

export default FeePolicySourceStep;
