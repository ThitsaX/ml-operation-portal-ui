// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Alert,
  AlertIcon,
  Button,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Stack,
  Text
} from '@chakra-ui/react';
import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '@helpers/errors';
import { useTemplatizeFeePolicy } from '@hooks/services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IFeePolicy,
  type IFeeScenario,
  type IFeeSchedule
} from '@typescript/services/fee-engine';
import FeePolicySummary from './FeePolicySummary';

interface FeePolicyDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  policy?: IFeePolicy;
  scenario?: IFeeScenario;
  schedule?: IFeeSchedule;
  scheduleState?: string;
  formatDate: (value: string) => string;
}

const FeePolicyDetailsModal = ({
  isOpen,
  onClose,
  policy,
  scenario,
  schedule,
  scheduleState,
  formatDate
}: FeePolicyDetailsModalProps) => {
  const { t } = useTranslation();
  const scheduledPolicyQuery = useTemplatizeFeePolicy(
    schedule?.policyId ?? '',
    {
      enabled: !!schedule?.policyId
    }
  );
  const displayedPolicy = schedule
    ? (scheduledPolicyQuery.data ?? policy)
    : policy;
  const title = t(schedule ? 'ui.fe_schedule_details' : 'ui.fe_test_current');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size={schedule ? '6xl' : 'xl'}
      variant="settings"
      isCentered
      scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>{title}</ModalHeader>
        <ModalCloseButton aria-label={`${t('ui.close')} ${title}`} />
        <ModalBody>
          {scenario && (policy || schedule) && (
            <Stack spacing={4}>
              {schedule && (
                <Text color="gray.600" fontSize="sm">
                  {formatDate(schedule.startAt)} ·{' '}
                  {t(`ui.rp_state_${scheduleState?.toLowerCase()}`, {
                    defaultValue: ''
                  })}
                </Text>
              )}
              <Text fontWeight={schedule ? 'semibold' : 'normal'}>
                {schedule
                  ? (displayedPolicy?.name ?? schedule.policyName)
                  : scenario.name + ' · ' + scenario.currency}
              </Text>
              {!displayedPolicy && schedule && (
                <Text fontSize="sm" color="gray.500">
                  {schedule.policyId} · {scenario.currency}
                </Text>
              )}
              {schedule && scheduledPolicyQuery.isLoading && (
                <Spinner size="sm" color="primary" />
              )}
              {schedule && scheduledPolicyQuery.isError && (
                <Alert status="error" borderRadius="md">
                  <AlertIcon />
                  {scheduledPolicyQuery.error instanceof Error
                    ? t(scheduledPolicyQuery.error.message, {
                        defaultValue: t('ui.fe_load_failed')
                      })
                    : getErrorMessage(
                        scheduledPolicyQuery.error as IApiErrorResponse
                      ) || t('ui.fe_load_failed')}
                  <Button
                    type="button"
                    variant="link"
                    ml={4}
                    isLoading={scheduledPolicyQuery.isFetching}
                    onClick={() =>
                      scheduledPolicyQuery.refetch({ cancelRefetch: false })
                    }>
                    {t('ui.rp_retry')}
                  </Button>
                </Alert>
              )}
              {displayedPolicy && (
                <FeePolicySummary
                  key={displayedPolicy.id}
                  policy={displayedPolicy}
                  scenario={scenario}
                  test
                  testOnly={!schedule}
                  useApiCalculation={!schedule}
                  usePolicyApiCalculation={!!schedule}
                />
              )}
            </Stack>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose}>
            {t('ui.close')}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default FeePolicyDetailsModal;
