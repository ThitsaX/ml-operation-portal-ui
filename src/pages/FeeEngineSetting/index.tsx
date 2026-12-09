// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Box,
  Button,
  Center,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Heading,
  Input,
  SimpleGrid,
  Spinner,
  Stack,
  Td,
  Text,
  Tr,
  VStack,
  useToast
} from '@chakra-ui/react';
import { memo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { ITimezoneOption } from 'react-timezone-select';
import { FiPlus } from 'react-icons/fi';
import { getErrorMessage } from '@helpers/errors';
import { hasActionPermission } from '@helpers/permissions';
import { type IApiErrorResponse } from '@typescript/services';
import { formatEpochToTZ } from '@helpers/dateHelper';
import CustomSelect from '@components/interface/CustomSelect';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import ConfirmDialog from '@components/interface/ConfirmationDialog';
import {
  useGetFeeEngineData,
  useRequestFeeEngineChange
} from '@hooks/services/fee-engine';
import { type RootState } from '@store';
import { useGetUserState } from '@store/hooks';
import { useGetCurrencyList } from '@hooks/services/rate-policy';
import {
  type FeeEngineChange,
  type IFeePolicy,
  type IFeeScenario,
  type IFeeSchedule
} from '@typescript/services/fee-engine';
import CreateScenarioModal from './components/CreateScenarioModal';
import FeeScenarioDetails from './components/FeeScenarioDetails';
import FeePolicyDetailsModal from './components/FeePolicyDetailsModal';
import FeePolicyWizard from './components/FeePolicyWizard';

import SettingsPage from '@components/interface/Settings/SettingsPage';

const FeeEngineSetting = () => {
  const { t } = useTranslation();
  const toast = useToast();
  const pendingSubmission = useRef<Promise<void> | null>(null);
  const closeModal = () => {
    if (!pendingSubmission.current) setModal(null);
  };
  const user = useGetUserState();
  const canRequestApproval = hasActionPermission('CreateApprovalRequest');
  const currencies = useGetCurrencyList();
  const timezone = useSelector<RootState, ITimezoneOption>(
    (state) => state.app.selectedTimezone
  ).value;
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('scenario');
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState('All');
  const [status, setStatus] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [isSaving, setIsSaving] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [modal, setModal] = useState<
    'create' | 'test' | 'schedule' | 'status' | 'remove' | null
  >(null);
  const [inspectedSchedule, setInspectedSchedule] =
    useState<IFeeSchedule | null>(null);
  const [testPolicy, setTestPolicy] = useState<IFeePolicy | null>(null);
  const { data, isLoading, isError, refetch, isFetching } =
    useGetFeeEngineData();
  const request = useRequestFeeEngineChange(
    user.data?.name || user.data?.email || t('ui.user')
  );
  const formatDate = (value: string) =>
    formatEpochToTZ(Date.parse(value), timezone, 'YYYY-MM-DDTHH:mm:ssZ');
  const submit = (change: FeeEngineChange) => {
    if (pendingSubmission.current) return pendingSubmission.current;
    setIsSaving(true);
    const submission = (async () => {
      try {
        await request.mutateAsync(change);
        setWizard(false);
        setModal(null);
        toast({
          position: 'top',
          description: t(
            change.action === 'CREATE_SCENARIO'
              ? 'ui.fe_scenario_request_submitted'
              : change.action === 'ASSIGN_POLICY'
                ? 'ui.fe_policy_request_submitted'
                : change.action === 'SET_SCENARIO_STATUS'
                  ? change.data.enabled
                    ? 'ui.fe_activation_request_submitted'
                    : 'ui.fe_deactivation_request_submitted'
                  : 'ui.rp_request_saved'
          ),
          status: 'success',
          duration: 3000,
          isClosable: true
        });
      } finally {
        setIsSaving(false);
      }
    })();
    pendingSubmission.current = submission;
    const clearSubmission = () => {
      pendingSubmission.current = null;
    };
    void submission.then(clearSubmission, clearSubmission);
    return submission;
  };
  if (isLoading)
    return (
      <Center minH="320px">
        <Spinner color="primary" size="xl" />
      </Center>
    );
  if (isError || !data)
    return (
      <Alert status="error">
        <AlertIcon />
        {t('ui.fe_load_failed')}
        <Button
          ml={4}
          isLoading={isFetching}
          onClick={() => refetch({ cancelRefetch: false })}>
          {t('ui.rp_retry')}
        </Button>
      </Alert>
    );
  const scenario = data.scenarios.find((item) => item.id === selectedId);
  const inspectedPolicy = data.policies.find(
    (item) => item.id === inspectedSchedule?.policyId
  );
  const scenarios = data.scenarios
    .filter(
      (item) =>
        (status === 'ALL' || item.enabled === (status === 'true')) &&
        (currency === 'All' || item.currency === currency) &&
        `${item.name} ${item.id}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
    )
    .sort((left, right) => Number(right.enabled) - Number(left.enabled));

  return (
    <SettingsPage isDetail={!!selectedId} pendingLayout={!selectedId}>
      <VStack
        align="flex-start"
        minW={0}
        w="full"
        h="full"
        p={!selectedId ? 3 : 0}
        spacing={!selectedId ? 0 : 6}
        mt={!selectedId ? 10 : 0}>
        {scenario ? (
          wizard ? (
            <FeePolicyWizard
              key={scenario.id}
              scenario={scenario}
              timezone={timezone}
              isSaving={isSaving}
              onCancel={() => {
                if (!pendingSubmission.current) setWizard(false);
              }}
              onSubmit={(draft) =>
                submit({
                  action: 'ASSIGN_POLICY',
                  data: { scenarioId: scenario.id, draft }
                })
              }
            />
          ) : (
            <FeeScenarioDetails
              key={scenario.id}
              data={data}
              scenario={scenario}
              formatDate={formatDate}
              onBack={() => {
                setSearchParams({});
                setWizard(false);
              }}
              onAssign={() => setWizard(true)}
              canRequestApproval={canRequestApproval}
              onStatus={() => setModal('status')}
              onTest={(policy) => {
                setTestPolicy(policy);
                setModal('test');
              }}
              onInspect={(schedule) => {
                setInspectedSchedule(schedule);
                setModal('schedule');
              }}
              onRemove={(schedule) => {
                setInspectedSchedule(schedule);
                setModal('remove');
              }}
            />
          )
        ) : selectedId ? (
          <Stack>
            <Alert status="warning">
              <AlertIcon />
              {t('ui.fe_scenario_not_found')}
            </Alert>
            <Button onClick={() => setSearchParams({})}>
              {t('ui.fe_all_scenarios')}
            </Button>
          </Stack>
        ) : (
          <>
            <Flex
              w="full"
              mb={6}
              justify="space-between"
              align="flex-start"
              gap={4}
              flexWrap="wrap">
              <Box>
                <Heading fontSize="2xl" fontWeight="bold">
                  {t('ui.fee_engine_setting')}
                </Heading>
                <Text color="gray.600" mt={2}>
                  {t('ui.fe_description')}
                </Text>
              </Box>
              <Flex gap={3} flexWrap="wrap">
                {canRequestApproval && (
                  <Button
                    colorScheme="blue"
                    leftIcon={<FiPlus />}
                    isDisabled={isSaving}
                    onClick={() => {
                      if (!pendingSubmission.current) setModal('create');
                    }}>
                    {t('ui.fe_create_scenario')}
                  </Button>
                )}
              </Flex>
            </Flex>
            <SimpleGrid
              columns={{ base: 1, md: 4 }}
              spacing={2}
              w="full"
              mt={2}
              mb={6}>
              <FormControl>
                <FormLabel htmlFor="scenario-search">
                  {t('ui.fe_search_scenarios')}
                </FormLabel>
                <Input
                  id="scenario-search"
                  placeholder={t('ui.fe_search_scenario_placeholder')}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </FormControl>
              <FormControl isInvalid={currencies.isError}>
                <FormLabel>{t('ui.fe_currency')}</FormLabel>
                <CustomSelect
                  options={[
                    { value: 'All', label: t('ui.all') },
                    ...(currencies.data ?? []).map((item) => ({
                      value: item,
                      label: item
                    }))
                  ]}
                  value={{
                    value: currency,
                    label: currency === 'All' ? t('ui.all') : currency
                  }}
                  isLoading={currencies.isFetching}
                  isDisabled={currencies.isLoading || currencies.isError}
                  onChange={(option) => setCurrency(option?.value ?? 'All')}
                />
                <FormErrorMessage>
                  {t('ui.load_failed')}
                  <Button
                    variant="link"
                    size="sm"
                    ml={2}
                    isLoading={currencies.isFetching}
                    onClick={() =>
                      currencies.refetch({ cancelRefetch: false })
                    }>
                    {t('ui.rp_retry')}
                  </Button>
                </FormErrorMessage>
              </FormControl>
              <FormControl>
                <FormLabel>{t('ui.rp_status')}</FormLabel>
                <CustomSelect
                  options={[
                    { value: 'ALL', label: t('ui.all') },
                    { value: 'true', label: t('ui.rp_enabled') },
                    { value: 'false', label: t('ui.rp_disabled') }
                  ]}
                  value={{
                    value: status,
                    label:
                      status === 'ALL'
                        ? t('ui.all')
                        : t(
                            status === 'true'
                              ? 'ui.rp_enabled'
                              : 'ui.rp_disabled'
                          )
                  }}
                  onChange={(option) =>
                    setStatus((option?.value as typeof status) ?? 'ALL')
                  }
                />
              </FormControl>
            </SimpleGrid>
            <SettingsTable
              resetPageKey={`${query}-${currency}-${status}`}
              columns={[
                {
                  Header: t('ui.fe_scenario'),
                  id: 'scenario',
                  accessor: (item: IFeeScenario) => item.name
                },
                {
                  Header: () => (
                    <Text w="full" textAlign="center">
                      {t('ui.fe_currency')}
                    </Text>
                  ),
                  accessor: 'currency'
                },
                {
                  Header: () => (
                    <Text w="full" textAlign="center">
                      {t('ui.rp_status')}
                    </Text>
                  ),
                  id: 'status',
                  accessor: (item: IFeeScenario) =>
                    t(item.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')
                },
                { Header: t('ui.rp_action'), id: 'action', disableSortBy: true }
              ]}
              defaultPageSize={10}
              rows={scenarios}
              emptyText={t('ui.fe_no_scenarios')}
              renderRow={(item) => (
                <Tr key={item.id}>
                  <Td>
                    <Text fontWeight="semibold">{item.name}</Text>
                  </Td>
                  <Td textAlign="center">{item.currency}</Td>
                  <Td textAlign="center">
                    <Text fontWeight="medium">
                      {t(item.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')}
                    </Text>
                  </Td>
                  <Td>
                    <Button
                      size="sm"
                      colorScheme="blue"
                      onClick={() => {
                        setSearchParams({ scenario: item.id });
                        setWizard(false);
                      }}>
                      {t('ui.rp_manage')}
                    </Button>
                  </Td>
                </Tr>
              )}
            />
          </>
        )}
        {modal === 'create' && (
          <CreateScenarioModal
            isSaving={isSaving}
            onClose={closeModal}
            onSubmit={submit}
          />
        )}
        <ConfirmDialog
          isOpen={modal === 'status' || modal === 'remove'}
          isLoading={isSaving}
          onCancel={closeModal}
          title={String(
            t(
              modal === 'remove'
                ? 'ui.fe_request_removal'
                : scenario?.enabled
                  ? 'ui.rp_request_disable'
                  : 'ui.rp_request_enable'
            )
          )}
          message={t('ui.fe_change_confirmation')}
          confirmText={t('ui.rp_request_approval')}
          onConfirm={async () => {
            if (pendingSubmission.current || isSaving) return;
            try {
              if (modal === 'remove' && inspectedSchedule)
                await submit({
                  action: 'REMOVE_SCHEDULE',
                  data: { scheduleId: inspectedSchedule.id }
                });
              else if (scenario)
                await submit({
                  action: 'SET_SCENARIO_STATUS',
                  data: { scenarioId: scenario.id, enabled: !scenario.enabled }
                });
            } catch (error) {
              toast({
                description:
                  error instanceof Error
                    ? t(error.message, {
                        defaultValue: t('ui.rp_request_failed')
                      })
                    : getErrorMessage(error as IApiErrorResponse) ||
                      t('ui.rp_request_failed'),
                status: 'error',
                isClosable: true,
                duration: 3000
              });
            }
          }}
        />
        <FeePolicyDetailsModal
          isOpen={modal === 'test' || modal === 'schedule'}
          onClose={closeModal}
          policy={
            modal === 'test' ? (testPolicy ?? undefined) : inspectedPolicy
          }
          scenario={scenario}
          schedule={
            modal === 'schedule' ? (inspectedSchedule ?? undefined) : undefined
          }
          scheduleState={inspectedSchedule?.status}
          formatDate={formatDate}
        />
      </VStack>
    </SettingsPage>
  );
};

export default memo(FeeEngineSetting);
