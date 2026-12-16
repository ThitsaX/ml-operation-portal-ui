// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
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
import { defaultFeeTiers } from '@helpers/fee-engine';
import {
  useGetFeePolicyList,
  useTemplatizeFeePolicy
} from '@hooks/services/fee-engine';
import {
  type IFeePolicyDraft,
  type IFeePolicyListItem,
  type IFeeScenario
} from '@typescript/services/fee-engine';
import { type TFunction } from 'i18next';

type FeePolicyListQuery = ReturnType<typeof useGetFeePolicyList>;
type FeePolicyTemplateQuery = ReturnType<typeof useTemplatizeFeePolicy>;

interface FeePolicySourceStepProps {
  draft: IFeePolicyDraft;
  scenario: IFeeScenario;
  policySourceLabels: Record<IFeePolicyDraft['source'], string>;
  sourcePolicies: IFeePolicyListItem[];
  selectedSourcePolicy?: IFeePolicyListItem;
  policyListQuery: FeePolicyListQuery;
  sourcePolicyQuery: FeePolicyTemplateQuery;
  validationError: string;
  isBusy: boolean;
  recipientRoles: string[];
  roundingTypes: string[];
  t: TFunction;
  onDraftChange: (changes: Partial<IFeePolicyDraft>) => void;
}

const FeePolicySourceStep = ({
  draft,
  scenario,
  policySourceLabels,
  sourcePolicies,
  selectedSourcePolicy,
  policyListQuery,
  sourcePolicyQuery,
  validationError,
  isBusy,
  recipientRoles,
  roundingTypes,
  t,
  onDraftChange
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
            onDraftChange({
              source,
              policyId: '',
              name: '',
              tiers:
                source === 'new'
                  ? defaultFeeTiers(recipientRoles, roundingTypes)
                  : []
            })
          }>
          {policySourceLabels[source]}
        </Button>
      ))}
    </SimpleGrid>
    {draft.source !== 'new' && (
      <FormControl
        isRequired
        isInvalid={[
          'ui.fe_select_policy',
          'ui.fe_policy_rules_unavailable'
        ].includes(validationError)}>
        <FormLabel>
          {t('ui.fe_select_source_policy')} · {scenario.currency}
        </FormLabel>
        <CustomSelect
          isLoading={
            policyListQuery.isFetching ||
            (!!draft.policyId && sourcePolicyQuery.isFetching)
          }
          isDisabled={
            isBusy || policyListQuery.isLoading || policyListQuery.isError
          }
          menuPortalTarget
          menuPlacement="auto"
          noOptionsMessage={() => t('ui.fe_no_policies')}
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
              onDraftChange({
                policyId: policy.id,
                name:
                  policy.name + (draft.source === 'template' ? ' (copy)' : ''),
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
            validationError === 'ui.fe_policy_rules_unavailable'
              ? validationError
              : 'ui.fe_select_policy'
          )}
        </FormErrorMessage>
      </FormControl>
    )}
    {draft.source !== 'existing' && (
      <FormControl
        isRequired
        isInvalid={validationError === 'ui.fe_policy_name_required'}>
        <FormLabel htmlFor="fee-policy-name">
          {t('ui.fe_policy_name')}
        </FormLabel>
        <Input
          id="fee-policy-name"
          value={draft.name}
          onChange={(event) => onDraftChange({ name: event.target.value })}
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
