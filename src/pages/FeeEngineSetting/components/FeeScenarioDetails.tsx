// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Center,
  Spinner,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  IconButton,
  Input,
  SimpleGrid,
  Stack,
  Td,
  Text,
  Tr,
  Tooltip,
  useToast
} from '@chakra-ui/react';
import { type SortingRule } from 'react-table';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft, FiRefreshCw } from 'react-icons/fi';
import CustomSelect from '@components/interface/CustomSelect';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import {
  useGetCurrentFeePolicy,
  useGetFeePolicyScheduleList
} from '@hooks/services/fee-engine';
import {
  type IFeePolicy,
  type IFeePolicySchedule,
  type IFeeScenario,
  type IFeeSchedule
} from '@typescript/services/fee-engine';
import { getErrorMessage } from '@helpers/errors';
import { getFeeScenarioId, isFeeScenarioEnabled } from '@helpers/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import FeePolicySummary from './FeePolicySummary';

interface FeeScenarioDetailsProps {
  scenario: IFeeScenario;
  isScenarioStatusReady: boolean;
  canChangeScenarioStatus: boolean;
  onRefreshScenario: () => Promise<boolean>;
  formatDate: (value: string) => string;
  formatLastUpdated: (value: string) => string;
  timezoneLabel: string;
  onBack: () => void;
  onAssign: () => void;
  canRequestFeePolicyCreation: boolean;
  canRequestFeePolicyScheduleRemoval: boolean;
  canRequestScenarioActivation: boolean;
  canRequestScenarioDeactivation: boolean;
  onStatus: () => void;
  onTest: (policy: IFeePolicy) => void;
  onInspect: (schedule: IFeeSchedule) => void;
  onRemove: (schedule: IFeeSchedule) => void;
}

const FeeScenarioDetails = ({
  scenario,
  isScenarioStatusReady,
  canChangeScenarioStatus,
  onRefreshScenario,
  formatDate,
  formatLastUpdated,
  timezoneLabel,
  onBack,
  onAssign,
  canRequestFeePolicyCreation,
  canRequestFeePolicyScheduleRemoval,
  canRequestScenarioActivation,
  canRequestScenarioDeactivation,
  onStatus,
  onTest,
  onInspect,
  onRemove
}: FeeScenarioDetailsProps) => {
  const { t } = useTranslation();
  const toast = useToast();
  const scenarioId = getFeeScenarioId(scenario);
  const isScenarioEnabled = isFeeScenarioEnabled(scenario);
  const canRequestScenarioStatus = isScenarioEnabled
    ? canRequestScenarioDeactivation
    : canRequestScenarioActivation;
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleStatus, setScheduleStatus] = useState('Current + Future');
  const [scheduleSort, setScheduleSort] = useState<
    SortingRule<IFeePolicySchedule>[]
  >([{ id: 'effectiveAt', desc: false }]);
  const [refreshedAt, setRefreshedAt] = useState(() =>
    new Date().toISOString()
  );
  const scheduleQuery = useGetFeePolicyScheduleList(scenarioId);
  const currentPolicyQuery = useGetCurrentFeePolicy(scenarioId);
  const isCurrentPolicyError =
    currentPolicyQuery.isError ||
    (!!currentPolicyQuery.data &&
      currentPolicyQuery.data.currency !== scenario.currency);
  const currentPolicy = isCurrentPolicyError
    ? undefined
    : currentPolicyQuery.data;
  const refreshDetails = async () => {
    // A missing current policy is an expected empty state; schedule failures are refresh errors.
    const [scenarioRefreshed, , scheduleResult] = await Promise.all([
      onRefreshScenario(),
      currentPolicyQuery.refetch(),
      scheduleQuery.refetch()
    ]);
    if (scheduleResult.isError) {
      toast({
        title: t('ui.error'),
        position: 'top',
        description:
          getErrorMessage(scheduleResult.error as IApiErrorResponse) ||
          t('ui.something_went_wrong'),
        status: 'error',
        duration: 3000,
        isClosable: true
      });
      return;
    }
    if (!scenarioRefreshed) return;
    setRefreshedAt(new Date().toISOString());
    toast({
      title: t('ui.data_refreshed'),
      position: 'top',
      status: 'success',
      duration: 3000,
      isClosable: true
    });
  };

  useEffect(() => {
    if (!scheduleQuery.isError) return;
    toast({
      title: t('ui.error'),
      position: 'top',
      description:
        getErrorMessage(scheduleQuery.error as IApiErrorResponse) ||
        t('ui.something_went_wrong'),
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [scheduleQuery.error, scheduleQuery.isError, t, toast]);

  const getScheduleStatusLabel = (scheduleState: string) =>
    scheduleState === 'All'
      ? t('ui.all')
      : scheduleState === 'Current + Future'
        ? t('ui.fe_current_future')
        : t(`ui.fe_state_${scheduleState.toLowerCase()}`, {
            defaultValue: scheduleState
          });
         
  const filteredSchedules = (scheduleQuery.data?.policySchedules ?? []).filter(
    (schedule) => {
      const scheduleState = schedule.status;
      return (
        schedule.scenarioId === scenarioId &&
        (scheduleStatus === 'All' ||
          (scheduleStatus === 'Current + Future'
            ? ['Current', 'Future'].includes(scheduleState)
            : scheduleStatus === scheduleState)) &&
        `${schedule.policyName} ${schedule.policyId}`
          .toLowerCase()
          .includes(scheduleSearch.trim().toLowerCase())
      );
    }
  );

  return (
    <Stack spacing={6} w="full">
      <Flex justify="space-between" gap={3} flexWrap="wrap">
        <Button colorScheme="blue" leftIcon={<FiArrowLeft />} onClick={onBack}>
          {t('ui.fe_all_scenarios')}
        </Button>
        {canRequestScenarioStatus && isScenarioStatusReady && (
          <Button
            colorScheme="blue"
            isDisabled={!canChangeScenarioStatus}
            onClick={onStatus}>
            {t(
              isScenarioEnabled
                ? 'ui.fe_request_disable'
                : 'ui.fe_request_enable'
            )}
          </Button>
        )}
      </Flex>
      <Flex justify="space-between" gap={4} align="center" flexWrap="wrap">
        <Box>
          <Heading fontSize="xl">
            {isScenarioStatusReady
              ? `${scenario.name} · ${scenario.currency}`
              : ''}
          </Heading>
          <Text fontSize="sm" color="gray.600" mt={2}>
            {isScenarioStatusReady
              ? `${scenario.id} · ${t(
                  isScenarioEnabled ? 'ui.fe_enabled' : 'ui.fe_disabled'
                )}`
              : ''}
          </Text>
        </Box>
        {canRequestFeePolicyCreation && (
          <Button colorScheme="blue" onClick={onAssign}>
            {t('ui.fe_create_assign')}
          </Button>
        )}
      </Flex>
      <Box borderWidth="1px" borderRadius="lg" p={5}>
        <HStack align="center" mb={4}>
          <Tooltip label={t('ui.refresh_data')} bg="white" color="black">
            <IconButton
              colorScheme="muted"
              variant="ghost"
              aria-label={t('ui.refresh_data')}
              icon={<FiRefreshCw />}
              onClick={() => void refreshDetails()}
            />
          </Tooltip>
          <Text fontSize="sm" color="muted.700" role="status">
            {t('ui.last_updated_at')}{' '}
            {`${formatLastUpdated(refreshedAt)} ${timezoneLabel}`}
          </Text>
        </HStack>
        <Flex justify="space-between" align="center" mb={4} gap={3}>
          <Heading fontSize="lg">{t('ui.fe_current_policy')}</Heading>
          <Button
            colorScheme="blue"
            size="sm"
            isDisabled={!currentPolicy || currentPolicyQuery.isFetching}
            onClick={() => currentPolicy && onTest(currentPolicy)}>
            {t('ui.fe_test_current')}
          </Button>
        </Flex>
        {currentPolicyQuery.isLoading ? (
          <Center py={10}>
            <Spinner color="primary" />
          </Center>
        ) : currentPolicy ? (
          <Stack spacing={3}>
            <Box>
              <Text fontWeight="semibold">{currentPolicy.name}</Text>
              <Text fontSize="sm" color="gray.500">
                {currentPolicy.id} · {currentPolicy.currency}
              </Text>
            </Box>
            <FeePolicySummary policy={currentPolicy} scenario={scenario} />
          </Stack>
        ) : (
          <Center py={10}>
            <Text color="gray.500">{t('ui.fe_no_policy')}</Text>
          </Center>
        )}
      </Box>
      <Box borderWidth="1px" borderRadius="lg" p={5}>
        <Stack spacing={4}>
          <Heading fontSize="lg">{t('ui.fe_policy_schedules')}</Heading>
          <SimpleGrid columns={{ base: 1, md: 3 }} gap={4}>
            <FormControl>
              <FormLabel htmlFor="fee-schedule-search">
                {t('ui.fe_search_policy')}
              </FormLabel>
              <Input
                id="fee-schedule-search"
                value={scheduleSearch}
                onChange={(event) => setScheduleSearch(event.target.value)}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{t('ui.fe_status')}</FormLabel>
              <CustomSelect
                options={[
                  'Current + Future',
                  'All',
                  'Previous',
                  'Current',
                  'Future'
                ].map((value) => ({
                  value,
                  label: getScheduleStatusLabel(value)
                }))}
                value={{
                  value: scheduleStatus,
                  label: getScheduleStatusLabel(scheduleStatus)
                }}
                onChange={(option) => setScheduleStatus(option?.value ?? 'All')}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{t('ui.fe_effective_order')}</FormLabel>
              <CustomSelect
                options={[
                  { value: 'oldest', label: t('ui.fe_oldest_first') },
                  { value: 'newest', label: t('ui.fe_newest_first') }
                ]}
                value={
                  scheduleSort[0]?.id === 'effectiveAt'
                    ? {
                        value: scheduleSort[0].desc ? 'newest' : 'oldest',
                        label: t(
                          scheduleSort[0].desc
                            ? 'ui.fe_newest_first'
                            : 'ui.fe_oldest_first'
                        )
                      }
                    : null
                }
                onChange={(option) =>
                  setScheduleSort([
                    { id: 'effectiveAt', desc: option?.value === 'newest' }
                  ])
                }
              />
            </FormControl>
          </SimpleGrid>
          {scheduleQuery.isLoading ? (
            <Center py={10}>
              <Spinner color="primary" />
            </Center>
          ) : (
            <SettingsTable<IFeePolicySchedule>
              resetPageKey={`${scheduleSearch}-${scheduleStatus}`}
              sortBy={scheduleSort}
              onSortChange={setScheduleSort}
              columns={[
                {
                  Header: t('ui.fe_policy'),
                  id: 'policy',
                  accessor: (item: IFeePolicySchedule) => item.policyName
                },
                {
                  Header: t('ui.fe_effective_at'),
                  id: 'effectiveAt',
                  accessor: (item: IFeePolicySchedule) =>
                    Date.parse(item.startAt),
                  sortType: 'basic'
                },
                {
                  Header: t('ui.fe_status'),
                  id: 'status',
                  accessor: (item: IFeePolicySchedule) =>
                    getScheduleStatusLabel(item.status)
                },
                { Header: t('ui.fe_action'), id: 'action', disableSortBy: true }
              ]}
              fixedPageSize={10}
              rows={filteredSchedules}
              emptyText={t('ui.fe_no_schedules')}
              renderRow={(item) => {
                const scheduleState = item.status;
                return (
                  <Tr key={item.id}>
                    <Td>
                      <Button
                        variant="link"
                        color="blue.600"
                        size="sm"
                        _hover={{ textDecoration: 'none' }}
                        onClick={() => onInspect(item)}>
                        {item.policyName}
                      </Button>
                    </Td>
                    <Td>{formatDate(item.startAt)}</Td>
                    <Td>
                      <Badge
                        colorScheme={
                          scheduleState === 'Current'
                            ? 'green'
                            : scheduleState === 'Future'
                              ? 'purple'
                              : 'gray'
                        }
                        borderRadius="full"
                        px={2}
                        py={1}>
                        {getScheduleStatusLabel(scheduleState)}
                      </Badge>
                    </Td>
                    <Td>
                      {scheduleState === 'Future' &&
                      canRequestFeePolicyScheduleRemoval ? (
                        <Button
                          colorScheme="blue"
                          size="sm"
                          onClick={() => onRemove(item)}>
                          {t('ui.fe_request_removal')}
                        </Button>
                      ) : (
                        '—'
                      )}
                    </Td>
                  </Tr>
                );
              }}
            />
          )}
        </Stack>
      </Box>
      <Box borderWidth="1px" borderRadius="lg" p={5}>
        <Heading fontSize="lg" mb={3}>
          {t('ui.fe_scenario_details')}
        </Heading>
        <Text color="gray.600" mb={4}>
          {isScenarioStatusReady
            ? `${scenario.name} · ${scenario.currency} · ${scenario.id}`
            : ''}
        </Text>
        <Text fontSize="sm" color="gray.600" mb={2}>
          {t('ui.fe_description_label')}
        </Text>
        <Text whiteSpace="pre-wrap">
          {isScenarioStatusReady
            ? scenario.description || t('ui.fe_no_description')
            : ''}
        </Text>
      </Box>
    </Stack>
  );
};

export default FeeScenarioDetails;
