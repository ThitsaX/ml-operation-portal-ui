// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  Input,
  SimpleGrid,
  Stack,
  Td,
  Text,
  Tr,
  VStack,
  useToast
} from '@chakra-ui/react';
import { memo, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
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
  const canRequestScenarioCreation = hasActionPermission(
    'RequestScenarioCreationApproval'
  );
  const canRequestScenarioActivation = hasActionPermission(
    'RequestScenarioActivationApproval'
  );
  const canRequestScenarioDeactivation = hasActionPermission(
    'RequestScenarioDeactivationApproval'
  );
  const canRequestFeePolicyCreation = hasActionPermission(
    'RequestFeePolicyCreationApproval'
  );
  const canRequestFeePolicyScheduleRemoval = hasActionPermission(
    'RequestFeePolicyScheduleRemovalApproval'
  );
  const currencies = useGetCurrencyList();
  const selectedTimezone = useSelector<RootState, ITimezoneOption>(
    (state) => state.app.selectedTimezone
  );
  const timezone = selectedTimezone.value;
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedScenarioId = searchParams.get('scenario');
  const routeScenario = (location.state as { scenario?: IFeeScenario } | null)
    ?.scenario;
  const [scenarioSearch, setScenarioSearch] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('All');
  const [scenarioStatusFilter, setScenarioStatusFilter] = useState<
    'ALL' | 'true' | 'false'
  >('ALL');
  const [isSaving, setIsSaving] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [modal, setModal] = useState<
    'create' | 'test' | 'schedule' | 'status' | 'remove' | null
  >(null);
  const [inspectedSchedule, setInspectedSchedule] =
    useState<IFeeSchedule | null>(null);
  const [testPolicy, setTestPolicy] = useState<IFeePolicy | null>(null);
  const {
    data: fetchedData,
    isLoading,
    isFetching,
    isError,
    error
  } = useGetFeeEngineData();
  const feeEngineRequest = useRequestFeeEngineChange(
    user.data?.name || user.data?.email || t('ui.user')
  );
  useEffect(() => {
    if (!isError) return;
    const description =
      getErrorMessage(error as IApiErrorResponse) ||
      t('ui.something_went_wrong');
    toast({
      title: t('ui.fe_load_failed'),
      position: 'top',
      description,
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [error, isError, t, toast]);

  const formatDate = (value: string) =>
    formatEpochToTZ(Date.parse(value), timezone, 'YYYY-MM-DDTHH:mm:ssZ');
  const formatLastUpdated = (value: string) =>
    formatEpochToTZ(Date.parse(value), timezone, 'DD/MM/YYYY hh:mm:ss A');

  const handleFeeEngineChange = (change: FeeEngineChange) => {
    if (pendingSubmission.current) return pendingSubmission.current;
    if (change.action === 'CREATE_SCENARIO') {
      const scenarioName = change.data.name.trim().toUpperCase();
      const currency = change.data.currency.trim().toUpperCase();
      const scenarioExists = feeEngineData.scenarios.some(
        (item) =>
          item.name.trim().toUpperCase() === scenarioName &&
          item.currency.trim().toUpperCase() === currency
      );
      if (scenarioExists) {
        toast({
          title: t('ui.error'),
          position: 'top',
          description: t('ui.fe_duplicate_scenario_currency'),
          status: 'error',
          duration: 3000,
          isClosable: true
        });
        return Promise.resolve();
      }
    }
    setIsSaving(true);
    const submission = (async () => {
      try {
        await feeEngineRequest.mutateAsync(change);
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
                  : 'ui.fe_request_saved'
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
  const feeEngineData = fetchedData ?? {
    total: 0,
    totalPages: 0,
    scenarios: [],
    policies: [],
    schedules: [],
    requests: []
  };
  const selectedScenario =
    routeScenario?.id === selectedScenarioId
      ? routeScenario
      : feeEngineData.scenarios.find((item) => item.id === selectedScenarioId);
  useEffect(() => {
    if (selectedScenarioId && !selectedScenario && !isLoading && !isError) {
      toast({
        title: t('ui.error'),
        position: 'top',
        description: t('ui.fe_scenario_not_found'),
        status: 'error',
        duration: 3000,
        isClosable: true
      });
    }
  }, [isError, isLoading, selectedScenario, selectedScenarioId, t, toast]);
  const inspectedPolicy = feeEngineData.policies.find(
    (item) => item.id === inspectedSchedule?.policyId
  );
  const filteredScenarios = feeEngineData.scenarios
    .filter(
      (item) =>
        (scenarioStatusFilter === 'ALL' ||
          item.enabled === (scenarioStatusFilter === 'true')) &&
        (currencyFilter === 'All' || item.currency === currencyFilter) &&
        `${item.name} ${item.id}`
          .toLowerCase()
          .includes(scenarioSearch.trim().toLowerCase())
    )
    .sort((left, right) => Number(right.enabled) - Number(left.enabled));

  return (
    <SettingsPage
      isDetail={!!selectedScenarioId}
      pendingLayout={!selectedScenarioId}>
      <VStack
        align="flex-start"
        minW={0}
        w="full"
        h="full"
        p={!selectedScenarioId ? 3 : 0}
        spacing={!selectedScenarioId ? 0 : 6}
        mt={!selectedScenarioId ? 10 : 0}>
        {selectedScenario ? (
          wizard ? (
            <FeePolicyWizard
              key={selectedScenario.id}
              scenario={selectedScenario}
              timezone={timezone}
              isSaving={isSaving}
              onCancel={() => {
                if (!pendingSubmission.current) setWizard(false);
              }}
              onSubmit={(draft, recipientRoles) =>
                handleFeeEngineChange({
                  action: 'ASSIGN_POLICY',
                  data: {
                    scenarioId: selectedScenario.id,
                    draft,
                    recipientRoles
                  }
                })
              }
            />
          ) : (
            <FeeScenarioDetails
              key={selectedScenario.id}
              data={feeEngineData}
              scenario={selectedScenario}
              formatDate={formatDate}
              formatLastUpdated={formatLastUpdated}
              timezoneLabel={selectedTimezone.label}
              onBack={() => {
                setSearchParams({});
                setWizard(false);
              }}
              onAssign={() => setWizard(true)}
              canRequestFeePolicyCreation={canRequestFeePolicyCreation}
              canRequestFeePolicyScheduleRemoval={
                canRequestFeePolicyScheduleRemoval
              }
              canRequestScenarioActivation={canRequestScenarioActivation}
              canRequestScenarioDeactivation={canRequestScenarioDeactivation}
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
        ) : selectedScenarioId ? (
          <Stack spacing={6} w="full">
            <Heading fontSize="2xl" fontWeight="bold">
              {selectedScenarioId}
            </Heading>
            <Box
              borderWidth="1px"
              borderColor="gray.200"
              borderRadius="lg"
              p={6}>
              <Text color="gray.600">
                {isLoading
                  ? t('ui.fe_loading_scenario')
                  : t('ui.fe_scenario_not_found')}
              </Text>
            </Box>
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
                {canRequestScenarioCreation && (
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
                  value={scenarioSearch}
                  onChange={(event) => setScenarioSearch(event.target.value)}
                />
              </FormControl>
              <FormControl>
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
                    value: currencyFilter,
                    label:
                      currencyFilter === 'All' ? t('ui.all') : currencyFilter
                  }}
                  isLoading={currencies.isFetching}
                  isDisabled={currencies.isLoading || currencies.isError}
                  onChange={(option) =>
                    setCurrencyFilter(option?.value ?? 'All')
                  }
                />
              </FormControl>
              <FormControl>
                <FormLabel>{t('ui.fe_status')}</FormLabel>
                <CustomSelect
                  options={[
                    { value: 'ALL', label: t('ui.all') },
                    { value: 'true', label: t('ui.fe_enabled') },
                    { value: 'false', label: t('ui.fe_disabled') }
                  ]}
                  value={{
                    value: scenarioStatusFilter,
                    label:
                      scenarioStatusFilter === 'ALL'
                        ? t('ui.all')
                        : t(
                            scenarioStatusFilter === 'true'
                              ? 'ui.fe_enabled'
                              : 'ui.fe_disabled'
                          )
                  }}
                  onChange={(option) =>
                    setScenarioStatusFilter(
                      (option?.value as typeof scenarioStatusFilter) ?? 'ALL'
                    )
                  }
                />
              </FormControl>
            </SimpleGrid>
            <SettingsTable
              resetPageKey={`${scenarioSearch}-${currencyFilter}-${scenarioStatusFilter}`}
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
                      {t('ui.fe_status')}
                    </Text>
                  ),
                  id: 'status',
                  accessor: (item: IFeeScenario) =>
                    t(item.enabled ? 'ui.fe_enabled' : 'ui.fe_disabled')
                },
                { Header: t('ui.fe_action'), id: 'action', disableSortBy: true }
              ]}
              defaultPageSize={10}
              rows={filteredScenarios}
              emptyText={t('ui.fe_no_scenarios')}
              isLoading={isLoading || isFetching}
              loadingText={t('ui.fe_loading_scenarios')}
              renderRow={(item) => (
                <Tr key={item.id}>
                  <Td>
                    <Text fontWeight="semibold">{item.name}</Text>
                    <Text color="gray.600" fontSize="sm" mt={1}>
                      {item.id}
                    </Text>
                  </Td>
                  <Td textAlign="center">{item.currency}</Td>
                  <Td textAlign="center">
                    <Text fontWeight="medium">
                      {t(item.enabled ? 'ui.fe_enabled' : 'ui.fe_disabled')}
                    </Text>
                  </Td>
                  <Td>
                    <Button
                      size="sm"
                      colorScheme="blue"
                      onClick={() => {
                        navigate(
                          `${location.pathname}?scenario=${encodeURIComponent(item.id)}`,
                          { state: { scenario: item } }
                        );
                        setWizard(false);
                      }}>
                      {t('ui.fe_manage')}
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
            onSubmit={handleFeeEngineChange}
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
                : selectedScenario?.enabled
                  ? 'ui.fe_request_disable'
                  : 'ui.fe_request_enable'
            )
          )}
          message={t('ui.fe_change_confirmation')}
          confirmText={t('ui.fe_request_approval')}
          onConfirm={async () => {
            if (pendingSubmission.current || isSaving) return;
            try {
              if (modal === 'remove' && inspectedSchedule)
                await handleFeeEngineChange({
                  action: 'REMOVE_SCHEDULE',
                  data: { scheduleId: inspectedSchedule.id }
                });
              else if (selectedScenario)
                await handleFeeEngineChange({
                  action: 'SET_SCENARIO_STATUS',
                  data: {
                    scenarioId: selectedScenario.id,
                    enabled: !selectedScenario.enabled
                  }
                });
            } catch (error) {
              const isStaleScheduleRemoval =
                modal === 'remove' &&
                error instanceof Error &&
                error.message === 'ui.fe_future_removal_only';
              if (isStaleScheduleRemoval) setModal(null);
              toast({
                title: t('ui.error'),
                position: 'top',
                description:
                  error instanceof Error
                    ? t(error.message, {
                        defaultValue: t('ui.fe_request_failed')
                      })
                    : getErrorMessage(error as IApiErrorResponse) ||
                      t('ui.fe_request_failed'),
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
          scenario={selectedScenario}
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
