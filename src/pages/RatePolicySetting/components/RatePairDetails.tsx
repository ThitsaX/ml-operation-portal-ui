// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormLabel,
  Heading,
  HStack,
  IconButton,
  SimpleGrid,
  Stack,
  Td,
  Text,
  Tr
} from '@chakra-ui/react';
import { type SortingRule } from 'react-table';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowLeft, FiRefreshCw } from 'react-icons/fi';
import CustomSelect from '@components/interface/CustomSelect';
import { useGetRoundingTypeList } from '@hooks/services/rate-policy';
import { getRateScheduleState, getRateTimeline } from '@helpers/rate-policy';
import {
  type IRatePolicy,
  type IRatePolicyData,
  type IRateSchedule
} from '@typescript/services/rate-policy';
import SettingsTable from '@components/interface/Settings/SettingsTable';

interface Props {
  data: IRatePolicyData;
  ratePair: string;
  now: number;
  formatDate: (value: string) => string;
  onBack: () => void;
  onSchedule: (policy: IRatePolicy) => void;
  onStatus: () => void;
  canRequestApproval: boolean;
  onRefresh: () => void;
  isRefreshing: boolean;
}

const RatePairDetails = ({
  data,
  ratePair,
  now,
  formatDate,
  onBack,
  onSchedule,
  onStatus,
  canRequestApproval,
  onRefresh,
  isRefreshing
}: Props) => {
  const { t } = useTranslation();
  const roundingTypes = useGetRoundingTypeList();
  const [historyStatus, setHistoryStatus] = useState('Current + Future');
  const [historyRounding, setHistoryRounding] = useState('All');
  const [historySort, setHistorySort] = useState<SortingRule<IRateSchedule>[]>([
    { id: 'effectiveAt', desc: false }
  ]);
  const [refreshedAt, setRefreshedAt] = useState(() =>
    new Date().toISOString()
  );
  const pair = data.pairs.find((item) => item.ratePair === ratePair);
  const timeline = getRateTimeline(data.schedules, ratePair, now);
  const policies = data.policies.filter((item) => item.ratePair === ratePair);
  const policyFor = (item?: IRateSchedule) =>
    data.policies.find((policy) => policy.id === item?.ratePolicyId);
  const pendingStatus = data.requests.some(
    (item) =>
      item.ratePair === ratePair && item.change.action === 'SET_PAIR_STATUS'
  );
  const stateLabel = (state: string) =>
    t(`ui.rp_state_${state.toLowerCase()}`, { defaultValue: state });
  const schedules = data.schedules.filter((item) => {
    if (item.ratePair !== ratePair) return false;
    const state = getRateScheduleState(item, data.schedules, now);
    return (
      (historyStatus === 'All' ||
        (historyStatus === 'Current + Future'
          ? ['Current', 'Future'].includes(state)
          : state === historyStatus)) &&
      (historyRounding === 'All' ||
        policyFor(item)?.rounding === historyRounding)
    );
  });
  const futureFor = (policyId: string) =>
    data.schedules
      .filter(
        (item) =>
          item.ratePolicyId === policyId &&
          getRateScheduleState(item, data.schedules, now) === 'Future'
      )
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const rateText = (item?: IRateSchedule) =>
    item ? (
      <>
        <Text>{item.rate}</Text>
        <Text fontSize="xs" color="gray.500" mt={1}>
          {formatDate(item.startAt)}
        </Text>
      </>
    ) : (
      '—'
    );

  return (
    <Stack spacing={6} w="full">
      <Flex justify="space-between" gap={3} flexWrap="wrap">
        <Button leftIcon={<FiArrowLeft />} variant="ghost" onClick={onBack}>
          {t('ui.rp_rate_pairs')}
        </Button>
        {canRequestApproval && (
          <Button
            variant="outline"
            isDisabled={pendingStatus}
            onClick={onStatus}>
            {t(
              pendingStatus
                ? 'ui.rp_pending_status_label'
                : pair?.enabled
                  ? 'ui.rp_request_disable'
                  : 'ui.rp_request_enable'
            )}
          </Button>
        )}
      </Flex>
      <HStack spacing={3}>
        <Heading fontSize="2xl">{ratePair}</Heading>
        <Badge
          colorScheme={pair?.enabled ? 'green' : 'gray'}
          borderRadius="full"
          px={3}
          py={1}>
          {t(pair?.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')}
        </Badge>
      </HStack>
      {!pair?.enabled && (
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          {t('ui.rp_disabled_hint')}
        </Alert>
      )}
      <Box borderWidth="1px" borderRadius="lg" p={5}>
        <Heading fontSize="md" mb={4}>
          {t('ui.rp_current_policy')}
        </Heading>
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
          <Stack spacing={2}>
            <Text fontWeight="semibold">
              {policyFor(timeline.current)?.name ?? t('ui.rp_no_current_rate')}
            </Text>
            {timeline.current && (
              <>
                <Text fontSize="sm">
                  {t('ui.rp_rate')}: {timeline.current.rate} ·{' '}
                  {t('ui.rp_rounding')}: {policyFor(timeline.current)?.rounding}
                </Text>
                <Text fontSize="sm" color="gray.600">
                  {t('ui.rp_effective_at')}:{' '}
                  {formatDate(timeline.current.startAt)}
                </Text>
              </>
            )}
          </Stack>
          <Stack spacing={2}>
            <Text fontSize="sm" color="gray.600">
              {t('ui.rp_next_policy')}
            </Text>
            <Text fontWeight="semibold">
              {policyFor(timeline.next)?.name ?? '—'}
            </Text>
            {timeline.next && (
              <>
                <Text fontSize="sm">
                  {t('ui.rp_rate')}: {timeline.next.rate}
                </Text>
                <Text fontSize="sm" color="gray.600">
                  {t('ui.rp_effective_at')}: {formatDate(timeline.next.startAt)}
                </Text>
              </>
            )}
          </Stack>
        </SimpleGrid>
      </Box>
      <Stack spacing={3}>
        <Flex justify="space-between" align="center" gap={3} flexWrap="wrap">
          <Heading fontSize="lg">{t('ui.rp_rounding_policies')}</Heading>
          <HStack>
            <IconButton
              aria-label={t('ui.rp_refresh')}
              icon={<FiRefreshCw />}
              variant="ghost"
              size="sm"
              isLoading={isRefreshing}
              onClick={() => {
                onRefresh();
                setRefreshedAt(new Date().toISOString());
              }}
            />
            <Text fontSize="xs" color="gray.500" role="status">
              {t('ui.rp_last_updated', {
                date: formatDate(refreshedAt),
                interpolation: { escapeValue: false }
              })}
            </Text>
          </HStack>
        </Flex>
        <SettingsTable
          columns={[
            { Header: t('ui.rp_policy_id'), accessor: 'id' },
            { Header: t('ui.rp_rounding'), accessor: 'rounding' },
            {
              Header: t('ui.rp_schedule_position'),
              id: 'position',
              disableSortBy: true
            },
            {
              Header: t('ui.rp_current_rate'),
              id: 'currentRate',
              accessor: (item: IRatePolicy) =>
                timeline.current?.ratePolicyId === item.id
                  ? timeline.current.rate
                  : null,
              sortType: 'numeric'
            },
            {
              Header: t('ui.rp_next_scheduled_rate'),
              id: 'nextRate',
              accessor: (item: IRatePolicy) =>
                futureFor(item.id)[0]?.rate ?? null,
              sortType: 'numeric'
            },
            { Header: t('ui.rp_action'), id: 'action', disableSortBy: true }
          ]}
          rows={policies}
          emptyText={t('ui.rp_no_policies')}
          renderRow={(policy) => {
            const current =
              timeline.current?.ratePolicyId === policy.id
                ? timeline.current
                : undefined;
            const policySchedules = data.schedules.filter(
              (item) => item.ratePolicyId === policy.id
            );
            const future = futureFor(policy.id);
            const previous = policySchedules.some(
              (item) =>
                getRateScheduleState(item, data.schedules, now) === 'Previous'
            );
            const positions = [
              ...(current ? [stateLabel('Current')] : []),
              ...(future.length ? [stateLabel('Future')] : [])
            ];
            return (
              <Tr key={policy.id}>
                <Td>
                  <Text fontWeight="semibold">{policy.name}</Text>
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    {policy.id}
                  </Text>
                </Td>
                <Td>{policy.rounding}</Td>
                <Td>
                  {positions.length
                    ? positions.join(' + ')
                    : previous
                      ? stateLabel('Previous')
                      : t('ui.rp_not_scheduled')}
                </Td>
                <Td>{rateText(current)}</Td>
                <Td>{rateText(future[0])}</Td>
                <Td>
                  {canRequestApproval ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onSchedule(policy)}>
                      {t('ui.rp_schedule_rate')}
                    </Button>
                  ) : (
                    '—'
                  )}
                </Td>
              </Tr>
            );
          }}
        />
      </Stack>
      <Stack spacing={4}>
        <Heading fontSize="lg">{t('ui.rp_schedule_history')}</Heading>
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} maxW="900px">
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
              ].map((value) => ({
                value,
                label:
                  value === 'All'
                    ? t('ui.all')
                    : value === 'Current + Future'
                      ? t('ui.rp_current_future')
                      : stateLabel(value)
              }))}
              value={{
                value: historyStatus,
                label:
                  historyStatus === 'All'
                    ? t('ui.all')
                    : historyStatus === 'Current + Future'
                      ? t('ui.rp_current_future')
                      : stateLabel(historyStatus)
              }}
              onChange={(option) => setHistoryStatus(option?.value ?? 'All')}
            />
          </FormControl>
          <FormControl>
            <FormLabel>{t('ui.rp_rounding')}</FormLabel>
            <CustomSelect
              options={[
                { value: 'All', label: t('ui.all') },
                ...(roundingTypes.data ?? []).map((value) => ({
                  value,
                  label: value
                }))
              ]}
              isLoading={roundingTypes.isFetching}
              isDisabled={roundingTypes.isError}
              value={{
                value: historyRounding,
                label: historyRounding === 'All' ? t('ui.all') : historyRounding
              }}
              onChange={(option) => setHistoryRounding(option?.value ?? 'All')}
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
                historySort[0]?.id === 'effectiveAt'
                  ? {
                      value: historySort[0].desc ? 'newest' : 'oldest',
                      label: t(
                        historySort[0].desc
                          ? 'ui.rp_newest_first'
                          : 'ui.rp_oldest_first'
                      )
                    }
                  : null
              }
              onChange={(option) =>
                setHistorySort([
                  { id: 'effectiveAt', desc: option?.value === 'newest' }
                ])
              }
            />
          </FormControl>
        </SimpleGrid>
        <SettingsTable
          resetPageKey={`${historyStatus}-${historyRounding}`}
          sortBy={historySort}
          onSortChange={setHistorySort}
          columns={[
            {
              Header: t('ui.rp_policy'),
              id: 'policy',
              accessor: (item: IRateSchedule) => policyFor(item)?.name ?? ''
            },
            {
              Header: t('ui.rp_rounding'),
              id: 'rounding',
              accessor: (item: IRateSchedule) => policyFor(item)?.rounding ?? ''
            },
            { Header: t('ui.rp_rate'), accessor: 'rate', sortType: 'numeric' },
            {
              Header: t('ui.rp_effective_at'),
              id: 'effectiveAt',
              accessor: (item: IRateSchedule) => Date.parse(item.startAt),
              sortType: 'basic'
            },
            {
              Header: t('ui.rp_status'),
              id: 'status',
              accessor: (item: IRateSchedule) =>
                stateLabel(getRateScheduleState(item, data.schedules, now))
            }
          ]}
          rows={schedules}
          emptyText={t('ui.rp_no_schedules')}
          renderRow={(item) => {
            const state = getRateScheduleState(item, data.schedules, now);
            return (
              <Tr key={item.id}>
                <Td>{policyFor(item)?.name ?? '—'}</Td>
                <Td>{policyFor(item)?.rounding}</Td>
                <Td>{item.rate}</Td>
                <Td>{formatDate(item.startAt)}</Td>
                <Td>
                  <Badge
                    colorScheme={
                      state === 'Current'
                        ? 'green'
                        : state === 'Future'
                          ? 'purple'
                          : 'gray'
                    }>
                    {stateLabel(state)}
                  </Badge>
                </Td>
              </Tr>
            );
          }}
        />
      </Stack>
    </Stack>
  );
};

export default RatePairDetails;
