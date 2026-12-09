// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Center,
  Spinner,
  Badge,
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
  Tr
} from '@chakra-ui/react';
import { type SortingRule } from 'react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft } from 'react-icons/fi';
import CustomSelect from '@components/interface/CustomSelect';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import {
  useGetCurrentFeePolicy,
  useGetFeePolicyScheduleList
} from '@hooks/services/fee-engine';
import {
  type IFeeEngineData,
  type IFeePolicy,
  type IFeePolicySchedule,
  type IFeeScenario,
  type IFeeSchedule
} from '@typescript/services/fee-engine';
import FeePolicySummary from './FeePolicySummary';

interface FeeScenarioDetailsProps {
  data: IFeeEngineData;
  scenario: IFeeScenario;
  formatDate: (value: string) => string;
  onBack: () => void;
  onAssign: () => void;
  canRequestApproval: boolean;
  onStatus: () => void;
  onTest: (policy: IFeePolicy) => void;
  onInspect: (schedule: IFeeSchedule) => void;
  onRemove: (schedule: IFeeSchedule) => void;
}

const FeeScenarioDetails = ({
  data,
  scenario,
  formatDate,
  onBack,
  onAssign,
  canRequestApproval,
  onStatus,
  onTest,
  onInspect,
  onRemove
}: FeeScenarioDetailsProps) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Current + Future');
  const [sort, setSort] = useState<SortingRule<IFeePolicySchedule>[]>([
    { id: 'effectiveAt', desc: false }
  ]);
  const scheduleQuery = useGetFeePolicyScheduleList(scenario.id);
  const currentPolicyQuery = useGetCurrentFeePolicy(scenario.id);
  const isCurrentPolicyError =
    currentPolicyQuery.isError ||
    (!!currentPolicyQuery.data &&
      currentPolicyQuery.data.currency !== scenario.currency);
  const currentPolicy = isCurrentPolicyError
    ? undefined
    : currentPolicyQuery.data;
  const label = (state: string) =>
    state === 'All'
      ? t('ui.all')
      : state === 'Current + Future'
        ? t('ui.rp_current_future')
        : t(`ui.rp_state_${state.toLowerCase()}`, { defaultValue: state });
  const schedules = (scheduleQuery.data?.policySchedules ?? []).filter(
    (item) => {
      const state = item.status;
      return (
        item.scenarioId === scenario.id &&
        (status === 'All' ||
          (status === 'Current + Future'
            ? ['Current', 'Future'].includes(state)
            : status === state)) &&
        `${item.policyName} ${item.policyId}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
    }
  );

  return (
    <Stack spacing={6} w="full">
      <Flex justify="space-between" gap={3} flexWrap="wrap">
        <Button colorScheme="blue" leftIcon={<FiArrowLeft />} onClick={onBack}>
          {t('ui.fe_all_scenarios')}
        </Button>
        {canRequestApproval && (
          <Button colorScheme="blue" onClick={onStatus}>
            {t(
              scenario.enabled
                ? 'ui.rp_request_disable'
                : 'ui.rp_request_enable'
            )}
          </Button>
        )}
      </Flex>
      <Flex justify="space-between" gap={4} align="center" flexWrap="wrap">
        <Box>
          <Heading fontSize="xl">
            {scenario.name} · {scenario.currency}
          </Heading>
          <Text fontSize="sm" color="gray.600" mt={2}>
            {scenario.id} ·{' '}
            {t(scenario.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')}
          </Text>
        </Box>
        {canRequestApproval && (
          <Button colorScheme="blue" onClick={onAssign}>
            {t('ui.fe_create_assign')}
          </Button>
        )}
      </Flex>
      <Box borderWidth="1px" borderRadius="lg" p={5}>
        <Flex justify="space-between" align="center" mb={4} gap={3}>
          <Heading fontSize="lg">{t('ui.rp_current_policy')}</Heading>
          <Button
            variant="outline"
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
          <SimpleGrid columns={{ base: 1, md: 4 }} gap={4}>
            <FormControl>
              <FormLabel htmlFor="fee-schedule-search">
                {t('ui.fe_search_policy')}
              </FormLabel>
              <Input
                id="fee-schedule-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{t('ui.rp_status')}</FormLabel>
              <CustomSelect
                options={[
                  'Current + Future',
                  'All',
                  'Previous',
                  'Current',
                  'Future',
                  'Removed'
                ].map((value) => ({ value, label: label(value) }))}
                value={{ value: status, label: label(status) }}
                onChange={(option) => setStatus(option?.value ?? 'All')}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{t('ui.rp_effective_order')}</FormLabel>
              <CustomSelect
                options={[
                  { value: 'oldest', label: t('ui.rp_oldest_first') },
                  { value: 'newest', label: t('ui.rp_newest_first') }
                ]}
                value={
                  sort[0]?.id === 'effectiveAt'
                    ? {
                        value: sort[0].desc ? 'newest' : 'oldest',
                        label: t(
                          sort[0].desc
                            ? 'ui.rp_newest_first'
                            : 'ui.rp_oldest_first'
                        )
                      }
                    : null
                }
                onChange={(option) =>
                  setSort([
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
          ) : scheduleQuery.isError ? (
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              {t('ui.load_failed')}
              <Button
                type="button"
                variant="link"
                size="sm"
                ml={4}
                isLoading={scheduleQuery.isFetching}
                onClick={() => scheduleQuery.refetch({ cancelRefetch: false })}>
                {t('ui.rp_retry')}
              </Button>
            </Alert>
          ) : (
            <SettingsTable<IFeePolicySchedule>
              resetPageKey={`${query}-${status}`}
              sortBy={sort}
              onSortChange={setSort}
              columns={[
                {
                  Header: t('ui.fe_policy'),
                  id: 'policy',
                  accessor: (item: IFeePolicySchedule) => item.policyName
                },
                {
                  Header: t('ui.rp_effective_at'),
                  id: 'effectiveAt',
                  accessor: (item: IFeePolicySchedule) =>
                    Date.parse(item.startAt),
                  sortType: 'basic'
                },
                {
                  Header: t('ui.rp_status'),
                  id: 'status',
                  accessor: (item: IFeePolicySchedule) => label(item.status)
                },
                { Header: t('ui.rp_action'), id: 'action', disableSortBy: true }
              ]}
              fixedPageSize={10}
              rows={schedules}
              emptyText={t('ui.fe_no_schedules')}
              renderRow={(item) => {
                const state = item.status;
                const pending = data.requests.some(
                  (request) =>
                    request.change.action === 'REMOVE_SCHEDULE' &&
                    request.change.data.scheduleId === item.id
                );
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
                          state === 'Current'
                            ? 'green'
                            : state === 'Future'
                              ? 'purple'
                              : 'gray'
                        }
                        borderRadius="full"
                        px={2}
                        py={1}>
                        {label(state)}
                      </Badge>
                    </Td>
                    <Td>
                      {state === 'Future' && canRequestApproval ? (
                        <Button
                          variant="outline"
                          size="sm"
                          isDisabled={pending}
                          onClick={() => onRemove(item)}>
                          {t(
                            pending
                              ? 'ui.fe_removal_pending'
                              : 'ui.fe_request_removal'
                          )}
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
          {scenario.name} · {scenario.currency} · {scenario.id}
        </Text>
        <Text fontSize="sm" color="gray.600" mb={2}>
          {t('ui.fe_description_label')}
        </Text>
        <Text whiteSpace="pre-wrap">
          {scenario.description || t('ui.fe_no_description')}
        </Text>
      </Box>
    </Stack>
  );
};

export default FeeScenarioDetails;
