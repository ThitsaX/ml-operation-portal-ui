// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  Box,
  HStack,
  Icon,
  Table,
  TableContainer,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  VStack
} from '@chakra-ui/react';
import { type ReactNode, useEffect, useState } from 'react';
import {
  useSortBy,
  useTable,
  type Column,
  type SortingRule
} from 'react-table';
import { IoChevronDown, IoChevronUp } from 'react-icons/io5';
import Decimal from 'decimal.js';
import PaginationControls from '@components/interface/PaginationControl';

interface Props<T extends object> {
  columns: Column<T>[];
  rows: T[];
  renderRow: (row: T) => ReactNode;
  emptyText: string;
  fixedPageSize?: number;
  defaultPageSize?: number;
  resetPageKey?: string;
  sortBy?: SortingRule<T>[];
  onSortChange?: (sortBy: SortingRule<T>[]) => void;
}

const SettingsTable = <T extends object>({
  columns,
  rows,
  renderRow,
  emptyText,
  fixedPageSize,
  defaultPageSize = 5,
  resetPageKey,
  sortBy,
  onSortChange
}: Props<T>) => {
  const [page, setPage] = useState(0);
  const [selectedPageSize, setPageSize] = useState(defaultPageSize);
  const table = useTable<T>(
    {
      columns,
      data: rows,
      autoResetSortBy: false,
      disableSortRemove: true,
      useControlledState: (state) => ({
        ...state,
        sortBy: sortBy ?? state.sortBy
      }),
      sortTypes: {
        numeric: (a, b, id) => {
          const first = a.values[id];
          const second = b.values[id];
          if (first == null) return second == null ? 0 : 1;
          if (second == null) return -1;
          return new Decimal(first).comparedTo(second);
        }
      }
    },
    useSortBy
  );
  useEffect(() => setPage(0), [table.state.sortBy, resetPageKey]);
  const pageSize = fixedPageSize ?? selectedPageSize;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages - 1);
  const goToPage = (value: number) =>
    setPage(Math.max(0, Math.min(value, totalPages - 1)));

  return (
    <Box borderWidth="1px" borderColor="gray.100" borderRadius="lg" w="full">
      <TableContainer borderTopRadius="lg">
        <Table variant="settings">
          <Thead>
            {table.headerGroups.map((group) => {
              const { key, ...headerGroupProps } = group.getHeaderGroupProps();
              return (
                <Tr key={key} {...headerGroupProps}>
                  {group.headers.map((column) => (
                    <Th
                      key={column.id}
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
                          fontFamily="inherit"
                          fontSize="inherit"
                          fontWeight="inherit"
                          lineHeight="inherit"
                          letterSpacing="inherit"
                          textAlign="start"
                          textTransform="inherit"
                          spacing={2}
                          _focusVisible={{
                            outline: '2px solid',
                            outlineColor: 'primary',
                            outlineOffset: '2px'
                          }}
                          onClick={() => {
                            const desc = column.isSorted
                              ? !column.isSortedDesc
                              : false;
                            if (onSortChange)
                              onSortChange([{ id: column.id, desc }]);
                            else column.toggleSortBy(desc);
                          }}>
                          <Box as="span" display="block" w="full">
                            {column.render('Header')}
                          </Box>
                          <VStack as="span" spacing={0} aria-hidden="true">
                            <Icon
                              as={IoChevronUp}
                              boxSize={3}
                              color={
                                column.isSorted && !column.isSortedDesc
                                  ? 'gray.700'
                                  : 'gray.400'
                              }
                            />
                            <Icon
                              as={IoChevronDown}
                              boxSize={3}
                              color={
                                column.isSorted && column.isSortedDesc
                                  ? 'gray.700'
                                  : 'gray.400'
                              }
                            />
                          </VStack>
                        </HStack>
                      ) : (
                        column.render('Header')
                      )}
                    </Th>
                  ))}
                </Tr>
              );
            })}
          </Thead>
          <Tbody>
            {rows.length ? (
              table.rows
                .slice(currentPage * pageSize, (currentPage + 1) * pageSize)
                .map((row) => renderRow(row.original))
            ) : (
              <Tr>
                <Td
                  colSpan={columns.length}
                  textAlign="center"
                  py={10}
                  color="gray.600">
                  {emptyText}
                </Td>
              </Tr>
            )}
          </Tbody>
        </Table>
      </TableContainer>
      <Box borderBottomRadius="lg" overflow="hidden">
        <PaginationControls
          currentPageIndex={currentPage}
          totalPages={totalPages}
          canPreviousPage={currentPage > 0}
          canNextPage={currentPage < totalPages - 1}
          pageNumber={String(currentPage + 1)}
          isLoading={false}
          onGotoPage={goToPage}
          onPreviousPage={() => goToPage(currentPage - 1)}
          onNextPage={() => goToPage(currentPage + 1)}
          onPageValidation={(value) => {
            if (/^\d+$/.test(value)) goToPage(Number(value) - 1);
          }}
          pageSize={fixedPageSize === undefined ? String(pageSize) : undefined}
          onPageSizeChange={
            fixedPageSize === undefined
              ? (value) => {
                  setPageSize(Number(value));
                  setPage(0);
                }
              : undefined
          }
        />
      </Box>
    </Box>
  );
};

export default SettingsTable;
