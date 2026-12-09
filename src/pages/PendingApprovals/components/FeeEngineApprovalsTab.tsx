// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { useToast } from '@chakra-ui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@components/interface/ConfirmationDialog';
import { getErrorMessage } from '@helpers/errors';
import { getFeeEngineApprovalAction } from '@helpers/fee-engine';
import { hasActionPermission } from '@helpers/permissions';
import { useGetFeeApprovalList } from '@hooks/services/fee-engine';
import { processFeeScenarioApproval } from '@services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type IFeeApproval,
  type FeeApprovalDecision
} from '@typescript/services/fee-engine';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import ApprovalRequestsTable from './ApprovalRequestsTable';

interface FeeEngineApprovalsTabProps {
  filterStatus: PendingApprovalStatus;
  selectedTZString: string;
  onCountChange: (count: number) => void;
}

const FeeEngineApprovalsTab = ({
  filterStatus,
  selectedTZString,
  onCountChange
}: FeeEngineApprovalsTabProps) => {
  const { t } = useTranslation();
  const toast = useToast();
  const hasDecisionPermission = hasActionPermission('ModifyApprovalAction');
  const query = useGetFeeApprovalList();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const [decision, setDecision] = useState<{
    row: IFeeApproval;
    action: FeeApprovalDecision;
  } | null>(null);
  const rows = useMemo(
    () =>
      query.isError
        ? []
        : (query.data ?? []).filter(
            (row) =>
              row.requestCategory === 'FEE' && row.action === filterStatus
          ),
    [query.data, query.isError, filterStatus]
  );
  useEffect(() => onCountChange(rows.length), [rows.length, onCountChange]);
  useEffect(() => {
    if (query.isError) {
      toast({
        title: t('ui.failed_to_fetch_pending_approvals'),
        position: 'top',
        description:
          getErrorMessage(query.error as IApiErrorResponse) ||
          t('ui.something_went_wrong'),
        status: 'error',
        duration: 3000,
        isClosable: true
      });
    }
  }, [query.isError, query.error, t, toast]);
  const close = () => {
    if (!submitting.current) setDecision(null);
  };
  const confirm = async () => {
    if (submitting.current || !decision) return;
    const { row, action } = decision;
    const requestedAction = getFeeEngineApprovalAction(row.requestedAction);
    const fallback = `Failed to ${action === PendingApprovalStatus.APPROVED ? 'approve' : 'reject'} request.`;
    submitting.current = true;
    setIsSubmitting(true);
    try {
      if (!requestedAction || !hasDecisionPermission) {
        throw new Error(fallback);
      }
      await processFeeScenarioApproval({
        requestedAction,
        approvalRequestId: row.approvalRequestId,
        action: decision.action
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['getFeeApprovalList'] }),
        queryClient.invalidateQueries({ queryKey: ['getFeeEngineData'] }),
        queryClient.invalidateQueries({ queryKey: ['getCurrentFeePolicy'] }),
        queryClient.invalidateQueries({
          queryKey: ['getFeePolicyScheduleList']
        })
      ]);
      toast({
        title: decision.action,
        position: 'top',
        description: `${row.requestedBy}'s ${t('ui.request').toLowerCase()} ${decision.action.toLowerCase()}.`,
        status: 'success',
        duration: 3000,
        isClosable: true
      });
    } catch (error) {
      toast({
        position: 'top',
        title: t('ui.error'),
        description:
          (error instanceof Error
            ? error.message
            : getErrorMessage(error as IApiErrorResponse)) || fallback,
        status: 'error',
        duration: 3000,
        isClosable: true
      });
    } finally {
      setDecision(null);
      submitting.current = false;
      setIsSubmitting(false);
    }
  };
  return (
    <>
      <ApprovalRequestsTable
        key={filterStatus}
        category="fee"
        rows={rows}
        selectedTZString={selectedTZString}
        isLoading={query.isLoading || query.isFetching}
        showActions={
          hasDecisionPermission &&
          filterStatus === PendingApprovalStatus.PENDING
        }
        onDecision={(row, action) => {
          if (submitting.current) return;
          setDecision({ row, action });
        }}
      />
      <ConfirmDialog
        isOpen={!!decision}
        title={t(
          decision?.action === PendingApprovalStatus.APPROVED
            ? 'ui.approve_request'
            : 'ui.reject_request'
        )}
        message={
          decision
            ? `${t('ui.are_you_sure_you_want_to')} ${decision.action.toLowerCase()} ${t('ui.the_request_from')} ${decision.row.requestedBy}?`
            : ''
        }
        confirmText={t(
          decision?.action === PendingApprovalStatus.APPROVED
            ? 'ui.approve'
            : 'ui.reject'
        )}
        onConfirm={confirm}
        cancelText={t('ui.cancel')}
        onCancel={close}
        isLoading={isSubmitting}
      />
    </>
  );
};

export default FeeEngineApprovalsTab;
