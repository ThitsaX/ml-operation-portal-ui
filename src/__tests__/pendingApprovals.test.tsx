// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { beforeEach, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as feeEngineService from '@services/fee-engine';
import { feeApprovalListResponse } from './fixtures/fee-engine';
import { PendingApprovalStatus } from '@typescript/services/pending-approvals';
import { formatEpochToTZ } from '@helpers/dateHelper';
import { ChakraProvider } from '@chakra-ui/react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@locales';
import theme from '@theme';
import { hasActionPermission } from '@helpers/permissions';
import PendingApprovals from '../pages/PendingApprovals';

jest.mock('@services/fee-engine', () => ({
  getFeeApprovalList: jest.fn(async () => []),
  processFeeScenarioApproval: jest.fn(async () => ({}))
}));

jest.mock('@store/hooks', () => ({
  useGetUserState: jest.fn(() => ({ data: { email: 'checker@example.com' } }))
}));

jest.mock('@services/user', () => ({
  getUserProfile: jest.fn(async () => ({ email: 'checker@example.com' }))
}));

jest.mock('react-redux', () => ({
  useSelector: () => ({ value: 'Asia/Rangoon', label: 'Myanmar' })
}));
jest.mock('@helpers/permissions', () => ({
  hasActionPermission: jest.fn(() => true)
}));
jest.mock('@components/interface', () => ({
  CustomSelect: jest.requireActual<
    typeof import('@components/interface/CustomSelect')
  >('@components/interface/CustomSelect').default
}));
jest.mock(
  '../pages/PendingApprovals/components/ParticipantApprovalsTab',
  () => ({
    __esModule: true,
    default: () => <div>Existing participant approvals</div>
  })
);
jest.mock(
  '../pages/PendingApprovals/components/NdcThresholdApprovalsTab',
  () => ({
    __esModule: true,
    default: () => <div>Existing NDC approvals</div>
  })
);

beforeEach(() => {
  jest.mocked(hasActionPermission).mockReset().mockReturnValue(true);
  jest
    .mocked(feeEngineService.processFeeScenarioApproval)
    .mockReset()
    .mockResolvedValue({});
  setCurrentEmail('checker@example.com');
  jest
    .mocked(feeEngineService.getFeeApprovalList)
    .mockReset()
    .mockResolvedValue([]);
});

const showPage = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
    logger: { log: () => {}, warn: () => {}, error: () => {} }
  });
  const result = render(
    <QueryClientProvider client={client}>
      <ChakraProvider theme={theme}>
        <PendingApprovals />
      </ChakraProvider>
    </QueryClientProvider>
  );
  return { ...result, client };
};

it('appends both tabs and displays their reference columns and empty pagination', async () => {
  showPage();
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Participant0',
    'NDC Thresholds0',
    'Fee Engine0',
    'Rate Policies0'
  ]);
  await userEvent.click(screen.getByRole('tab', { name: 'Fee Engine 0' }));
  let panel = within(screen.getByRole('tabpanel'));
  expect(
    panel.getAllByRole('columnheader').map((header) => header.textContent)
  ).toEqual([
    'Requested Action',
    'Scenario',
    'Currency',
    'Policy / Target',
    'Submitted By',
    'Submitted At',
    'Status',
    'Application',
    'Action'
  ]);
  expect(await panel.findByText('No matching requests.')).toBeTruthy();
  for (const name of [
    'Skip to start',
    'Go previous',
    'Go next',
    'Skip to end'
  ]) {
    expect(panel.getByRole('button', { name }).hasAttribute('disabled')).toBe(
      true
    );
  }
  expect(panel.queryByText('Rows per page')).toBeNull();
  fireEvent.change(panel.getByRole('spinbutton'), { target: { value: '2' } });
  expect((panel.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
  await userEvent.click(screen.getByRole('tab', { name: 'Rate Policies 0' }));
  panel = within(screen.getByRole('tabpanel'));
  expect(
    panel.getAllByRole('columnheader').map((header) => header.textContent)
  ).toEqual([
    'Requested Action',
    'RatePair',
    'Policy / Target',
    'Submitted By',
    'Submitted At',
    'Status',
    'Application',
    'Action'
  ]);
  expect(
    screen
      .getByRole('tab', { name: 'Rate Policies 0' })
      .getAttribute('aria-selected')
  ).toBe('true');
  await userEvent.click(screen.getByRole('tab', { name: 'Participant 0' }));
  expect(
    within(screen.getByRole('tabpanel')).getByText(
      'Existing participant approvals'
    )
  ).toBeTruthy();
});

it('keeps the new tabs aligned when existing action permissions hide other tabs', async () => {
  jest.mocked(hasActionPermission).mockReturnValue(false);
  showPage();
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Fee Engine0',
    'Rate Policies0'
  ]);
  await userEvent.click(screen.getByRole('tab', { name: 'Rate Policies 0' }));
  expect(
    within(screen.getByRole('tabpanel')).getByRole('columnheader', {
      name: 'RatePair'
    })
  ).toBeTruthy();
  fireEvent.change(
    within(screen.getByRole('tabpanel')).getByPlaceholderText('Search...'),
    { target: { value: 'test' } }
  );
  await userEvent.type(screen.getByRole('combobox'), 'APPROVED');
  await userEvent.click(
    screen.getByRole('option', { name: 'APPROVED', exact: true })
  );
  expect(
    (
      within(screen.getByRole('tabpanel')).getByPlaceholderText(
        'Search...'
      ) as HTMLInputElement
    ).value
  ).toBe('');
  expect(
    screen
      .getByRole('tab', { name: 'Rate Policies 0' })
      .getAttribute('aria-selected')
  ).toBe('true');
});

it('requires every Fee Engine process permission to show the Fee Engine tab', async () => {
  jest.mocked(hasActionPermission).mockImplementation(
    (action) => action !== 'ProcessFeePolicyCreationApproval'
  );
  showPage();
  expect(
    screen.queryByRole('tab', { name: /Fee Engine/ })
  ).toBeNull();
});

it('displays the fee list, updates the status badge, and preserves application outcome separately', async () => {
  const pending = feeApprovalListResponse.pendingApprovalList[0];
  jest.mocked(feeEngineService.getFeeApprovalList).mockResolvedValue([
    pending,
    {
      ...pending,
      approvalRequestId: '917143555025117185',
      scenario: 'APPROVED_SCENARIO',
      action: PendingApprovalStatus.APPROVED,
      applicationStatus: 'Applied'
    }
  ]);
  showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  let panel = within(screen.getByRole('tabpanel'));
  expect(panel.getByText('PERSON_TO_GOVERNMENT')).toBeTruthy();
  expect(panel.getByText('moemoe@gmail.com')).toBeTruthy();
  expect(panel.getByText('Awaiting approval')).toBeTruthy();
  expect(panel.queryByText('APPROVED_SCENARIO')).toBeNull();
  const cells = within(panel.getAllByRole('row')[1]).getAllByRole('cell');
  expect(cells[2].textContent).toBe('MMK');
  expect(cells[3].textContent).toBe('—');
  expect(cells[5].textContent).toBe(
    formatEpochToTZ(
      1796477463000,
      'Asia/Rangoon',
      'DD/MM/YYYY hh:mm:ss A [(GMT]Z[)] z'
    )
  );
  expect(cells[6].textContent).toBe('PENDING');
  expect(cells[7].textContent).toBe('Awaiting approval');
  expect(
    within(cells[8])
      .getByRole('button', { name: 'Approve' })
      .hasAttribute('disabled')
  ).toBe(false);
  expect(
    within(cells[8])
      .getByRole('button', { name: 'Reject' })
      .hasAttribute('disabled')
  ).toBe(false);
  await userEvent.type(screen.getByRole('combobox'), 'APPROVED');
  await userEvent.click(
    screen.getByRole('option', { name: 'APPROVED', exact: true })
  );
  panel = within(screen.getByRole('tabpanel'));
  expect(panel.getByText('APPROVED_SCENARIO')).toBeTruthy();
  expect(panel.getByText('Applied')).toBeTruthy();
  expect(panel.queryByRole('button', { name: 'Approve' })).toBeNull();
  expect(panel.queryByRole('button', { name: 'Reject' })).toBeNull();
  expect(panel.queryByText('PERSON_TO_GOVERNMENT')).toBeNull();
  expect(feeEngineService.getFeeApprovalList).toHaveBeenCalledTimes(1);
});

it('sorts before fixed-size pagination and searches fee approvals', async () => {
  const pending = feeApprovalListResponse.pendingApprovalList[0];
  jest.mocked(feeEngineService.getFeeApprovalList).mockResolvedValue(
    Array.from({ length: 12 }, (_, i) => ({
      ...pending,
      approvalRequestId: String(12 - i),
      scenario: 'SCENARIO_' + String(12 - i).padStart(2, '0')
    }))
  );
  showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 12' })
  );
  const panel = within(screen.getByRole('tabpanel'));
  await userEvent.click(panel.getByRole('button', { name: 'Go next' }));
  expect((panel.getByRole('spinbutton') as HTMLInputElement).value).toBe('2');
  await userEvent.click(panel.getByRole('button', { name: 'Scenario' }));
  expect((panel.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
  expect(
    within(panel.getAllByRole('row')[1]).getByText('SCENARIO_01')
  ).toBeTruthy();
  expect(panel.queryByText('Rows per page')).toBeNull();
  fireEvent.change(panel.getByPlaceholderText('Search...'), {
    target: { value: 'SCENARIO_12' }
  });
  expect(panel.getAllByRole('row')).toHaveLength(2);
  expect(panel.getByText('SCENARIO_12')).toBeTruthy();
});

it('retries failed fee approval loading without showing preview rows', async () => {
  jest
    .mocked(feeEngineService.getFeeApprovalList)
    .mockRejectedValueOnce({ error_code: 'FAILED' })
    .mockResolvedValueOnce(feeApprovalListResponse.pendingApprovalList);
  showPage();
  await userEvent.click(screen.getByRole('tab', { name: 'Fee Engine 0' }));
  await userEvent.click(
    await within(screen.getByRole('tabpanel')).findByRole('button', {
      name: 'Retry'
    })
  );
  expect(
    await within(screen.getByRole('tabpanel')).findByText(
      'PERSON_TO_GOVERNMENT'
    )
  ).toBeTruthy();
  expect(await screen.findByRole('tab', { name: 'Fee Engine 1' })).toBeTruthy();
});

const setCurrentEmail = (email: string) =>
  jest
    .requireMock<{
      useGetUserState: ReturnType<
        typeof jest.fn<() => { data: { email: string } }>
      >;
    }>('@store/hooks')
    .useGetUserState.mockReturnValue({ data: { email } });

it.each([
  ['CREATE_SCENARIO', 'CREATE_SCENARIO', null],
  ['ENABLE_SCENARIO', 'ENABLE_SCENARIO', null],
  ['DISABLE_SCENARIO', 'DISABLE_SCENARIO', null],
  [
    'REMOVE_FEE_POLICY_SCHEDULE',
    'REMOVE_FEE_POLICY_SCHEDULE',
    'Scheduled policy'
  ],
  ['ASSIGN_FEE_POLICY', 'ASSIGN_FEE_POLICY', 'P2P_FeePolicy_USD_SplitZeroValue']
] as const)(
  'confirms approval for %s and refreshes the application outcome',
  async (requestedAction, processAction, policyTarget) => {
    const row = {
      ...feeApprovalListResponse.pendingApprovalList[0],
      requestedAction,
      policyTarget
    };
    if (requestedAction === 'ASSIGN_FEE_POLICY')
      setCurrentEmail(row.requestedBy);
    const list = jest.mocked(feeEngineService.getFeeApprovalList);
    list.mockResolvedValueOnce([row]).mockResolvedValue([
      {
        ...row,
        action: PendingApprovalStatus.APPROVED,
        applicationStatus: 'Application Failed'
      }
    ]);
    showPage();
    await userEvent.click(
      await screen.findByRole('tab', { name: 'Fee Engine 1' })
    );
    await userEvent.click(
      within(screen.getByRole('tabpanel')).getByRole('button', {
        name: 'Approve'
      })
    );
    let dialog = screen.getByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    expect(feeEngineService.processFeeScenarioApproval).not.toHaveBeenCalled();
    await userEvent.click(
      within(screen.getByRole('tabpanel')).getByRole('button', {
        name: 'Approve'
      })
    );
    dialog = screen.getByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Approve' })
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(feeEngineService.processFeeScenarioApproval).toHaveBeenCalledTimes(
      1
    );
    expect(feeEngineService.processFeeScenarioApproval).toHaveBeenCalledWith({
      requestedAction: processAction,
      approvalRequestId: row.approvalRequestId,
      action: PendingApprovalStatus.APPROVED
    });
    await screen.findByRole('tab', { name: 'Fee Engine 0' });
    await userEvent.type(screen.getByRole('combobox'), 'APPROVED');
    await userEvent.click(
      screen.getByRole('option', { name: 'APPROVED', exact: true })
    );
    expect(
      await within(screen.getByRole('tabpanel')).findByText(
        'Application Failed'
      )
    ).toBeTruthy();
    expect(
      within(screen.getByRole('tabpanel')).queryByRole('button', {
        name: 'Approve'
      })
    ).toBeNull();
  }
);

it('locks repeated rejection confirmations, prevents closing while pending, and allows retry after failure', async () => {
  const row = {
    ...feeApprovalListResponse.pendingApprovalList[0],
    requestedAction: 'DISABLE_SCENARIO'
  };
  const list = jest
    .mocked(feeEngineService.getFeeApprovalList)
    .mockResolvedValue([row]);
  let fail!: (reason: unknown) => void;
  const process = jest
    .mocked(feeEngineService.processFeeScenarioApproval)
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        })
    )
    .mockResolvedValueOnce({});
  showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  await userEvent.click(
    within(screen.getByRole('tabpanel')).getByRole('button', { name: 'Reject' })
  );
  const dialog = screen.getByRole('alertdialog');
  const confirm = within(dialog).getByRole('button', { name: 'Reject' });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  fireEvent.keyDown(confirm, { key: 'Enter', code: 'Enter' });
  await waitFor(() => expect(process).toHaveBeenCalledTimes(1));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
  expect(screen.getByRole('alertdialog')).toBeTruthy();
  await act(async () =>
    fail({ default_error_message: 'Decision request failed.' })
  );
  expect(await screen.findAllByText('Decision request failed.')).toBeTruthy();
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false));
  list.mockResolvedValue([{ ...row, action: PendingApprovalStatus.REJECTED }]);
  await userEvent.click(confirm);
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(process).toHaveBeenCalledTimes(2);
  expect(process).toHaveBeenLastCalledWith({
    requestedAction: 'DISABLE_SCENARIO',
    approvalRequestId: row.approvalRequestId,
    action: PendingApprovalStatus.REJECTED
  });
});

it('submits the decision and shows the backend self-review error', async () => {
  const row = feeApprovalListResponse.pendingApprovalList[0];
  setCurrentEmail(row.requestedBy);
  jest.mocked(feeEngineService.getFeeApprovalList).mockResolvedValue([row]);
  const process = jest
    .mocked(feeEngineService.processFeeScenarioApproval)
    .mockRejectedValueOnce({
      description: 'Another admin must review this request.'
    });
  showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  await userEvent.click(
    within(screen.getByRole('tabpanel')).getByRole('button', {
      name: 'Approve'
    })
  );
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Approve'
    })
  );
  expect(process).toHaveBeenCalledTimes(1);
  expect(
    await screen.findByText('Another admin must review this request.')
  ).toBeTruthy();
});

it('hides decisions without permission and skips unsupported actions', async () => {
  const row = feeApprovalListResponse.pendingApprovalList[0];
  jest
    .mocked(feeEngineService.getFeeApprovalList)
    .mockResolvedValue([{ ...row, requestedAction: 'UNKNOWN' }]);
  jest
    .mocked(hasActionPermission)
    .mockImplementation((action) => action !== 'ModifyApprovalAction');
  const page = showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  expect(
    within(screen.getByRole('tabpanel')).queryByRole('button', {
      name: 'Approve'
    })
  ).toBeNull();
  page.unmount();
  jest.mocked(hasActionPermission).mockReturnValue(true);
  showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  await userEvent.click(
    within(screen.getByRole('tabpanel')).getByRole('button', {
      name: 'Approve'
    })
  );
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Approve'
    })
  );
  expect(feeEngineService.processFeeScenarioApproval).not.toHaveBeenCalled();
});

it('does not process a request that is already reviewed while its confirmation is open', async () => {
  const row = feeApprovalListResponse.pendingApprovalList[0];
  jest.mocked(feeEngineService.getFeeApprovalList).mockResolvedValue([row]);
  const page = showPage();
  await userEvent.click(
    await screen.findByRole('tab', { name: 'Fee Engine 1' })
  );
  await userEvent.click(
    within(screen.getByRole('tabpanel')).getByRole('button', {
      name: 'Approve'
    })
  );
  await act(async () => {
    page.client.setQueryData(
      ['getFeeApprovalList'],
      [{ ...row, action: PendingApprovalStatus.APPROVED }]
    );
  });
  await userEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Approve'
    })
  );
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  expect(feeEngineService.processFeeScenarioApproval).not.toHaveBeenCalled();
  expect(
    await screen.findAllByText(
      'This request is no longer available for review.'
    )
  ).toBeTruthy();
});
