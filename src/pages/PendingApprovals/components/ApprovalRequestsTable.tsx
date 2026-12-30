// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Box,
  Center,
  HStack,
  Icon,
  IconButton,
  Spinner,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack
} from '@chakra-ui/react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type TFunction } from 'i18next';
import { type Column, useSortBy, useTable } from 'react-table';
import { FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import { IoChevronDown, IoChevronUp } from 'react-icons/io5';
import GlobalFilter from '@components/interface/GlobalFilter';
import PaginationControls from '@components/interface/PaginationControl';
import { formatEpochToTZ } from '@helpers/dateHelper';
import {
  type IFeeApproval,
  type FeeApprovalDecision
} from '@typescript/services/fee-engine';
import { humanize } from '@utils';

export type ApprovalRequestRow = Pick<
  IFeeApproval,
  | 'approvalRequestId'
  | 'requestedAction'
  | 'scenario'
  | 'policyTarget'
  | 'requestedBy'
  | 'requestedDateTime'
  | 'action'
> &
  Partial<Pick<IFeeApproval, 'currency' | 'applicationStatus'>>;

interface ApprovalRequestsTableProps {
  category: 'fee' | 'rates';
  rows: ApprovalRequestRow[];
  selectedTZString?: string;
  isLoading?: boolean;
  showActions?: boolean;
  onDecision?: (row: ApprovalRequestRow, action: FeeApprovalDecision) => void;
}

const PAGE_SIZE = 10;

const getRequestedActionLabel = (row: ApprovalRequestRow, t: TFunction) =>
  row.requestedAction === 'CREATE_SCENARIO'
    ? t('ui.fe_create_scenario')
    : humanize(row.requestedAction);

const ApprovalRequestsTable = ({
  category,
  rows,
  selectedTZString = 'UTC',
  isLoading = false,
  showActions = true,
  onDecision
}: ApprovalRequestsTableProps) => {
  const { t } = useTranslation();
  const [search, setSearch] = useState<string | undefined>();
  const [page, setPage] = useState(0);
  const filteredRows = useMemo(() => {
    const text = search?.trim().toLowerCase() ?? '';
    return rows.filter((row) =>
      [
        row.approvalRequestId,
        row.requestedAction,
        getRequestedActionLabel(row, t),
        row.scenario,
        row.currency,
        row.policyTarget,
        row.requestedBy,
        row.action,
        t('ui.' + row.action.toLowerCase()),
        row.applicationStatus
      ].some((value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(text)
      )
    );
  }, [rows, search, t]);
  const columns = useMemo<Column<ApprovalRequestRow>[]>(
    () => [
      {
        Header: t('ui.requested_action'),
        accessor: 'requestedAction'
      },
      {
        Header: t(
          category === 'fee' ? 'ui.fe_scenario' : 'ui.rp_currency_pair'
        ),
        accessor: 'scenario'
      },
      ...(category === 'fee'
        ? [
            {
              Header: t('ui.fe_currency'),
              accessor: 'currency'
            } as Column<ApprovalRequestRow>
          ]
        : []),
      { Header: t('ui.approval_policy_target'), accessor: 'policyTarget' },
      { Header: t('ui.approval_submitted_by'), accessor: 'requestedBy' },
      {
        Header: t('ui.approval_submitted_at'),
        accessor: 'requestedDateTime',
        sortType: 'basic'
      },
      { Header: t('ui.status'), accessor: 'action' },
      { Header: t('ui.approval_application'), accessor: 'applicationStatus' },
      ...(showActions
        ? [{ Header: t('ui.rp_action'), id: 'actions', disableSortBy: true }]
        : [])
    ],
    [category, showActions, t]
  );
  const table = useTable<ApprovalRequestRow>(
    {
      columns,
      data: filteredRows,
      autoResetSortBy: false,
      disableSortRemove: true,
      getRowId: (row) => row.approvalRequestId
    },
    useSortBy
  );
  useEffect(() => setPage(0), [search, rows, table.state.sortBy]);
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const goToPage = (value: number) =>
    setPage(Math.max(0, Math.min(value, totalPages - 1)));
  return (
    <VStack w="full" align="flex-start" spacing={2}>
      <GlobalFilter mt={5} globalFilter={search} setGlobalFilter={setSearch} />
      <Box
        w="full"
        borderWidth={1}
        borderColor="gray.100"
        rounded="lg"
        overflow="hidden">
        <TableContainer w="full">
          <Table variant="simple" aria-busy={isLoading}>
            <Thead bg="gray.100">
              {table.headerGroups.map((group) => {
                const { key, ...props } = group.getHeaderGroupProps();
                return (
                  <Tr key={key} {...props}>
                    {group.headers.map((column) => (
                      <Th
                        key={column.id}
                        px={3}
                        textAlign="left"
                        textTransform="none"
                        aria-sort={
                          column.canSort
                            ? column.isSorted
                              ? column.isSortedDesc
                                ? 'descending'
                                : 'ascending'
                              : 'none'
                            : undefined
                        }>
                        {column.canSort ? (
                          <HStack
                            as="button"
                            type="button"
                            w="full"
                            align="center"
                            spacing="2"
                            textAlign="start"
                            letterSpacing="inherit"
                            justify="space-between"
                            _focusVisible={{
                              outline: '2px solid',
                              outlineColor: 'primary',
                              outlineOffset: '2px'
                            }}
                            onClick={() =>
                              column.toggleSortBy(
                                column.isSorted && !column.isSortedDesc
                              )
                            }>
                            <Text
                              fontSize="sm"
                              fontWeight="semibold"
                              textTransform="inherit"
                              letterSpacing="inherit">
                              {column.render('Header')}
                            </Text>
                            <VStack
                              display="inline-flex"
                              align="center"
                              spacing={0}
                              aria-hidden="true">
                              <Icon
                                as={IoChevronUp}
                                size={12}
                                color={
                                  column.isSorted && !column.isSortedDesc
                                    ? 'gray.700'
                                    : 'gray.400'
                                }
                              />
                              <Icon
                                as={IoChevronDown}
                                size={12}
                                color={
                                  column.isSorted && column.isSortedDesc
                                    ? 'gray.700'
                                    : 'gray.400'
                                }
                              />
                            </VStack>
                          </HStack>
                        ) : (
                          <Text fontSize="sm" fontWeight="semibold">
                            {column.render('Header')}
                          </Text>
                        )}
                      </Th>
                    ))}
                  </Tr>
                );
              })}
            </Thead>
            <Tbody>
              {isLoading ? (
                <Tr>
                  <Td colSpan={columns.length} py={12}>
                    <Center>
                      <VStack spacing={3}>
                        <Spinner color="blue.500" />
                        <Text fontSize="sm" color="gray.600">
                          {category === 'fee'
                            ? 'Loading fee engine approvals...'
                            : t('ui.loading')}
                        </Text>
                      </VStack>
                    </Center>
                  </Td>
                </Tr>
              ) : !filteredRows.length ? (
                <Tr>
                  <Td
                    colSpan={columns.length}
                    py={10}
                    textAlign="center"
                    color="gray.600">
                    {t('ui.approval_no_matching_requests')}
                  </Td>
                </Tr>
              ) : (
                table.rows
                  .slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
                  .map((row) => {
                    const approval = row.original;
                    return (
                      <Tr
                        key={approval.approvalRequestId}
                        fontSize="sm"
                        _hover={{ bg: 'muted.50' }}>
                        <Td px={3} py={2}>
                          {getRequestedActionLabel(approval, t)}
                        </Td>
                        <Td px={3} py={2}>
                          {approval.scenario}
                        </Td>
                        {category === 'fee' && (
                          <Td px={3} py={2} textAlign="center">
                            {approval.currency}
                          </Td>
                        )}
                        <Td px={3} py={2}>
                          {approval.policyTarget ?? '—'}
                        </Td>
                        <Td px={3} py={2}>
                          {approval.requestedBy}
                        </Td>
                        <Td px={3} py={2}>
                          {formatEpochToTZ(
                            approval.requestedDateTime * 1000,
                            selectedTZString
                          )}
                        </Td>
                        <Td px={3} py={2}>
                          {t('ui.' + approval.action.toLowerCase())}
                        </Td>
                        <Td px={3} py={2}>
                          {approval.applicationStatus || '—'}
                        </Td>
                        {showActions && (
                          <Td px={3} py={2}>
                            <HStack spacing={4}>
                              <IconButton
                                aria-label={t('ui.approve')}
                                variant="unstyled"
                                color="green.500"
                                boxSize="18px"
                                minW={0}
                                icon={<FiCheckCircle size="18px" />}
                                isDisabled={!onDecision}
                                onClick={() =>
                                  onDecision?.(
                                    approval,
                                    PendingApprovalStatus.APPROVED
                                  )
                                }
                              />
                              <IconButton
                                aria-label={t('ui.reject')}
                                variant="unstyled"
                                color="red.500"
                                boxSize="18px"
                                minW={0}
                                icon={<FiXCircle size="18px" />}
                                isDisabled={!onDecision}
                                onClick={() =>
                                  onDecision?.(
                                    approval,
                                    PendingApprovalStatus.REJECTED
                                  )
                                }
                              />
                            </HStack>
                          </Td>
                        )}
                      </Tr>
                    );
                  })
              )}
            </Tbody>
          </Table>
        </TableContainer>
        <PaginationControls
          currentPageIndex={currentPage}
          totalPages={totalPages}
          canPreviousPage={currentPage > 0}
          canNextPage={currentPage < totalPages - 1}
          pageNumber={String(currentPage + 1)}
          isLoading={isLoading}
          onGotoPage={goToPage}
          onPreviousPage={() => goToPage(currentPage - 1)}
          onNextPage={() => goToPage(currentPage + 1)}
          onPageValidation={(value) => {
            if (/^\d+$/.test(value)) goToPage(Number(value) - 1);
          }}
        />
      </Box>
    </VStack>
  );
};

export default ApprovalRequestsTable;
