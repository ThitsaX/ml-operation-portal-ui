// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.

export const publicRoutes = {
  login: '/public/loginUserAccount',

  getAnnouncements: '/public/getAnnouncements',
  getGreetingMessages: '/public/getGeetingMessages'
};

export const privateRoutes = {
  getParticipantPositionList: '/secured/getParticipantPositionList',
  getUserProfile: '/secured/getUserProfile',
  changePassword: '/secured/changePassword',

  getOtherParticipantList: '/secured/getOtherParticipantList',

  getSettlementWindowStateList: '/secured/getSettlementWindowStateList',
  getSettlementModelList: '/secured/getSettlementModelList',
  modifySettlementModel: '/secured/modifySettlementModel',
  getSettlementStateList: '/secured/getSettlementStateList',
  getSettlementList: '/secured/getSettlementList',
  getSettlementWindowsList: '/secured/getSettlementWindowsList',
  closeSettlementWindow: '/secured/closeSettlementWindow',
  createSettlement: '/secured/createSettlement',
  finalizeSettlement: '/secured/finalizeSettlement',

  getSettlementSchedulerList: '/secured/getSettlementSchedulerList',
  createSettlementScheduler: '/secured/createSettlementScheduler',
  modifySettlementScheduler: '/secured/modifySettlementScheduler',
  removeSettlementScheduler: '/secured/removeSettlementScheduler',

  getNetTransferAmountByWindowId: '/secured/getNetTransferAmountByWindowId',
  getNetTransferAmountBySettlementId:
    '/secured/getNetTransferAmountBySettlementId',

  getSettlementId: '/secured/getSettlementId',
  getSettlementIdWithParentParticipant:'/secured/getSettlementIdWithParentParticipant',
  generateDetailReport: '/secured/generateDetailReport',
  generateAuditReport: '/secured/generateAuditReport',
  generateSettlementAuditReport: '/secured/generateSettlementAuditReport',
  generateSettlementReport: '/secured/generateSettlementReport',
  generateSettlementStatementReport: '/secured/generateSettlementStatementReport',
  generateTransactionDetailReport: '/secured/generateTransactionDetailReport',
  generateManagementSummaryReport: '/secured/generateManagementSummaryReport',
  getUserListByParticipant: '/secured/getUserListByParticipant',
  getRoleListByParticipant: '/secured/getRoleListByParticipant',
  getParticipantListByParticipant: '/secured/getParticipantListByParticipant',
  getParticipantListIncludingHub: '/secured/getParticipantListIncludingHub',
  getParticipantListByDirectIndirect: '/secured/getParticipantListByDirectIndirect',
  updateParticipantStatus: '/secured/updateParticipantStatus',

  createUser: '/secured/createUser',
  modifyUser: '/secured/modifyUser',
  modifyUserStatus: '/secured/modifyUserStatus',
  generateSettlementBankReport: '/secured/generateSettlementBankReport',
  generateTransactionAmountReport: '/secured/generateTransactionAmountReport',
  generateSettlementBankReportUseCase: '/secured/generateSettlementBankReportUseCase',
  generateSettlementBankOverviewReport: '/secured/generateSettlementBankOverviewReport',
  generateFeeAmountReport: '/secured/generateFeeAmountReport',
  generateFeeSummaryReport: '/secured/generateFeeSummaryReport',
  generateFeeSettlementSummaryReport: '/secured/generateFeeSettlementSummaryReport',
  generatePacsTransactionAmountReport: '/secured/generatePacsTransactionAmountReport',
  generatePacsFeeAmountReport: '/secured/generatePacsFeeAmountReport',

  resetPassword: '/secured/resetPassword',
  getAllIdType: '/secured/getAllIdType',
  getAllTransferState: '/secured/getAllTransferState',
  getAllTransfer: '/secured/getAllTransfer',
  getTransferDetail: '/secured/getTransferDetail',

  getParticipantProfile: '/secured/getParticipantProfile',
  getContactList: '/secured/getContactList',
  getLiquidityProfileList: '/secured/getLiquidityProfileList',
  createContact: '/secured/createContact',
  createLiquidityProfile: '/secured/createLiquidityProfile',
  getParticipantCurrency: '/secured/getParticipantCurrency',
  getHubCurrency: '/secured/getHubCurrency',

  removeLiquidityProfile: '/secured/removeLiquidityProfile',
  removeContact: '/secured/removeContact',
  modifyParticipant: '/secured/modifyParticipant',
  modifyContact: '/secured/modifyContact',
  modifyLiquidityProfile: '/secured/modifyLiquidityProfile',

  getPendingApprovals: '/secured/getPendingApprovalList',
  createApprovalRequest: '/secured/createApprovalRequest',
  modifyApprovalAction: '/secured/modifyApprovalAction',

  getActionList: '/secured/getActionListByUser',
  getMadeByList: '/secured/getParticipantUserListByParticipant',
  getAuditListByParticipant: '/secured/getAuditListByParticipant',
  getParticipantList: '/secured/getParticipantList',
  getAuditDetailById: '/secured/getAuditDetailById',
  getParticipantContactList: '/secured/getParticipantContactList',

  syncHubParticipantsToPortal: '/secured/syncHubParticipantsToPortal',

  getServiceRequestLink: '/secured/getServiceRequestLink',
  getDisputeLink: '/secured/getDisputeLink',
  getReportDownloadStatus: '/secured/getReportDownloadStatus',
  getReportDownloadUrl: '/secured/getReportDownloadUrl',

  getRoleList: '/secured/getRoleList',
  getActionListByRole: '/secured/getActionListByRole',
  createRole: '/secured/createRole',
  modifyRoleGrantList: '/secured/modifyRoleGrantList',

  getSchemeThresholdConfiguration: '/secured/ndc/getSchemeThresholdConfiguration',
  getNdcDfspConfiguration: '/secured/ndc/getDfspThresholdConfiguration',
  modifyDfspThresholdConfiguration: '/secured/ndc/modifyDfspThresholdConfiguration',
  modifyThresholdConfiguration: '/secured/ndc/modifyThresholdConfiguration',
  createThresholdConfiguration: '/secured/ndc/createThresholdConfiguration',
  modifyWorkerConfig: '/secured/ndc/modifyWorkerConfig',
  getThresholdDetailList: '/secured/ndc/getThresholdDetailList',
  getDeliveryLogs: '/secured/ndc/getDeliveryLogs',
  createNdcThresholdApproval: '/secured/ndc/submitNdcThresholdApproval',
  getNdcThresholdApprovals: '/secured/ndc/getNdcThresholdApprovalList',
  modifyNdcThresholdApprovalDecision: '/secured/ndc/modifyNdcThresholdApprovalAction',
  getDfspVisualConfigList: '/secured/ndc/getDfspVisualConfigList',
  getSchedulerConfigById: '/secured/getSchedulerConfigById',
  getSchedulerConfigByJobName: '/secured/getSchedulerConfigByJobName',

  templatizeFeePolicy: '/secured/catalyst/templatizeFeePolicy',
  getFeePolicyList: '/secured/catalyst/getFeePolicyList',
  requestFeePolicyCreationApproval: '/secured/catalyst/requestFeePolicyCreationApproval',
  requestFeePolicyAssignmentApproval: '/secured/catalyst/requestFeePolicyAssignmentApproval',
  requestFeePolicyScheduleRemovalApproval: '/secured/catalyst/requestFeePolicyScheduleRemovalApproval',
  processScenarioCreationApproval: '/secured/catalyst/processScenarioCreationApproval',
  processScenarioActivationApproval: '/secured/catalyst/processScenarioActivationApproval',
  processScenarioDeactivationApproval: '/secured/catalyst/processScenarioDeactivationApproval',
  processFeePolicyCreationApproval: '/secured/catalyst/processFeePolicyCreationApproval',
  processFeePolicyAssignmentApproval: '/secured/catalyst/processFeePolicyAssignmentApproval',
  processFeePolicyScheduleRemovalApproval: '/secured/catalyst/processFeePolicyScheduleRemovalApproval',
  getFeeApprovalList: '/secured/catalyst/getFeeApprovalList',
  getFeePolicyScheduleList: '/secured/catalyst/getFeePolicyScheduleList',
  getCurrentFeePolicy: '/secured/catalyst/getCurrentFeePolicy',
  calculateFee: '/secured/catalyst/calculateFee',
  calculateFeeWithPolicy: '/secured/catalyst/calculateFeeWithPolicy',
  getCurrencyList: '/secured/catalyst/getCurrencyList',
  getSchemeLevelCurrencyList: '/secured/catalyst/getSchemeLevelCurrencyList',
  getRoundingTypeList: '/secured/catalyst/getRoundingTypeList',
  getSchemeLevelSplitParticipantRoleNameList: '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList',
  requestScenarioDeactivationApproval: '/secured/catalyst/requestScenarioDeactivationApproval',
  requestScenarioActivationApproval: '/secured/catalyst/requestScenarioActivationApproval',
  requestScenarioCreationApproval: '/secured/catalyst/requestScenarioCreationApproval',
  getFeeScenarioList: '/secured/catalyst/getFeeScenarioList',
  getFeeScenarioDetails: '/secured/catalyst/getFeeScenario'
};

const routes = {
  ...publicRoutes,
  ...privateRoutes
};

export default routes;
