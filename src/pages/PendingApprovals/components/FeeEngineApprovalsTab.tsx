// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { useToast } from '@chakra-ui/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@components/interface/ConfirmationDialog';
import { getErrorMessage } from '@helpers/errors';
import { getFeeEngineApprovalAction } from '@helpers/fee-engine';
import { hasActionPermission } from '@helpers/permissions';
import { useGetFeeApprovalList } from '@hooks/services/fee-engine';
import { actionIds, type ActionId } from '@configs/action-ids';
import { processFeeScenarioApproval } from '@services/fee-engine';
import { type IApiErrorResponse } from '@typescript/services';
import {
  type FeeApprovalDecision,
  type FeeEngineApprovalAction
} from '@typescript/services/fee-engine';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import ApprovalRequestsTable, {
  type ApprovalRequestRow
} from './ApprovalRequestsTable';

const PROCESS_PERMISSION_BY_ACTION: Record<FeeEngineApprovalAction, ActionId> = {
  CREATE_SCENARIO: actionIds.ProcessScenarioCreationApproval,
  ENABLE_SCENARIO: actionIds.ProcessScenarioActivationApproval,
  DISABLE_SCENARIO: actionIds.ProcessScenarioDeactivationApproval,
  CREATE_FEE_POLICY: actionIds.ProcessFeePolicyCreationApproval,
  ASSIGN_FEE_POLICY: actionIds.ProcessFeePolicyAssignmentApproval,
  REMOVE_FEE_POLICY_SCHEDULE:
    actionIds.ProcessFeePolicyScheduleRemovalApproval
};

const PROCESS_PERMISSIONS = Object.values(PROCESS_PERMISSION_BY_ACTION);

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
  const hasAllDecisionPermissions = PROCESS_PERMISSIONS.every(
    (permission) => hasActionPermission(permission)
  );
  const query = useGetFeeApprovalList();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  const [decision, setDecision] = useState<{
    row: ApprovalRequestRow;
    action: FeeApprovalDecision;
  } | null>(null);

  const feeApprovals = useMemo(() => query.data ?? [], [query.data]);

  const rows = useMemo(
    () => feeApprovals.filter((row) => row.action === filterStatus),
    [feeApprovals, filterStatus]
  );

  useEffect(() => onCountChange(rows.length), [rows.length, onCountChange]);

  useEffect(() => {
    if (query.isError) {
      const description =
        getErrorMessage(query.error as IApiErrorResponse) ||
        t('ui.something_went_wrong');
      toast({
        title: t('ui.failed_to_fetch_fee_approvals'),
        position: 'top',
        description,
        status: 'error',
        duration: 3000,
        isClosable: true
      });
    }
  }, [query.isError, query.error, t, toast]);

  const closeDecisionDialog = () => {
    if (!submitting.current) setDecision(null);
  };

  const handleApprovalAction = async (
    row: ApprovalRequestRow,
    action: FeeApprovalDecision
  ) => {
    const requestedAction = getFeeEngineApprovalAction(row.requestedAction);
    const fallback = `Failed to ${action === PendingApprovalStatus.APPROVED ? 'approve' : 'reject'} request.`;
    try {
      if (
        !requestedAction ||
        !hasAllDecisionPermissions
      ) {
        throw new Error(fallback);
      }
      await processFeeScenarioApproval({
        requestedAction,
        approvalRequestId: row.approvalRequestId,
        action
      });
      toast({
        title: action,
        position: 'top',
        description: `${row.requestedBy}'s ${t('ui.request').toLowerCase()} ${action.toLowerCase()}.`,
        status: 'success',
        duration: 3000,
        isClosable: true
      });
      void query.refetch();
    } catch (error) {
      toast({
        position: 'top',
        title: t('ui.error'),
        description: getErrorMessage(error as IApiErrorResponse) || fallback,
        status: 'error',
        duration: 3000,
        isClosable: true
      });
    }
  };

  const handleDecisionConfirm = async () => {
    if (submitting.current || !decision) return;
    const { row, action } = decision;
    submitting.current = true;
    setIsSubmitting(true);
    try {
      await handleApprovalAction(row, action);
      setDecision(null);
    } finally {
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
          filterStatus === PendingApprovalStatus.PENDING &&
          hasAllDecisionPermissions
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
        onConfirm={handleDecisionConfirm}
        cancelText={t('ui.cancel')}
        onCancel={closeDecisionDialog}
        isLoading={isSubmitting}
      />
    </>
  );
};

export default FeeEngineApprovalsTab;
