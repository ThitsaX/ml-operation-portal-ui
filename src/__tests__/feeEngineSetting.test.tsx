// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import {
  currentFeePolicy,
  currentFeePolicyResponse,
  feePolicyListResponse,
  feePolicyScheduleResponse
} from './fixtures/fee-engine';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ChakraProvider, Td, Tr } from '@chakra-ui/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import '@locales';
import theme from '@theme';
import { formatEpochToTZ } from '@helpers/dateHelper';
import { hasActionPermission } from '@helpers/permissions';
import SettingsTable from '@components/interface/Settings/SettingsTable';
import SettingsFormModal from '@components/interface/Settings/SettingsFormModal';
import * as participantService from '@services/participant';
import * as feeEngineService from '@services/fee-engine';
import FeeEngineSetting from '../pages/FeeEngineSetting';

jest.mock('@services/participant', () => ({
  getParticipantCurrencyList: jest.fn()
}));
jest.mock('@helpers/permissions', () => ({
  hasActionPermission: jest.fn(() => true)
}));
beforeEach(() => {
  jest.mocked(hasActionPermission).mockReturnValue(true);
  jest
    .mocked(participantService.getParticipantCurrencyList)
    .mockReset()
    .mockResolvedValue([
      { currency: 'USD' },
      { currency: 'GNF' },
      { currency: 'EUR' },
      { currency: 'JPY' }
    ]);
});

jest.mock('react-redux', () => ({
  useSelector: () => ({ value: 'Asia/Rangoon', label: 'Myanmar' })
}));
jest.mock('@store/hooks', () => ({
  useGetUserState: () => ({ data: { name: 'Preview admin' } })
}));
interface MockFeeDatePickerProps {
  value: string;
  disabled?: boolean;
  onChange: (event: { target: { value: string } }) => void;
}

jest.mock('@components/interface/CustomDateTimePicker', () => ({
  CustomDateTimePicker: (props: MockFeeDatePickerProps) => (
    <input
      aria-label="Effective date and time"
      value={props.value}
      onChange={props.onChange}
      disabled={props.disabled}
    />
  )
}));
jest.mock('@components/interface/TimezoneSelect', () => ({
  __esModule: true,
  default: () => <span>Asia/Rangoon</span>
}));

const showPage = (path = '/reports/fee-engine-setting') => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    logger: { log: () => {}, warn: () => {}, error: () => {} }
  });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <ChakraProvider theme={theme}>
          <FeeEngineSetting />
        </ChakraProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
};

jest.mock('@helpers/api', () => {
  const get = jest.fn(async (uri: string) => ({
    data:
      uri === '/secured/catalyst/getFeePolicyList'
        ? []
        : uri === '/secured/catalyst/getFeePolicyScheduleList'
          ? { policySchedules: [], total: 0, totalPages: 0 }
          : uri === '/secured/catalyst/getCurrentFeePolicy'
            ? null
            : uri ===
                '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList'
              ? ['schemeFeeCatalyst', 'payeeFeeCatalyst', 'payerFeeCatalyst']
              : jest.requireActual<typeof import('./fixtures/fee-engine')>(
                  './fixtures/fee-engine'
                ).feeScenarioResponse
  }));
  const post = jest.fn(async () => ({ data: {} }));
  return {
    __esModule: true,
    default: jest.fn(() => ({ axios: { get, post } })),
    generateAccessToken: jest.fn(async () => 'signed-token'),
    routes: {
      templatizeFeePolicy: '/secured/catalyst/templatizeFeePolicy',
      getFeeScenarioList: '/secured/catalyst/getFeeScenarioList',
      getFeePolicyList: '/secured/catalyst/getFeePolicyList',
      requestScenarioActivationApproval:
        '/secured/catalyst/requestScenarioActivationApproval',
      requestScenarioDeactivationApproval:
        '/secured/catalyst/requestScenarioDeactivationApproval',
      getFeePolicyScheduleList: '/secured/catalyst/getFeePolicyScheduleList',
      getCurrentFeePolicy: '/secured/catalyst/getCurrentFeePolicy',
      getSchemeLevelSplitParticipantRoleNameList:
        '/secured/catalyst/getSchemeLevelSplitParticipantRoleNameList',
      calculateFee: '/secured/catalyst/calculateFee',
      requestFeePolicyCreationApproval:
        '/secured/catalyst/requestFeePolicyCreationApproval',
      requestFeePolicyAssignmentApproval:
        '/secured/catalyst/requestFeePolicyAssignmentApproval',
      requestScenarioCreationApproval:
        '/secured/catalyst/requestScenarioCreationApproval'
    }
  };
});
jest.mock('@store', () => ({
  store: {
    getState: () => ({
      user: { auth: { accessKey: 'test-key', secretKey: 'test-secret' } }
    })
  }
}));
jest.mock('@helpers/errors', () => ({
  axiosErrorHandler: (error: unknown) => error,
  getErrorMessageByCode: () => 'Request failed',
  getErrorMessage: (error: { default_error_message?: string }) =>
    error.default_error_message
}));

it('renders grouped settings headers without missing or duplicate key warnings', () => {
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(
      <ChakraProvider theme={theme}>
        <SettingsTable<{ id: string }>
          columns={[
            { Header: 'Group', columns: [{ Header: 'ID', accessor: 'id' }] }
          ]}
          rows={[{ id: 'first' }, { id: 'second' }]}
          renderRow={(row) => (
            <Tr key={row.id}>
              <Td>{row.id}</Td>
            </Tr>
          )}
          emptyText="Empty"
        />
      </ChakraProvider>
    );
    expect(screen.getByRole('columnheader', { name: 'Group' })).toBeTruthy();
    expect(
      errors.mock.calls.filter((args) =>
        /unique.*key|same key/i.test(args.join(' '))
      )
    ).toEqual([]);
  } finally {
    errors.mockRestore();
  }
});

describe('Fee Engine Setting UI', () => {
  it('hides Create Scenario without the dedicated request permission', async () => {
    jest
      .mocked(hasActionPermission)
      .mockImplementation(
        (action) => action !== 'RequestScenarioCreationApproval'
      );
    showPage();

    await screen.findByLabelText('Search scenarios');
    expect(
      screen.queryByRole('button', { name: 'Create Scenario' })
    ).toBeNull();
  });

  it('uses the dedicated deactivation permission for an enabled scenario', async () => {
    jest
      .mocked(hasActionPermission)
      .mockImplementation(
        (action) => action !== 'RequestScenarioDeactivationApproval'
      );
    showPage('/reports/fee-engine-setting?scenario=SC-101');

    await screen.findByText('PERSON_TO_PERSON · GNF');
    expect(
      screen.queryByRole('button', { name: 'Request Disable' })
    ).toBeNull();
  });

  it('hides Create / Assign Fee Policy without its dedicated request permission', async () => {
    jest
      .mocked(hasActionPermission)
      .mockImplementation(
        (action) => action !== 'RequestFeePolicyCreationApproval'
      );
    showPage('/reports/fee-engine-setting?scenario=SC-102');

    await screen.findByText('PERSON_TO_PERSON · USD');
    expect(
      screen.queryByRole('button', { name: 'Create / Assign Fee Policy' })
    ).toBeNull();
  });

  it('hides Request Removal without its dedicated request permission', async () => {
    jest
      .mocked(hasActionPermission)
      .mockImplementation(
        (action) => action !== 'RequestFeePolicyScheduleRemovalApproval'
      );
    showPage('/reports/fee-engine-setting?scenario=SC-101');

    await screen.findByText('PERSON_TO_PERSON · GNF');
    expect(
      screen.queryByRole('button', { name: 'Request Removal' })
    ).toBeNull();
  });

  it('shows a toast and skips submission for a duplicate scenario and currency', async () => {
    const post = scenarioPost();
    showPage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create Scenario' })
    );
    const dialog = screen.getByRole('dialog');
    await userEvent.type(
      within(dialog).getByLabelText(/Scenario name/),
      'PERSON_TO_PERSON'
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );

    expect(
      await screen.findByText(
        'A scenario already exists for this name and currency.'
      )
    ).toBeTruthy();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('filters scenarios and displays matching and empty states', async () => {
    showPage();
    const search = await screen.findByLabelText('Search scenarios');
    expect(
      screen.queryByRole('button', { name: /Pending requests/i })
    ).toBeNull();
    fireEvent.change(search, { target: { value: 'SC-101' } });
    expect(screen.getAllByRole('button', { name: 'Manage' })).toHaveLength(1);
    fireEvent.change(search, { target: { value: 'unknown' } });
    expect(screen.getByText('No matching scenarios.')).toBeTruthy();
  });

  it('keeps API errors in the create dialog and retries with the correct payload', async () => {
    const post = scenarioPost();
    post.mockRejectedValueOnce({
      default_error_message: 'Scenario already awaits approval.'
    });
    showPage();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create Scenario' })
    );
    const dialog = screen.getByRole('dialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );
    expect(
      await within(dialog).findByText('Scenario already awaits approval.')
    ).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/Scenario name/), {
      target: { value: 'PERSON_TO_GOVERNMENT' }
    });
    fireEvent.change(within(dialog).getByLabelText('Description'), {
      target: { value: 'P2G testing' }
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioCreationApproval',
      {
        currency: 'USD',
        scenarioName: 'PERSON_TO_GOVERNMENT',
        description: 'P2G testing'
      }
    );
    expect(
      await screen.findAllByText(
        'Scenario creation request submitted for approval.'
      )
    ).toBeTruthy();
    expect(
      (await feeEngineService.getFeeEngineData()).requests.some(
        (item) => item.change.action === 'CREATE_SCENARIO'
      )
    ).toBe(false);
  });

  it('walks through policy creation, tests the distribution, and queues assignment', async () => {
    showPage('/reports/fee-engine-setting?scenario=SC-102');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
    );
    expect(
      screen.queryByRole('heading', { name: 'Fee Engine Setting' })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Create Scenario' })
    ).toBeNull();
    fireEvent.change(screen.getByLabelText(/New policy name/), {
      target: { value: 'USD Preview Policy' }
    });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }), {
      detail: 2
    });
    expect(
      screen.getByRole('heading', { name: 'Fee tiers and distribution' })
    ).toBeTruthy();
    expect(
      screen.getByText(
        'The minimum amount is included in its tier. Each tier must start above the previous tier.'
      )
    ).toBeTruthy();
    expect(screen.getByText('Fee distribution')).toBeTruthy();
    const minimum = screen.getByLabelText(
      /Minimum amount included/
    ) as HTMLInputElement;
    const initialMinimum = minimum.value;
    expect(minimum.getAttribute('aria-required')).toBe('true');
    fireEvent.change(minimum, { target: { value: '-1' } });
    expect(minimum.getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(minimum, { target: { value: initialMinimum } });
    expect(minimum.getAttribute('aria-invalid')).not.toBe('true');
    const fee = screen.getByLabelText(/Fee value/) as HTMLInputElement;
    const initialFee = fee.value;
    fireEvent.change(fee, { target: { value: '-5' } });
    expect(fee.getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(fee, { target: { value: initialFee } });
    expect(fee.getAttribute('aria-invalid')).not.toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Add Tier' }), {
      detail: 1
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Tier' }), {
      detail: 2
    });
    expect(screen.getByRole('heading', { name: 'Tier 2' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Tier 3' })).toBeNull();
    const tierHeader = screen.getByRole('heading', {
      name: 'Tier 2'
    }).parentElement!;
    fireEvent.click(within(tierHeader).getByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('When should this take effect?')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Immediately after approval' })
    ).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByText('Choose a valid future effective date and time.')
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Effective date and time'), {
      target: { value: '2099-12-08T15:12:40' }
    });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Review Fee Policy')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Transfer amount/), {
      target: { value: '1000' }
    });
    await userEvent.click(screen.getByRole('button', { name: 'Calculate' }));
    expect(screen.getByText('Total Fee: 10.00 USD')).toBeTruthy();
    expect(screen.getByText('Hub Fee: 2.00 USD')).toBeTruthy();
    await userEvent.click(
      screen.getByRole('button', { name: 'Request for Approval' })
    );
    expect(
      await screen.findAllByText(
        'Fee policy creation request submitted for approval.'
      )
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() =>
      expect(screen.queryByText('Review Fee Policy')).toBeNull()
    );
    expect(scenarioPost()).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestFeePolicyCreationApproval',
      expect.objectContaining({
        scenarioId: 'SC-102',
        scenarioName: 'PERSON_TO_PERSON',
        currency: 'USD',
        effectiveAt: String(Date.parse('2099-12-08T08:42:40Z') / 1000),
        policyInfo: expect.objectContaining({
          name: 'USD Preview Policy',
          transactionCurrency: 'USD',
          formulaInfoList: expect.arrayContaining([
            expect.objectContaining({
              amountGte: 0,
              type: 'PERCENTAGE',
              value: 1,
              splitSetInfoList: [
                {
                  role: 'schemeFeeCatalyst',
                  type: 'PERCENTAGE',
                  value: 20,
                  isRemainderRecipient: false
                },
                {
                  role: 'payeeFeeCatalyst',
                  type: 'PERCENTAGE',
                  value: 30,
                  isRemainderRecipient: false
                },
                {
                  role: 'payerFeeCatalyst',
                  type: 'PERCENTAGE',
                  value: 50,
                  isRemainderRecipient: true
                }
              ]
            })
          ])
        })
      })
    );
    expect(
      (await feeEngineService.getFeeEngineData()).requests.some(
        (item) => item.target === 'USD Preview Policy'
      )
    ).toBe(false);
  });
});

describe('Settings form submission controls', () => {
  it('blocks rapid submit and closing while pending, then allows retry after failure', async () => {
    let rejectSubmission!: (reason: Error) => void;
    const onSubmit = jest
      .fn<() => Promise<void>>()
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            rejectSubmission = reject;
          })
      )
      .mockResolvedValue(undefined);
    const onClose = jest.fn();
    render(
      <ChakraProvider theme={theme}>
        <SettingsFormModal
          title="Submission test"
          submitLabel="Save"
          isSaving={false}
          onSubmit={onSubmit}
          onClose={onClose}>
          <input aria-label="Editable value" />
        </SettingsFormModal>
      </ChakraProvider>
    );
    const dialog = screen.getByRole('dialog');
    const form = within(dialog)
      .getByRole('button', { name: 'Save' })
      .closest('form')!;
    act(() => {
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
      form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true })
      );
      within(dialog).getByRole('button', { name: 'Cancel' }).click();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(dialog.querySelector('fieldset')?.disabled).toBe(true);
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => rejectSubmission(new Error('Failed')));
    await waitFor(() =>
      expect(
        within(dialog)
          .getByRole('button', { name: 'Save' })
          .hasAttribute('disabled')
      ).toBe(false)
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(
        within(dialog)
          .getByRole('button', { name: 'Cancel' })
          .hasAttribute('disabled')
      ).toBe(false)
    );
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

it('locks fee policy creation immediately and allows retry after an API failure', async () => {
  let fail!: (reason: unknown) => void;
  const post = scenarioPost()
    .mockReset()
    .mockResolvedValue({ data: {} })
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        })
    );
  showPage('/reports/fee-engine-setting?scenario=SC-104');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
  );
  fireEvent.change(screen.getByLabelText(/New policy name/), {
    target: { value: 'Retry assignment policy' }
  });
  for (let step = 0; step < 3; step++) {
    if (step === 2)
      fireEvent.change(screen.getByLabelText('Effective date and time'), {
        target: { value: '2099-12-08T15:12:40' }
      });
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  }
  const confirm = screen.getByRole('button', { name: 'Request for Approval' });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  fireEvent.keyDown(confirm, { key: 'Enter', code: 'Enter' });
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(confirm.closest('fieldset')?.disabled).toBe(true);
  await act(async () =>
    fail({ default_error_message: 'Policy approval request failed.' })
  );
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false));
  expect(screen.getByText('Review Fee Policy')).toBeTruthy();
  expect(screen.getByText('Policy approval request failed.')).toBeTruthy();
  await userEvent.click(confirm);
  await waitFor(() =>
    expect(screen.queryByText('Review Fee Policy')).toBeNull()
  );
  expect(post).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenLastCalledWith(
    '/secured/catalyst/requestFeePolicyCreationApproval',
    expect.objectContaining({
      scenarioId: 'SC-104',
      effectiveAt: String(Date.parse('2099-12-08T08:42:40Z') / 1000),
      policyInfo: expect.objectContaining({ name: 'Retry assignment policy' })
    })
  );
  expect(
    await screen.findAllByText(
      'Fee policy creation request submitted for approval.'
    )
  ).toBeTruthy();
});

it('shows required scenario and wizard errors beside their fields and clears them after correction', async () => {
  const page = showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Scenario' })
  );
  const dialog = screen.getByRole('dialog');
  const name = within(dialog).getByLabelText(/Scenario name/);
  await userEvent.clear(name);
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Request for Approval' })
  );
  await waitFor(() => expect(name.getAttribute('aria-invalid')).toBe('true'));
  expect(
    within(dialog).getByText(
      'Enter a scenario name and select a valid currency.'
    )
  ).toBeTruthy();
  await userEvent.type(name, 'VALID_SCENARIO');
  await waitFor(() =>
    expect(name.getAttribute('aria-invalid')).not.toBe('true')
  );
  page.unmount();
  showPage('/reports/fee-engine-setting?scenario=SC-103');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  const policyName = screen.getByLabelText(/New policy name/);
  expect(policyName.getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByText('Enter a policy name.')).toBeTruthy();
  fireEvent.change(policyName, { target: { value: 'Valid name' } });
  expect(policyName.getAttribute('aria-invalid')).not.toBe('true');
  const listGet = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  listGet.mockResolvedValueOnce({
    data: [{ id: 'SOURCE-GNF', name: 'Source', transactionCurrency: 'GNF' }]
  });
  await userEvent.click(
    screen.getByRole('button', { name: 'Assign Existing Policy' })
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')
    ).toBe(false)
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(
    screen.getByText('Select a source policy matching the scenario currency.')
  ).toBeTruthy();
  expect(screen.queryByText('Enter a policy name.')).toBeNull();
});

it('sorts fee policy schedules by timestamp in ascending and descending order', async () => {
  const data = {
    policySchedules: [
      {
        id: 'FS-1',
        scenarioId: 'SC-101',
        policyId: 'FP-1',
        policyName: 'API Policy 1',
        status: 'Previous' as const,
        startAt: '2026-01-01T00:00:00Z'
      },
      {
        id: 'FS-2',
        scenarioId: 'SC-101',
        policyId: 'FP-2',
        policyName: 'API Policy 2',
        status: 'Current' as const,
        startAt: '2026-02-01T00:00:00Z'
      }
    ],
    total: 2,
    totalPages: 1
  };
  const query = jest
    .spyOn(feeEngineService, 'getFeePolicyScheduleList')
    .mockResolvedValue(data);

  showPage('/reports/fee-engine-setting?scenario=SC-101');
  const heading = await screen.findByRole('heading', {
    name: 'Policy Schedules'
  });
  const section = heading.parentElement!;
  const controls = within(section).getAllByRole('combobox');
  await userEvent.type(controls[0], 'All');
  await userEvent.click(
    within(section).getByRole('option', { name: 'ALL', exact: true })
  );
  const ascending = data.policySchedules
    .filter((item) => item.scenarioId === 'SC-101')
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .map((item) =>
      formatEpochToTZ(
        Date.parse(item.startAt),
        'Asia/Rangoon',
        'DD/MM/YYYY hh:mm:ss A [(GMT]Z[)] z'
      )
    );
  const dates = () =>
    within(within(section).getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1].textContent);
  expect(dates()).toEqual(ascending);
  const dateHeader = within(section).getByRole('columnheader', {
    name: 'Effective date and time'
  });
  expect(dateHeader.getAttribute('aria-sort')).toBe('ascending');
  await userEvent.click(within(dateHeader).getByRole('button'));
  expect(dateHeader.getAttribute('aria-sort')).toBe('descending');
  expect(dates()).toEqual([...ascending].reverse());
  expect(
    within(controls[1].closest('[role="group"]')!).getByText('Newest first')
  ).toBeTruthy();
  await userEvent.click(within(dateHeader).getByRole('button'));
  expect(dates()).toEqual(ascending);
  await userEvent.type(controls[1], 'Newest');
  await userEvent.click(
    within(section).getByRole('option', { name: 'Newest first' })
  );
  expect(dates()).toEqual([...ascending].reverse());
  expect(dateHeader.getAttribute('aria-sort')).toBe('descending');
  await userEvent.type(controls[1], 'Oldest');
  await userEvent.click(
    within(section).getByRole('option', { name: 'Oldest first' })
  );
  expect(dates()).toEqual(ascending);
  query.mockRestore();
});

it('sorts headers before pagination, preserves precise numeric order, and leaves actions unsortable', async () => {
  const rows = [
    { name: 'Z', rate: '10' },
    { name: 'Y', rate: '2' },
    { name: 'X', rate: '1.10000000000000000002' },
    { name: 'W', rate: '1.10000000000000000001' },
    { name: 'V', rate: '0.1' },
    { name: 'U', rate: '20' },
    { name: 'T', rate: '3' }
  ];
  render(
    <ChakraProvider theme={theme}>
      <SettingsTable
        columns={[
          { Header: 'Name', accessor: 'name' },
          { Header: 'Rate', accessor: 'rate', sortType: 'numeric' },
          { Header: 'Action', id: 'action', disableSortBy: true }
        ]}
        rows={rows}
        emptyText="Empty"
        renderRow={(row) => (
          <Tr key={row.name}>
            <Td>{row.name}</Td>
            <Td>{row.rate}</Td>
            <Td>—</Td>
          </Tr>
        )}
      />
    </ChakraProvider>
  );
  const table = screen.getByRole('table');
  const values = (column: number) =>
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[column].textContent);
  await userEvent.click(screen.getByRole('button', { name: 'Go next' }));
  expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('2');
  await userEvent.click(screen.getByRole('button', { name: 'Name' }));
  expect((screen.getByRole('spinbutton') as HTMLInputElement).value).toBe('1');
  expect(values(0)).toEqual(['T', 'U', 'V', 'W', 'X']);
  const rateHeader = screen.getByRole('columnheader', { name: 'Rate' });
  await userEvent.click(within(rateHeader).getByRole('button'));
  expect(rateHeader.getAttribute('aria-sort')).toBe('ascending');
  expect(values(1)).toEqual([
    '0.1',
    '1.10000000000000000001',
    '1.10000000000000000002',
    '2',
    '3'
  ]);
  within(rateHeader).getByRole('button').focus();
  await userEvent.keyboard('{Enter}');
  expect(rateHeader.getAttribute('aria-sort')).toBe('descending');
  expect(values(1)).toEqual(['20', '10', '3', '2', '1.10000000000000000002']);
  const actionHeader = screen.getByRole('columnheader', { name: 'Action' });
  expect(within(actionHeader).queryByRole('button')).toBeNull();
  expect(actionHeader.hasAttribute('aria-sort')).toBe(false);
});

it('shares the currency API query and only offers returned currencies after loading', async () => {
  let finish!: (data: { currency: string }[]) => void;
  const api = jest.mocked(participantService.getParticipantCurrencyList);
  api.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      })
  );
  showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Scenario' })
  );
  const dialog = screen.getByRole('dialog');
  const save = within(dialog).getByRole('button', {
    name: 'Request for Approval'
  });
  expect(save.hasAttribute('disabled')).toBe(true);
  await act(async () => finish([{ currency: 'EUR' }]));
  await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false));
  expect(within(dialog).queryByText('USD')).toBeNull();
  const currency = within(dialog).getByRole('combobox');
  await userEvent.click(currency);
  expect(dialog.contains(screen.getByRole('listbox'))).toBe(false);
  expect(
    screen.getAllByRole('option').map((option) => option.textContent)
  ).toEqual(['EUR']);
  await userEvent.click(screen.getByRole('option', { name: 'EUR' }));
  fireEvent.change(within(dialog).getByLabelText(/Scenario name/), {
    target: { value: 'API_CURRENCY_SCENARIO' }
  });
  await userEvent.click(save);
  expect(
    await screen.findAllByText(
      'Scenario creation request submitted for approval.'
    )
  ).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(scenarioPost()).toHaveBeenLastCalledWith(
    '/secured/catalyst/requestScenarioCreationApproval',
    {
      currency: 'EUR',
      scenarioName: 'API_CURRENCY_SCENARIO',
      description: ''
    }
  );
  expect(api).toHaveBeenCalledTimes(1);
});

it('shows the list header only on the scenario list, not on details', async () => {
  showPage('/reports/fee-engine-setting?scenario=SC-101');
  const back = await screen.findByRole('button', { name: /All scenarios/ });
  expect(
    screen.queryByRole('heading', { name: 'Fee Engine Setting' })
  ).toBeNull();
  expect(
    screen.queryByText('Manage fee policies by scenario and currency.')
  ).toBeNull();
  expect(screen.queryByRole('button', { name: 'Create Scenario' })).toBeNull();
  expect(screen.queryByText(/UI preview with sample data/)).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Create / Assign Fee Policy' })
  ).toBeTruthy();
  await userEvent.click(back);
  expect(
    await screen.findByRole('heading', { name: 'Fee Engine Setting' })
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Create Scenario' })).toBeTruthy();
  expect(screen.queryByText(/UI preview with sample data/)).toBeNull();
});

it('renders the real scenario response and opens details using its unchanged ID', async () => {
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
        >;
      };
    };
  }>('@helpers/api');
  api.default().axios.get.mockResolvedValueOnce({
    data: {
      scenarios: [
        { id: '123', name: 'Domestic Transfers', currency: 'MMK', active: true }
      ],
      total: 1,
      totalPages: 1
    }
  });
  showPage();
  expect(await screen.findByText('Domestic Transfers')).toBeTruthy();
  expect(screen.queryByText('SC-101')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Manage' }));
  expect(
    await screen.findByRole('heading', { name: 'Domestic Transfers · MMK' })
  ).toBeTruthy();
  expect(screen.queryByText('P2P GNF Policy v1')).toBeNull();
});

it('shows a retry after a failed scenario request and an empty state after an empty response', async () => {
  const api = jest.requireMock<{
    default: () => {
      axios: {
        get: ReturnType<
          typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
        >;
      };
    };
  }>('@helpers/api');
  const get = api.default().axios.get;
  get.mockRejectedValueOnce({ error_code: 'FAILED' });
  showPage();
  const retry = await screen.findByRole('button', { name: 'Retry' });
  expect(screen.queryByText('SC-101')).toBeNull();
  get.mockResolvedValueOnce({
    data: { scenarios: [], total: 0, totalPages: 0 }
  });
  await userEvent.click(retry);
  expect(await screen.findByText('No matching scenarios.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
});

const scenarioPost = () =>
  jest
    .requireMock<{
      default: () => {
        axios: {
          post: ReturnType<
            typeof jest.fn<(uri: string, data: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.post;

it('prevents repeated create requests and dialog closing while the API is pending', async () => {
  const post = scenarioPost();
  let resolve!: (value: unknown) => void;
  post.mockClear().mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Scenario' })
  );
  const dialog = screen.getByRole('dialog');
  const form = within(dialog)
    .getByRole('button', { name: 'Request for Approval' })
    .closest('form')!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(dialog.querySelector('fieldset')?.disabled).toBe(true);
  fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('dialog')).toBeTruthy();
  await act(async () => resolve({ data: {} }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(post).toHaveBeenCalledTimes(1);
});

it('loads the current API policy only on details and keeps each scenario result separate', async () => {
  const policy = jest
    .spyOn(feeEngineService, 'getCurrentFeePolicy')
    .mockResolvedValueOnce(currentFeePolicy)
    .mockResolvedValueOnce({
      ...currentFeePolicy,
      id: 'FP-SECOND',
      name: 'Second API Policy'
    });
  try {
    showPage();
    await screen.findByRole('button', { name: 'Create Scenario' });
    expect(policy).not.toHaveBeenCalled();
    await userEvent.click(screen.getAllByRole('button', { name: 'Manage' })[1]);
    expect(await screen.findByText('Current API Policy')).toBeTruthy();
    expect(policy).toHaveBeenLastCalledWith('SC-102');
    expect(
      screen
        .getByRole('button', { name: 'Test Current Scenario' })
        .hasAttribute('disabled')
    ).toBe(false);
    const table = screen.getByText('Current API Policy').closest('[class]')!
      .parentElement!.parentElement!;
    expect(
      within(table).getByRole('columnheader', { name: 'Tier' })
    ).toBeTruthy();
    await userEvent.click(
      screen.getByRole('button', { name: /All scenarios/ })
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Manage' })[3]);
    expect(await screen.findByText('Second API Policy')).toBeTruthy();
    expect(screen.queryByText('Current API Policy')).toBeNull();
    expect(policy).toHaveBeenLastCalledWith('SC-104');
  } finally {
    policy.mockRestore();
  }
});

it('retries a failed current policy request without using local schedules as a fallback', async () => {
  const policy = jest
    .spyOn(feeEngineService, 'getCurrentFeePolicy')
    .mockRejectedValueOnce(new Error('Failed'))
    .mockResolvedValueOnce(currentFeePolicy);
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-102');
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Current API Policy')).toBeTruthy();
    expect(policy).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('No policy assigned.')).toBeNull();
  } finally {
    policy.mockRestore();
  }
});

it('shows no assigned policy and disables testing when the API returns null', async () => {
  showPage('/reports/fee-engine-setting?scenario=SC-102');
  expect(await screen.findByText('No policy assigned.')).toBeTruthy();
  expect(
    screen
      .getByRole('button', { name: 'Test Current Scenario' })
      .hasAttribute('disabled')
  ).toBe(true);
});

it('does not display a current policy returned for a different currency', async () => {
  const query = jest
    .spyOn(feeEngineService, 'getCurrentFeePolicy')
    .mockResolvedValueOnce(currentFeePolicy);
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-101');
    expect(await screen.findByText('Load failed')).toBeTruthy();
    expect(screen.queryByText('Current API Policy')).toBeNull();
    expect(
      screen
        .getByRole('button', { name: 'Test Current Scenario' })
        .hasAttribute('disabled')
    ).toBe(true);
  } finally {
    query.mockRestore();
  }
});

it('displays API schedule statuses, filters policy names, and opens the returned schedule metadata', async () => {
  const states = ['Previous', 'Previous', 'Current', 'Future'] as const;
  const data = {
    policySchedules: feePolicyScheduleResponse.policySchedules.map(
      (row, index) => ({
        id: row.policyScheduleId,
        scenarioId: 'SC-101',
        policyId: row.feePolicyId,
        policyName: row.feePolicyName,
        startAt: new Date(row.startAt * 1000).toISOString(),
        status: states[index]
      })
    ),
    total: 4,
    totalPages: 1
  };
  const query = jest
    .spyOn(feeEngineService, 'getFeePolicyScheduleList')
    .mockResolvedValue(data);
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-101');
    await screen.findByRole('button', { name: 'PERSON_TO_PERSON 4' });
    const section = screen.getByRole('heading', {
      name: 'Policy Schedules'
    }).parentElement!;
    expect(
      within(section).queryByRole('button', { name: 'PERSON_TO_PERSON 2' })
    ).toBeNull();
    expect(
      within(section).getByRole('button', { name: 'Request Removal' })
    ).toBeTruthy();
    fireEvent.change(
      within(section).getByLabelText('Search policy name or ID'),
      { target: { value: 'PERSON_TO_PERSON 4' } }
    );
    expect(
      within(section).queryByRole('button', { name: 'PERSON_TO_PERSON 3' })
    ).toBeNull();
    await userEvent.click(
      within(section).getByRole('button', { name: 'PERSON_TO_PERSON 4' })
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('PERSON_TO_PERSON 4')).toBeTruthy();
    expect(within(dialog).getByText(/915566385822699520/)).toBeTruthy();
    expect(query).toHaveBeenLastCalledWith('SC-101');
  } finally {
    query.mockRestore();
  }
});

it('retries failed schedule loading and shows the empty list returned by the API', async () => {
  const query = jest
    .spyOn(feeEngineService, 'getFeePolicyScheduleList')
    .mockRejectedValueOnce(new Error('Failed'))
    .mockResolvedValueOnce({ policySchedules: [], total: 0, totalPages: 0 });
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-101');
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('No matching policy schedules.')
    ).toBeTruthy();
    expect(query).toHaveBeenCalledTimes(2);
  } finally {
    query.mockRestore();
  }
});

it('maps the supplied current-policy response into reference tier columns and scenario testing', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  const post = scenarioPost();
  post.mockClear().mockResolvedValueOnce({
    data: {
      feeCalculationResultData: {
        totalFeeAmount: '20.00',
        feeCurrency: 'MMK',
        feeSplits: {
          HUB: { amount: '0.00', currency: 'MMK' },
          PAYEE_FSP: { amount: '18.00', currency: 'MMK' },
          PAYER_FSP: { amount: '2.00', currency: 'MMK' }
        }
      }
    }
  });
  get.mockImplementation(async (uri) => ({
    data:
      uri === '/secured/catalyst/getCurrentFeePolicy'
        ? currentFeePolicyResponse
        : uri === '/secured/catalyst/getFeePolicyScheduleList'
          ? { policySchedules: [], total: 0, totalPages: 0 }
          : {
              scenarios: [
                {
                  id: '915564747166846976',
                  name: 'PERSON_TO_PERSON',
                  currency: 'MMK',
                  active: true
                }
              ],
              total: 1,
              totalPages: 1
            }
  }));
  try {
    showPage('/reports/fee-engine-setting?scenario=915564747166846976');
    await screen.findByText('PERSON_TO_PERSON 4');
    const section = screen.getByRole('heading', { name: 'Current Policy' })
      .parentElement!.parentElement!;
    const rows = within(within(section).getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(3);
    const first = within(rows[1]).getAllByRole('cell');
    const second = within(rows[2]).getAllByRole('cell');
    expect(first[1].textContent).toMatch(/0.00.*99.99.*MMK/);
    expect(second[1].textContent).toMatch(/100.00.*and above.*MMK/);
    expect(first[2].textContent).toContain('10%');
    expect(second[2].textContent).toContain('20%');
    expect(first[3].textContent).toBe('—');
    expect(first[4].textContent).toContain('90%');
    expect(first[5].textContent).toContain('10%');
    expect(first[5].textContent).toContain('Remainder');
    expect(get).toHaveBeenCalledWith('/secured/catalyst/getCurrentFeePolicy', {
      params: { scenarioId: '915564747166846976' }
    });
    await userEvent.click(
      within(section).getByRole('button', { name: 'Test Current Scenario' })
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('PERSON_TO_PERSON · MMK')).toBeTruthy();
    expect(within(dialog).queryByRole('table')).toBeNull();
    expect(within(dialog).queryByText('Test Policy')).toBeNull();
    expect(
      within(dialog).getByRole('button', { name: 'Close', exact: true })
    ).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/Transfer amount/), {
      target: { value: '100' }
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Calculate' })
    );
    expect(
      await within(dialog).findByText('Total Fee: 20.00 MMK')
    ).toBeTruthy();
    expect(post).toHaveBeenLastCalledWith('/secured/catalyst/calculateFee', {
      amount: '100',
      currency: 'MMK',
      scenario: 'PERSON_TO_PERSON'
    });
    expect(within(dialog).getByText('Hub: 0.00 MMK')).toBeTruthy();
  } finally {
    get.mockImplementation(original!);
  }
});

it('confirms scenario deactivation with the selected payload, prevents duplicate clicks and permits retry', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  const post = scenarioPost();
  let fail!: (reason: unknown) => void;
  post
    .mockClear()
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        })
    )
    .mockResolvedValueOnce({ data: {} });
  get.mockImplementation(async (uri) => ({
    data:
      uri === '/secured/catalyst/getFeeScenarioList'
        ? {
            scenarios: [
              {
                id: '917177295533522944',
                name: 'PERSON_TO_TESTING',
                currency: 'MMK',
                active: true
              }
            ],
            total: 1,
            totalPages: 1
          }
        : uri === '/secured/catalyst/getCurrentFeePolicy'
          ? null
          : { policySchedules: [], total: 0, totalPages: 0 }
  }));
  try {
    showPage('/reports/fee-engine-setting?scenario=917177295533522944');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Request Disable' })
    );
    let dialog = screen.getByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' })
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Request Disable' })
    );
    dialog = screen.getByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    fireEvent.keyDown(confirm, { key: 'Enter', code: 'Enter' });
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioDeactivationApproval',
      {
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      }
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await act(async () =>
      fail({ default_error_message: 'Deactivation request failed.' })
    );
    expect(
      await screen.findAllByText('Deactivation request failed.')
    ).toBeTruthy();
    await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false));
    await userEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(post).toHaveBeenCalledTimes(2);
    expect(
      await screen.findAllByText(
        'Scenario deactivation request submitted for approval.'
      )
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Request Disable' })
    ).toBeTruthy();
  } finally {
    get.mockImplementation(original!);
  }
});

it('filters enabled and disabled scenarios locally from one unfiltered API call', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  get.mockClear().mockImplementation(async () => {
    return {
      data: {
        scenarios: [
          {
            id: 'ENABLED-ID',
            name: 'Enabled scenario',
            currency: 'MMK',
            active: true
          },
          {
            id: 'DISABLED-ID',
            name: 'Disabled scenario',
            currency: 'MMK',
            active: false
          }
        ],
        total: 2,
        totalPages: 1
      }
    };
  });
  try {
    showPage();
    await screen.findByText('Enabled scenario');
    expect(screen.getByText('Disabled scenario')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0]?.[0]).toBe('/secured/catalyst/getFeeScenarioList');
    await userEvent.click(screen.getAllByRole('combobox')[1]);
    expect(
      screen.getAllByRole('option').map((option) => option.textContent)
    ).toEqual(['All', 'Enabled', 'Disabled']);
    await userEvent.click(
      screen.getByRole('option', { name: 'Disabled', exact: true })
    );
    expect(await screen.findByText('Disabled scenario')).toBeTruthy();
    expect(screen.queryByText('Enabled scenario')).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getAllByRole('combobox')[1]);
    await userEvent.click(
      screen.getByRole('option', { name: 'Enabled', exact: true })
    );
    expect(await screen.findByText('Enabled scenario')).toBeTruthy();
    expect(screen.queryByText('Disabled scenario')).toBeNull();
    await userEvent.click(screen.getAllByRole('combobox')[1]);
    await userEvent.click(
      screen.getByRole('option', { name: 'All', exact: true })
    );
    expect(await screen.findByText('Enabled scenario')).toBeTruthy();
    expect(screen.getByText('Disabled scenario')).toBeTruthy();
    expect(get).toHaveBeenCalledTimes(1);
  } finally {
    get.mockImplementation(original!);
  }
});

it('retries the unfiltered scenario list without adding query parameters', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  let failed = false;
  get.mockClear().mockImplementation(async () => {
    if (!failed) {
      failed = true;
      throw { error_code: 'FAILED' };
    }
    return {
      data: {
        scenarios: [
          {
            id: 'DISABLED-ID',
            name: 'Disabled scenario',
            currency: 'MMK',
            active: false
          }
        ],
        total: 1,
        totalPages: 1
      }
    };
  });
  try {
    showPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Disabled scenario')).toBeTruthy();
    expect(get.mock.calls.at(-1)?.[0]).toBe(
      '/secured/catalyst/getFeeScenarioList'
    );
  } finally {
    get.mockImplementation(original!);
  }
});

it('requests real Enable approval from a disabled scenario with duplicate protection and retry', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, params: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  let fail!: (reason: unknown) => void;
  const post = scenarioPost()
    .mockReset()
    .mockResolvedValue({ data: {} })
    .mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        })
    );
  get.mockImplementation(async (uri) => ({
    data:
      uri === '/secured/catalyst/getFeeScenarioList'
        ? {
            scenarios: [
              {
                id: '917177295533522944',
                name: 'PERSON_TO_TESTING',
                currency: 'MMK',
                active: false
              }
            ],
            total: 1,
            totalPages: 1
          }
        : uri === '/secured/catalyst/getCurrentFeePolicy'
          ? null
          : { policySchedules: [], total: 0, totalPages: 0 }
  }));
  try {
    showPage();
    await screen.findByRole('button', { name: 'Manage' });
    await userEvent.click(screen.getAllByRole('combobox')[1]);
    await userEvent.click(
      screen.getByRole('option', { name: 'Disabled', exact: true })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Manage' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Request Enable' })
    );
    const dialog = screen.getByRole('alertdialog');
    expect(post).not.toHaveBeenCalled();
    const confirm = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    fireEvent.keyDown(confirm, { key: 'Enter', code: 'Enter' });
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenLastCalledWith(
      '/secured/catalyst/requestScenarioActivationApproval',
      {
        scenarioId: '917177295533522944',
        scenarioName: 'PERSON_TO_TESTING',
        currency: 'MMK'
      }
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await act(async () =>
      fail({ default_error_message: 'Activation request failed.' })
    );
    expect(
      await screen.findAllByText('Activation request failed.')
    ).toBeTruthy();
    await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false));
    await userEvent.click(confirm);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(post).toHaveBeenCalledTimes(2);
    expect(
      await screen.findAllByText(
        'Scenario activation request submitted for approval.'
      )
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Request Enable' })).toBeTruthy();
  } finally {
    get.mockImplementation(original!);
  }
});

it('loads selected policy rules before Next and populates editable copied tiers', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  let finish!: (value: unknown) => void;
  get.mockClear().mockImplementation((uri, options) =>
    uri === '/secured/catalyst/getFeePolicyList'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : original!(uri, options)
  );
  let finishPolicy!: (
    value: import('@typescript/services/fee-engine').IFeePolicy
  ) => void;
  const selectedPolicy = jest
    .spyOn(feeEngineService, 'templatizeFeePolicy')
    .mockImplementation(
      () =>
        new Promise((resolve) => {
          finishPolicy = resolve;
        })
    );
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-102');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
    );
    expect(
      get.mock.calls.some(
        ([uri]) => uri === '/secured/catalyst/getFeePolicyList'
      )
    ).toBe(false);
    await userEvent.click(
      screen.getByRole('button', { name: 'Create from Existing Policy' })
    );
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')
    ).toBe(true);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/secured/catalyst/getFeePolicyList', {
        params: { currency: 'USD' }
      })
    );
    await act(async () =>
      finish({
        data: [
          ...feePolicyListResponse.map((policy) => ({
            ...policy,
            transactionCurrency: 'USD'
          })),
          {
            id: 'FOREIGN',
            name: 'Foreign MMK policy',
            transactionCurrency: 'MMK'
          }
        ]
      })
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox').hasAttribute('disabled')).toBe(false)
    );
    await userEvent.type(screen.getByRole('combobox'), '915566160282390528');
    expect(screen.getAllByRole('option')).toHaveLength(1);
    await userEvent.click(
      screen.getByRole('option', {
        name: 'PERSON_TO_PERSON 3 · 915566160282390528'
      })
    );
    expect(screen.getByText('915566160282390528 · USD')).toBeTruthy();
    expect(
      (screen.getByLabelText(/New policy name/) as HTMLInputElement).value
    ).toBe('PERSON_TO_PERSON 3 (copy)');
    fireEvent.change(screen.getByLabelText(/New policy name/), {
      target: { value: 'New copied policy' }
    });
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
      'disabled',
      true
    );
    await waitFor(() =>
      expect(selectedPolicy).toHaveBeenCalledWith('915566160282390528')
    );
    await act(async () =>
      finishPolicy({
        ...currentFeePolicy,
        id: '915566160282390528',
        name: 'PERSON_TO_PERSON 3',
        tiers: [
          {
            ...currentFeePolicy.tiers[0],
            min: '0',
            type: 'PERCENTAGE',
            value: '10'
          },
          {
            ...currentFeePolicy.tiers[0],
            min: '100',
            type: 'PERCENTAGE',
            value: '20'
          }
        ]
      })
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
        'disabled',
        false
      )
    );
    expect(
      (screen.getByLabelText(/New policy name/) as HTMLInputElement).value
    ).toBe('New copied policy');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      screen.getByRole('heading', { name: 'Fee tiers and distribution' })
    ).toBeTruthy();
    expect(
      screen
        .getAllByLabelText(/Minimum amount included/)
        .map((input) => (input as HTMLInputElement).value)
    ).toEqual(['0', '100']);
    expect(
      screen
        .getAllByLabelText(/Fee value/)
        .map((input) => (input as HTMLInputElement).value)
    ).toEqual(['10', '20']);
    expect(feePolicyListResponse[1].name).toBe('PERSON_TO_PERSON 3');
  } finally {
    get.mockImplementation(original!);
    selectedPolicy.mockRestore();
  }
});

it('retries a failed source-policy list and keeps empty results unavailable for copying', async () => {
  const get = jest
    .requireMock<{
      default: () => {
        axios: {
          get: ReturnType<
            typeof jest.fn<(uri: string, options: unknown) => Promise<unknown>>
          >;
        };
      };
    }>('@helpers/api')
    .default().axios.get;
  const original = get.getMockImplementation();
  let failed = false;
  get.mockImplementation(async (uri, options) => {
    if (uri !== '/secured/catalyst/getFeePolicyList')
      return original!(uri, options);
    if (!failed) {
      failed = true;
      throw { error_code: 'FAILED' };
    }
    return { data: [] };
  });
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-102');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Create from Existing Policy' })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No data found')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')
    ).toBe(true);
    await userEvent.click(
      screen.getByRole('button', { name: 'Create New Policy' })
    );
    expect(
      screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')
    ).toBe(false);
  } finally {
    get.mockImplementation(original!);
  }
});

it('retries selected rules, ignores an older selection and shows assignment read-only', async () => {
  const list = jest
    .spyOn(feeEngineService, 'getFeePolicyList')
    .mockResolvedValue([
      { id: 'POLICY-A', name: 'Policy A', transactionCurrency: 'USD' },
      { id: 'POLICY-B', name: 'Policy B', transactionCurrency: 'USD' }
    ]);
  let finishFirst!: (
    value: import('@typescript/services/fee-engine').IFeePolicy
  ) => void;
  let secondAttempts = 0;
  const details = jest
    .spyOn(feeEngineService, 'templatizeFeePolicy')
    .mockImplementation(async (id) => {
      if (id === 'POLICY-A')
        return new Promise((resolve) => {
          finishFirst = resolve;
        });
      if (secondAttempts++ === 0) throw new Error('Failed');
      return {
        ...currentFeePolicy,
        id: 'POLICY-B',
        name: 'Policy B',
        tiers: [{ ...currentFeePolicy.tiers[0], min: '0', value: '7.5' }]
      };
    });
  try {
    showPage('/reports/fee-engine-setting?scenario=SC-102');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Create / Assign Fee Policy' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Assign Existing Policy' })
    );
    await waitFor(() =>
      expect(screen.getByRole('combobox')).toHaveProperty('disabled', false)
    );
    await userEvent.type(screen.getByRole('combobox'), 'Policy A');
    await userEvent.click(
      await screen.findByRole('option', { name: 'Policy A · POLICY-A' })
    );
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
      'disabled',
      true
    );
    await userEvent.type(screen.getByRole('combobox'), 'Policy B');
    await userEvent.click(
      await screen.findByRole('option', { name: 'Policy B · POLICY-B' })
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty(
        'disabled',
        false
      )
    );
    await act(async () =>
      finishFirst({ ...currentFeePolicy, id: 'POLICY-A', name: 'Policy A' })
    );
    expect(screen.getByText('POLICY-B · USD')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('7.5 USD')).toBeTruthy();
    expect(screen.queryByLabelText(/Minimum amount included/)).toBeNull();
    expect(screen.queryByLabelText(/New policy name/)).toBeNull();
    expect(details.mock.calls.map(([id]) => id)).toEqual([
      'POLICY-A',
      'POLICY-B',
      'POLICY-B'
    ]);
  } finally {
    list.mockRestore();
    details.mockRestore();
  }
});
