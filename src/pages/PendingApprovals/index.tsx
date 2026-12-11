// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Badge,
  Heading,
  HStack,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  VStack
} from '@chakra-ui/react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';
import { type ITimezoneOption } from 'react-timezone-select';
import { CustomSelect } from '@components/interface';
import { OptionType } from '@components/interface/CustomSelect';
import { hasActionPermission } from '@helpers/permissions';
import { type RootState } from '@store';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import FeeEngineApprovalsTab from './components/FeeEngineApprovalsTab';
import ApprovalRequestsTable from './components/ApprovalRequestsTable';
import NdcThresholdApprovalsTab from './components/NdcThresholdApprovalsTab';
import ParticipantApprovalsTab from './components/ParticipantApprovalsTab';

const STATUS_OPTIONS = [
  { value: PendingApprovalStatus.PENDING, labelKey: 'ui.pending' },
  { value: PendingApprovalStatus.APPROVED, labelKey: 'ui.approved' },
  { value: PendingApprovalStatus.REJECTED, labelKey: 'ui.rejected' }
] as const;

const RATE_POLICY_APPROVALS_ENABLED = false;

const getStatusLabel = (
  status: PendingApprovalStatus,
  t: (key: string) => string
) =>
  STATUS_OPTIONS.find((option) => option.value === status)?.labelKey
    ? t(
        STATUS_OPTIONS.find((option) => option.value === status)
          ?.labelKey as string
      )
    : status;

const PendingApprovals = () => {
  const { t } = useTranslation();
  const selectedTimezone = useSelector<RootState, ITimezoneOption>(
    (state) => state.app.selectedTimezone
  );
  const [activeTab, setActiveTab] = useState(0);
  const [filterStatus, setFilterStatus] = useState<PendingApprovalStatus>(
    PendingApprovalStatus.PENDING
  );
  const [participantCount, setParticipantCount] = useState(0);
  const [ndcThresholdCount, setNdcThresholdCount] = useState(0);
  const [feeApprovalCount, setFeeApprovalCount] = useState(0);
  const handleFeeApprovalCountChange = useCallback((count: number) => {
    setFeeApprovalCount(count);
  }, []);
  const canViewParticipantTab = hasActionPermission('GetPendingApprovalList');
  const canViewNdcThresholdTab =
    hasActionPermission('SubmitNdcThresholdApproval') &&
    hasActionPermission('GetNdcThresholdApprovalList') &&
    hasActionPermission('ModifyNdcThresholdApprovalAction');
  const canViewFeeEngineTab =
    hasActionPermission('GetFeeApprovalList') &&
    hasActionPermission('ProcessFeePolicyCreationApproval') &&
    hasActionPermission('ProcessFeePolicyScheduleRemovalApproval') &&
    hasActionPermission('ProcessFeePolicyAssignmentApproval') &&
    hasActionPermission('ProcessScenarioActivationApproval') &&
    hasActionPermission('ProcessScenarioCreationApproval') &&
    hasActionPermission('ProcessScenarioDeactivationApproval');
  const canViewRatePolicyTab =
    RATE_POLICY_APPROVALS_ENABLED &&
    hasActionPermission('GetPendingApprovalList');

  const handleParticipantCountChange = useCallback((count: number) => {
    setParticipantCount(count);
  }, []);

  const handleNdcThresholdCountChange = useCallback((count: number) => {
    setNdcThresholdCount(count);
  }, []);

  useEffect(() => {
    const availableTabCount =
      Number(canViewParticipantTab) +
      Number(canViewNdcThresholdTab) +
      Number(canViewFeeEngineTab) +
      Number(canViewRatePolicyTab);
    if (availableTabCount > 0 && activeTab >= availableTabCount) {
      setActiveTab(0);
    }
  }, [
    activeTab,
    canViewFeeEngineTab,
    canViewNdcThresholdTab,
    canViewParticipantTab,
    canViewRatePolicyTab
  ]);

  return (
    <VStack align="flex-start" w="full" h="full" p="3" spacing={0} mt={10}>
      <Heading fontSize="2xl" fontWeight="bold" mb={6}>
        {t('ui.pending_approvals')}
      </Heading>

      <CustomSelect
        width="225px"
        options={STATUS_OPTIONS.map((option) => ({
          value: option.value,
          label: t(option.labelKey)
        }))}
        value={{ value: filterStatus, label: getStatusLabel(filterStatus, t) }}
        onChange={(selectedOption: OptionType | null) =>
          setFilterStatus(
            (selectedOption?.value ||
              PendingApprovalStatus.PENDING) as PendingApprovalStatus
          )
        }
      />

      <Tabs
        index={activeTab}
        onChange={setActiveTab}
        w="full"
        variant="unstyled"
        mt={6}>
        <TabList borderBottom="1px solid" borderColor="gray.200" gap={6}>
          {canViewParticipantTab && (
            <Tab
              px={1}
              pb={3}
              color="gray.700"
              borderBottom="3px solid"
              borderColor="transparent"
              fontWeight="semibold"
              _selected={{ color: 'primary', borderColor: 'primary' }}>
              <HStack spacing={3}>
                <Text>{t('ui.participant')}</Text>
                <Badge
                  borderRadius="full"
                  px={3}
                  py={1}
                  bg="purple.50"
                  color="primary"
                  fontSize="sm">
                  {participantCount}
                </Badge>
              </HStack>
            </Tab>
          )}
          {canViewNdcThresholdTab && (
            <Tab
              px={1}
              pb={3}
              color="gray.700"
              borderBottom="3px solid"
              borderColor="transparent"
              fontWeight="semibold"
              _selected={{ color: 'primary', borderColor: 'primary' }}>
              <HStack spacing={3}>
                <Text>NDC Thresholds</Text>
                <Badge
                  borderRadius="full"
                  px={3}
                  py={1}
                  bg="purple.50"
                  color="primary"
                  fontSize="sm">
                  {ndcThresholdCount}
                </Badge>
              </HStack>
            </Tab>
          )}
          {canViewFeeEngineTab && (
            <Tab
              px={1}
              pb={3}
              color="gray.700"
              borderBottom="3px solid"
              borderColor="transparent"
              fontWeight="semibold"
              _selected={{ color: 'primary', borderColor: 'primary' }}>
              <HStack spacing={3}>
                <Text>{t('ui.approval_fee_engine')}</Text>
                <Badge
                  borderRadius="full"
                  px={3}
                  py={1}
                  bg="purple.50"
                  color="primary"
                  fontSize="sm">
                  {feeApprovalCount}
                </Badge>
              </HStack>
            </Tab>
          )}
          {canViewRatePolicyTab && (
            <Tab
              px={1}
              pb={3}
              color="gray.700"
              borderBottom="3px solid"
              borderColor="transparent"
              fontWeight="semibold"
              _selected={{ color: 'primary', borderColor: 'primary' }}>
              <HStack spacing={3}>
                <Text>{t('ui.approval_rate_policies')}</Text>
                <Badge
                  borderRadius="full"
                  px={3}
                  py={1}
                  bg="purple.50"
                  color="primary"
                  fontSize="sm">
                  0
                </Badge>
              </HStack>
            </Tab>
          )}
        </TabList>

        <TabPanels>
          {canViewParticipantTab && (
            <TabPanel px={0} pt={0} pb={0}>
              <ParticipantApprovalsTab
                selectedTZString={selectedTimezone.value}
                filterStatus={filterStatus}
                onCountChange={handleParticipantCountChange}
              />
            </TabPanel>
          )}
          {canViewNdcThresholdTab && (
            <TabPanel px={0} pt={0} pb={0}>
              <NdcThresholdApprovalsTab
                selectedTZString={selectedTimezone.value}
                filterStatus={filterStatus}
                onCountChange={handleNdcThresholdCountChange}
              />
            </TabPanel>
          )}
          {canViewFeeEngineTab && (
            <TabPanel px={0} pt={0} pb={0}>
              <FeeEngineApprovalsTab
                filterStatus={filterStatus}
                selectedTZString={selectedTimezone.value}
                onCountChange={handleFeeApprovalCountChange}
              />
            </TabPanel>
          )}
          {canViewRatePolicyTab && (
            <TabPanel px={0} pt={0} pb={0}>
              <ApprovalRequestsTable
                key={filterStatus}
                category="rates"
                selectedTZString={selectedTimezone.value}
              />
            </TabPanel>
          )}
        </TabPanels>
      </Tabs>
    </VStack>
  );
};

export default PendingApprovals;
