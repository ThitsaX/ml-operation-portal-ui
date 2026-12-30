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
import { type RootState } from '@store';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IRatePolicy,
  type IRatePolicyData,
  type IRateSchedule,
  type RatePolicyChange
} from '@typescript/services/rate-policy';
import SettingsPage from '@components/interface/Settings/SettingsPage';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import RatePairDetails from './components/RatePairDetails';
import {
  CreateRatePolicyModal,
  ScheduleRateModal
} from './components/RatePolicyModals';

interface RatePolicySettingProps {
  data?: IRatePolicyData;
  dataUpdatedAt?: number;
  isLoading?: boolean;
  isSample?: boolean;
  error?: IApiErrorResponse | null;
  onRefresh?: () => Promise<void>;
  onRequestApproval?: (change: RatePolicyChange) => Promise<void>;
}

const EMPTY_RATE_POLICY_DATA: IRatePolicyData = {
  pairs: [],
  policies: [],
  schedules: [],
  requests: []
};

const RatePolicySetting = ({
  data: fetchedData,
  dataUpdatedAt,
  isLoading = false,
  isSample = false,
  error,
  onRefresh,
  onRequestApproval
}: RatePolicySettingProps) => {
  const { t } = useTranslation();
  const toast = useToast();
  const pendingSubmission = useRef<Promise<void> | null>(null);
  const closeModal = () => {
    if (!pendingSubmission.current) setModal(null);
  };
  const hasRequestPermission = hasActionPermission('CreateApprovalRequest');
  const canRequestApproval = hasRequestPermission && !!onRequestApproval;
  const selectedTimezone = useSelector<RootState, ITimezoneOption>(
    (state) => state.app.selectedTimezone
  );
  const timezone = selectedTimezone.value;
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
  const [isSaving, setIsSaving] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const showLoadError = !!error && !fetchedData;
  useEffect(() => {
    if (!error) return;
    const description = getErrorMessage(error) || t('ui.something_went_wrong');
    toast({
      title: t('ui.rp_load_failed'),
      position: 'top',
      description,
      status: 'error',
      duration: 3000,
      isClosable: true
    });
  }, [error, t, toast]);

  useEffect(() => {
    if (!fetchedData) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [fetchedData]);

  const formatDate = (value: string) =>
    formatEpochToTZ(Date.parse(value), timezone);

  const handleRatePolicyChange = (change: RatePolicyChange) => {
    if (pendingSubmission.current) return pendingSubmission.current;
    if (!canRequestApproval || !onRequestApproval) {
      return Promise.reject(new Error('ui.rp_data_unavailable'));
    }
    setIsSaving(true);
    const submission = (async () => {
      await onRequestApproval(change);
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
      setIsSaving(false);
    };
    void submission.then(clearSubmission, clearSubmission);
    return submission;
  };

  const refreshRatePolicies = async () => {
    if (!onRefresh || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
      setNow(Date.now());
      toast({
        title: t('ui.data_refreshed'),
        position: 'top',
        status: 'success',
        duration: 3000,
        isClosable: true
      });
    } catch {
      toast({
        title: t('ui.rp_load_failed'),
        status: 'error',
        position: 'top'
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const ratePolicyData = fetchedData ?? EMPTY_RATE_POLICY_DATA;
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
  const loadErrorContent = (
    <VStack spacing={3}>
      <Text role="alert">{t('ui.rp_load_failed')}</Text>
      {onRefresh && (
        <Button
          colorScheme="blue"
          size="sm"
          isLoading={isRefreshing}
          onClick={refreshRatePolicies}>
          {t('ui.rp_retry')}
        </Button>
      )}
    </VStack>
  );

  return (
    <SettingsPage isDetail={!!selectedPair} pendingLayout={!selectedPair}>
      <VStack
        align="stretch"
        minW={0}
        w="full"
        p={selectedPair ? 0 : 3}
        mt={selectedPair ? 0 : 10}
        spacing={6}>
        {!selectedPair && (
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
            {hasRequestPermission && (
              <Button
                colorScheme="blue"
                leftIcon={<FiPlus />}
                isDisabled={!canRequestApproval || isSaving || !fetchedData}
                onClick={() => {
                  if (canRequestApproval && !pendingSubmission.current) {
                    setModal('create');
                  }
                }}>
                {t('ui.rp_create_policy')}
              </Button>
            )}
          </Flex>
        )}
        {isSample && (
          <Alert status="info" borderRadius="md" fontSize="sm">
            <AlertIcon />
            {t('ui.rp_sample_notice')}
          </Alert>
        )}
        {selectedPair && selectedRecord ? (
          <RatePairDetails
            key={selectedPair}
            data={ratePolicyData}
            ratePair={selectedPair}
            now={now}
            lastUpdated={
              dataUpdatedAt
                ? `${formatEpochToTZ(
                    dataUpdatedAt,
                    timezone,
                    'DD/MM/YYYY hh:mm:ss A'
                  )} ${selectedTimezone.label}`
                : undefined
            }
            formatDate={formatDate}
            onBack={() => setSearchParams({})}
            onSchedule={
              canRequestApproval || (isSample && hasRequestPermission)
                ? setSchedulePolicy
                : undefined
            }
            onStatus={() => setModal('status')}
            canRequestApproval={canRequestApproval}
            onRefresh={onRefresh ? refreshRatePolicies : undefined}
            isRefreshing={isRefreshing}
          />
        ) : selectedPair ? (
          <Stack spacing={6}>
            <Button
              colorScheme="blue"
              alignSelf="start"
              onClick={() => setSearchParams({})}>
              {t('ui.rp_rate_pairs')}
            </Button>
            <Heading fontSize="xl">{selectedPair}</Heading>
            <Box
              borderWidth="1px"
              borderRadius="lg"
              p={5}
              aria-busy={isLoading}>
              {isLoading ? (
                <Center py={10}>
                  <VStack spacing={3} role="status">
                    <Spinner color="blue.500" />
                    <Text fontSize="sm" color="gray.600">
                      {t('ui.rp_loading_pairs')}
                    </Text>
                  </VStack>
                </Center>
              ) : showLoadError ? (
                loadErrorContent
              ) : (
                <Text color="gray.600">
                  {t(
                    fetchedData
                      ? 'ui.rp_pair_not_found'
                      : 'ui.rp_data_unavailable'
                  )}
                </Text>
              )}
            </Box>
          </Stack>
        ) : (
          <>
            <SimpleGrid columns={{ base: 1, md: 4 }} spacing={2} w="full">
              <FormControl>
                <FormLabel htmlFor="rate-pair-search">
                  {t('ui.rp_search_label')}
                </FormLabel>
                <Input
                  id="rate-pair-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('ui.rp_search_placeholder')}
                  isDisabled={!fetchedData}
                />
              </FormControl>
              <FormControl id="rate-pair-filter">
                <FormLabel>{t('ui.rp_currency_pair')}</FormLabel>
                <CustomSelect
                  inputId="rate-pair-filter"
                  isLoading={isLoading}
                  isDisabled={!fetchedData}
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
              <FormControl id="rate-status-filter">
                <FormLabel>{t('ui.rp_status')}</FormLabel>
                <CustomSelect
                  inputId="rate-status-filter"
                  isDisabled={!fetchedData}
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
              defaultPageSize={10}
              isLoading={isLoading}
              loadingText={t('ui.rp_loading_pairs')}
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
              emptyText={
                showLoadError
                  ? loadErrorContent
                  : t(fetchedData ? 'ui.rp_no_pairs' : 'ui.rp_data_unavailable')
              }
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
                      <Text fontWeight="medium">
                        {t(pair.enabled ? 'ui.rp_enabled' : 'ui.rp_disabled')}
                      </Text>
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
                        colorScheme="blue"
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
            isSaving={isSaving}
          />
        )}
        {schedulePolicy && (
          <ScheduleRateModal
            policy={schedulePolicy}
            timezone={timezone}
            onClose={() => {
              if (!pendingSubmission.current) setSchedulePolicy(null);
            }}
            onSubmit={canRequestApproval ? handleRatePolicyChange : undefined}
            isSaving={isSaving}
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
          isLoading={isSaving}
          onConfirm={async () => {
            if (!selectedRecord || pendingSubmission.current || isSaving)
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
