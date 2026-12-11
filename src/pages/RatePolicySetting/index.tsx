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
import { useSearchParams } from 'react-router-dom';
import { ITimezoneOption } from 'react-timezone-select';
import { FiPlus } from 'react-icons/fi';
import { getErrorMessage } from '@helpers/errors';
import { formatEpochToTZ } from '@helpers/dateHelper';
import { hasActionPermission } from '@helpers/permissions';
import CustomSelect from '@components/interface/CustomSelect';
import ConfirmDialog from '@components/interface/ConfirmationDialog';
import { getRateTimeline } from '@helpers/rate-policy';
import {
  useGetRatePolicyData,
  useRequestRatePolicyChange
} from '@hooks/services/rate-policy';
import { type RootState } from '@store';
import { type IApiErrorResponse } from '@typescript/services';
import { useGetUserState } from '@store/hooks';
import {
  type IRatePolicy,
  type IRatePolicyData,
  type IRateSchedule,
  type RatePolicyChange
} from '@typescript/services/rate-policy';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import RatePairDetails from './components/RatePairDetails';
import {
  CreateRatePolicyModal,
  ScheduleRateModal
} from './components/RatePolicyModals';

import SettingsPage from '@components/interface/Settings/SettingsPage';

const RatePolicySetting = () => {
  const { t } = useTranslation();
  const toast = useToast();
  const pendingSubmission = useRef<Promise<void> | null>(null);
  const closeModal = () => {
    if (!pendingSubmission.current) setModal(null);
  };
  const user = useGetUserState();
  const canRequestApproval = hasActionPermission('CreateApprovalRequest');
  const timezone = useSelector<RootState, ITimezoneOption>(
    (state) => state.app.selectedTimezone
  ).value;
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedPair = searchParams.get('pair');
  const [query, setQuery] = useState('');
  const [pairFilter, setPairFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modal, setModal] = useState<'create' | 'status' | null>(null);
  const [schedulePolicy, setSchedulePolicy] = useState<IRatePolicy | null>(
    null
  );
  const [now, setNow] = useState(Date.now);
  const {
    data: fetchedData,
    isError,
    error,
    refetch,
    isFetching
  } = useGetRatePolicyData();
  const ratePolicyRequest = useRequestRatePolicyChange(
    user.data?.name || user.data?.email || t('ui.user')
  );
  useEffect(() => {
    if (!isError) return;
    const description =
      getErrorMessage(error as IApiErrorResponse) ||
      t('ui.something_went_wrong');
    toast({
      title: t('ui.rp_load_failed'),
      position: 'top',
      description,
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [error, isError, t, toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formatDate = (value: string) =>
    formatEpochToTZ(
      Date.parse(value),
      timezone,
      'DD/MM/YYYY hh:mm:ss A [(GMT]Z[)] z'
    );

  const handleRatePolicyChange = (change: RatePolicyChange) => {
    if (pendingSubmission.current) return pendingSubmission.current;
    const submission = (async () => {
      await ratePolicyRequest.mutateAsync(change);
      setSchedulePolicy(null);
      setModal(null);
      toast({
        position: 'top',
        description: t('ui.rp_request_saved'),
        status: 'success',
        duration: 3000,
        isClosable: true
      });
    })();
    pendingSubmission.current = submission;
    const clearSubmission = () => {
      pendingSubmission.current = null;
    };
    void submission.then(clearSubmission, clearSubmission);
    return submission;
  };

  const ratePolicyData = fetchedData ?? {
    pairs: [],
    policies: [],
    schedules: [],
    requests: []
  };

  const selectedRecord = ratePolicyData.pairs.find(
    (item) => item.ratePair === selectedPair
  );
  const policyName = (schedule?: IRateSchedule) =>
    ratePolicyData.policies.find((item) => item.id === schedule?.ratePolicyId)
      ?.name;
  const pairs = [...ratePolicyData.pairs]
    .sort((a, b) => a.ratePair.localeCompare(b.ratePair))
    .filter((pair) => {
      const policies = ratePolicyData.policies.filter(
        (policy) => policy.ratePair === pair.ratePair
      );
      const searchable = [
        pair.ratePair,
        ...policies.flatMap((policy) => [policy.name, policy.id])
      ]
        .join(' ')
        .toLowerCase();
      return (
        (pairFilter === 'All' || pair.ratePair === pairFilter) &&
        (statusFilter === 'All' ||
          pair.enabled === (statusFilter === 'Enabled')) &&
        searchable.includes(query.trim().toLowerCase())
      );
    });

  return (
    <SettingsPage isDetail={!!selectedPair}>
      <VStack align="stretch" minW={0} w="full" spacing={6}>
        <Flex
          justify="space-between"
          align="flex-start"
          gap={4}
          flexWrap="wrap">
          <Box>
            <Heading fontSize="2xl" fontWeight="bold">
              {t('ui.rate_policy_setting')}
            </Heading>
            <Text color="gray.600" mt={2}>
              {t('ui.rp_description')}
            </Text>
          </Box>
          <Flex gap={3} flexWrap="wrap">
            {canRequestApproval && (
              <Button
                colorScheme="blue"
                leftIcon={<FiPlus />}
                isDisabled={ratePolicyRequest.isLoading}
                onClick={() => {
                  if (!pendingSubmission.current) setModal('create');
                }}>
                {t('ui.rp_create_policy')}
              </Button>
            )}
          </Flex>
        </Flex>
        <Alert status="info" borderRadius="md" fontSize="sm">
          <AlertIcon />
          {t('ui.rp_preview_notice')}
        </Alert>

        {selectedPair && selectedRecord ? (
          <RatePairDetails
            key={selectedPair}
            data={ratePolicyData}
            ratePair={selectedPair}
            now={now}
            formatDate={formatDate}
            onBack={() => setSearchParams({})}
            onSchedule={setSchedulePolicy}
            onStatus={() => setModal('status')}
            canRequestApproval={canRequestApproval}
            onRefresh={() => {
              setNow(Date.now());
              void refetch({ cancelRefetch: false });
            }}
            isRefreshing={isFetching}
          />
        ) : selectedPair ? (
          <Stack>
            <Alert status="warning">
              <AlertIcon />
              {t('ui.rp_pair_not_found')}
            </Alert>
            <Button alignSelf="start" onClick={() => setSearchParams({})}>
              {t('ui.rp_rate_pairs')}
            </Button>
          </Stack>
        ) : (
          <>
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} maxW="1000px">
              <FormControl>
                <FormLabel htmlFor="rate-pair-search">
                  {t('ui.rp_search_label')}
                </FormLabel>
                <Input
                  id="rate-pair-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('ui.rp_search_placeholder')}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{t('ui.rp_currency_pair')}</FormLabel>
                <CustomSelect
                  options={[
                    { value: 'All', label: t('ui.all') },
                    ...ratePolicyData.pairs.map((pair) => ({
                      value: pair.ratePair,
                      label: pair.ratePair
                    }))
                  ]}
                  value={{
                    value: pairFilter,
                    label: pairFilter === 'All' ? t('ui.all') : pairFilter
                  }}
                  onChange={(option) => setPairFilter(option?.value ?? 'All')}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{t('ui.rp_status')}</FormLabel>
                <CustomSelect
                  options={[
                    { value: 'All', label: t('ui.all') },
                    { value: 'Enabled', label: t('ui.rp_enabled') },
                    { value: 'Disabled', label: t('ui.rp_disabled') }
                  ]}
                  value={{
                    value: statusFilter,
                    label:
                      statusFilter === 'All'
                        ? t('ui.all')
                        : t(
                            statusFilter === 'Enabled'
                              ? 'ui.rp_enabled'
                              : 'ui.rp_disabled'
                          )
                  }}
                  onChange={(option) => setStatusFilter(option?.value ?? 'All')}
                />
              </FormControl>
            </SimpleGrid>
            <SettingsTable
              resetPageKey={`${query}-${pairFilter}-${statusFilter}`}
              columns={[
                { Header: t('ui.rp_currency_pair'), accessor: 'ratePair' },
                {
                  Header: t('ui.rp_status'),
                  id: 'status',
                  accessor: (item: IRatePolicyData['pairs'][number]) =>
                    t(item.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')
                },
                {
                  Header: t('ui.rp_current_policy'),
                  id: 'currentPolicy',
                  accessor: (item: IRatePolicyData['pairs'][number]) =>
                    policyName(
                      getRateTimeline(
                        ratePolicyData.schedules,
                        item.ratePair,
                        now
                      ).current
                    ) ?? ''
                },
                {
                  Header: t('ui.rp_current_rate'),
                  id: 'currentRate',
                  accessor: (item: IRatePolicyData['pairs'][number]) =>
                    getRateTimeline(
                      ratePolicyData.schedules,
                      item.ratePair,
                      now
                    ).current?.rate ?? null,
                  sortType: 'numeric'
                },
                {
                  Header: t('ui.rp_next_policy'),
                  id: 'nextPolicy',
                  accessor: (item: IRatePolicyData['pairs'][number]) =>
                    policyName(
                      getRateTimeline(
                        ratePolicyData.schedules,
                        item.ratePair,
                        now
                      ).next
                    ) ?? ''
                },
                {
                  Header: t('ui.rp_next_rate'),
                  id: 'nextRate',
                  accessor: (item: IRatePolicyData['pairs'][number]) =>
                    getRateTimeline(
                      ratePolicyData.schedules,
                      item.ratePair,
                      now
                    ).next?.rate ?? null,
                  sortType: 'numeric'
                },
                {
                  Header: t('ui.rp_next_effective_at'),
                  id: 'nextEffectiveAt',
                  accessor: (item: IRatePolicyData['pairs'][number]) => {
                    const next = getRateTimeline(
                      ratePolicyData.schedules,
                      item.ratePair,
                      now
                    ).next;
                    return next ? Date.parse(next.startAt) : null;
                  },
                  sortType: 'basic'
                },
                { Header: t('ui.rp_action'), id: 'action', disableSortBy: true }
              ]}
              rows={pairs}
              emptyText={t('ui.rp_no_pairs')}
              renderRow={(pair) => {
                const timeline = getRateTimeline(
                  ratePolicyData.schedules,
                  pair.ratePair,
                  now
                );
                return (
                  <Tr key={pair.ratePair}>
                    <Td fontWeight="semibold">{pair.ratePair}</Td>
                    <Td>
                      <Badge
                        colorScheme={pair.enabled ? 'green' : 'gray'}
                        borderRadius="full"
                        px={2}
                        py={1}>
                        {t(pair.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')}
                      </Badge>
                    </Td>
                    <Td>
                      {policyName(timeline.current) ??
                        t('ui.rp_no_current_rate')}
                    </Td>
                    <Td>{timeline.current?.rate ?? '—'}</Td>
                    <Td>{policyName(timeline.next) ?? '—'}</Td>
                    <Td>{timeline.next?.rate ?? '—'}</Td>
                    <Td>
                      {timeline.next ? formatDate(timeline.next.startAt) : '—'}
                    </Td>
                    <Td>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setSearchParams({ pair: pair.ratePair })
                        }>
                        {t('ui.rp_manage')}
                      </Button>
                    </Td>
                  </Tr>
                );
              }}
            />
          </>
        )}

        {modal === 'create' && (
          <CreateRatePolicyModal
            data={ratePolicyData}
            onClose={closeModal}
            onSubmit={handleRatePolicyChange}
            isSaving={ratePolicyRequest.isLoading}
          />
        )}
        {schedulePolicy && (
          <ScheduleRateModal
            policy={schedulePolicy}
            timezone={timezone}
            onClose={() => {
              if (!pendingSubmission.current) setSchedulePolicy(null);
            }}
            onSubmit={handleRatePolicyChange}
            isSaving={ratePolicyRequest.isLoading}
          />
        )}
        <ConfirmDialog
          isOpen={modal === 'status'}
          onCancel={closeModal}
          title={t(
            selectedRecord?.enabled
              ? 'ui.rp_request_disable'
              : 'ui.rp_request_enable'
          )}
          message={String(
            t('ui.rp_status_confirmation', { pair: selectedPair ?? '' })
          )}
          confirmText={t('ui.rp_request_approval')}
          isLoading={ratePolicyRequest.isLoading}
          onConfirm={async () => {
            if (
              !selectedRecord ||
              pendingSubmission.current ||
              ratePolicyRequest.isLoading
            )
              return;
            try {
              await handleRatePolicyChange({
                action: 'SET_PAIR_STATUS',
                data: {
                  ratePair: selectedRecord.ratePair,
                  enabled: !selectedRecord.enabled
                }
              });
            } catch (error) {
              toast({
                description: t(
                  error instanceof Error
                    ? error.message
                    : 'ui.rp_request_failed',
                  {
                    defaultValue: t('ui.rp_request_failed')
                  }
                ),
                status: 'error',
                isClosable: true,
                duration: 3000
              });
            }
          }}
        />
      </VStack>
    </SettingsPage>
  );
};

export default memo(RatePolicySetting);
