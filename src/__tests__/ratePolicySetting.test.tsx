// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
import { type ComponentProps } from 'react';
import { ChakraProvider } from '@chakra-ui/react';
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
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import '@locales';
import theme from '@theme';
import { formatEpochToTZ } from '@helpers/dateHelper';
import { hasActionPermission } from '@helpers/permissions';
import * as ratePolicyService from '@services/catalyst-options';
import RatePolicySetting from '../pages/RatePolicySetting';
import { type RatePolicyChange } from '@typescript/services/rate-policy';
import { createRatePolicySampleData } from '../pages/RatePolicySetting/development-data';

jest.mock('@helpers/permissions', () => ({
  hasActionPermission: jest.fn(() => true)
}));
const fixture = createRatePolicySampleData();
const requestApproval = jest.fn<(change: RatePolicyChange) => Promise<void>>();
const currencyApi = jest.spyOn(ratePolicyService, 'getCurrencyList');
const roundingApi = jest.spyOn(ratePolicyService, 'getRoundingTypeList');
beforeEach(() => {
  requestApproval.mockReset().mockResolvedValue(undefined);
  jest.mocked(hasActionPermission).mockReturnValue(true);
  currencyApi.mockReset().mockResolvedValue(['EUR', 'USD', 'JPY', 'GNF']);
  roundingApi
    .mockReset()
    .mockResolvedValue(['DOWN', 'UP', 'HALF_UP', 'HALF_DOWN']);
});

jest.mock('react-redux', () => ({
  useSelector: () => ({ value: 'Asia/Rangoon', label: 'Myanmar' })
}));
jest.mock('@store/hooks', () => ({
  useGetUserState: () => ({ data: { name: 'Preview admin' } })
}));
// Date/time and timezone widgets are shared components; exercise form wiring here.
jest.mock('@components/interface/CustomDateTimePicker', () => ({
  CustomDateTimePicker: ({
    value,
    onChange
  }: {
    value: string;
    onChange: (event: unknown) => void;
  }) => (
    <input
      aria-label="Effective date and time"
      value={value}
      onChange={onChange}
    />
  )
}));
jest.mock('@components/interface/TimezoneSelect', () => ({
  __esModule: true,
  default: ({
    value,
    onChange
  }: {
    value: string;
    onChange: (option: { value: string }) => void;
  }) => (
    <input
      aria-label="Scheduling timezone"
      value={value}
      onChange={(event) => onChange({ value: event.target.value })}
    />
  )
}));

const showPage = (
  path = '/reports/rate-policy-setting',
  props: ComponentProps<typeof RatePolicySetting> = {}
) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  const page = (overrides: ComponentProps<typeof RatePolicySetting>) => (
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <ChakraProvider theme={theme}>
          <RatePolicySetting
            data={fixture}
            dataUpdatedAt={Date.now()}
            onRefresh={async () => {}}
            onRequestApproval={requestApproval}
            {...overrides}
          />
        </ChakraProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
  const result = render(page(props));
  return {
    ...result,
    setPageProps: (overrides: ComponentProps<typeof RatePolicySetting>) =>
      result.rerender(page({ ...props, ...overrides }))
  };
};

const openCreateDialog = async () => {
  const button = await screen.findByRole('button', {
    name: 'Create Rate Policy'
  });
  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false));
  await userEvent.click(button);
  return screen.getByRole('dialog');
};

describe('Rate Policy Setting UI', () => {
  it('lets users browse the sample pairs and preview scheduling without submitting a request', async () => {
    showPage(undefined, {
      isSample: true,
      onRequestApproval: undefined,
      onRefresh: undefined
    });
    expect(screen.getByText('Sample data for layout review.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Manage' })).toHaveLength(3);
    const row = screen.getByText('USDGNF').closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Manage' }));
    expect(screen.getByRole('heading', { name: 'USDGNF' })).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Pair Schedule History' })
    ).toBeTruthy();
    const roundingPolicy = screen.getByText('USDGNF_UP').closest('tr')!;
    await userEvent.click(
      within(roundingPolicy).getByRole('button', { name: 'Schedule Rate' })
    );
    const dialog = screen.getByRole('dialog', {
      name: 'Schedule Updated Rate'
    });
    const rateInput = within(dialog).getByLabelText(/Updated rate/);
    await userEvent.type(rateInput, '8650');
    expect((rateInput as HTMLInputElement).value).toBe('8650');
    const submit = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    expect(submit.hasAttribute('disabled')).toBe(true);
    await userEvent.click(submit);
    expect(requestApproval).not.toHaveBeenCalled();
  });

  it('shows the Create Rate Policy button disabled without a backend connection', async () => {
    showPage(undefined, {
      data: undefined,
      onRequestApproval: undefined,
      onRefresh: undefined
    });
    const table = screen.getByRole('table');
    expect(
      within(table).getByText(
        'Rate policy data is unavailable until the service is connected.'
      )
    ).toBeTruthy();
    expect(within(table).queryByText('USDGNF')).toBeNull();
    const create = screen.getByRole('button', { name: 'Create Rate Policy' });
    expect(create.hasAttribute('disabled')).toBe(true);
    await userEvent.click(create);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(requestApproval).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('keeps the list table visible while loading and retries an initial fetch failure', async () => {
    const reload = jest.fn(async () => {
      view.setPageProps({ data: fixture, error: null, isLoading: false });
    });
    const view = showPage(undefined, {
      data: undefined,
      isLoading: true,
      onRefresh: reload
    });
    const table = screen.getByRole('table');
    expect(table.getAttribute('aria-busy')).toBe('true');
    expect(within(table).getByText('Loading rate pairs...')).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Create Rate Policy' })
        .hasAttribute('disabled')
    ).toBe(true);

    view.setPageProps({
      isLoading: false,
      error: {
        error_code: 'LOAD_FAILED',
        default_error_message: 'Rate pairs unavailable',
        description: 'Rate pairs unavailable'
      }
    });
    const retry = await within(table).findByRole('button', { name: 'Retry' });
    expect(within(table).queryByText('No matching rate pairs.')).toBeNull();
    await userEvent.click(retry);
    expect(await within(table).findByText('USDGNF')).toBeTruthy();
    expect(table.getAttribute('aria-busy')).toBe('false');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('hides approval request controls without CreateApprovalRequest permission', async () => {
    jest.mocked(hasActionPermission).mockReturnValue(false);
    showPage('/reports/rate-policy-setting?pair=USDGNF');

    await screen.findByText('USDGNF');
    expect(
      screen.queryByRole('button', { name: 'Create Rate Policy' })
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Request Disable' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Schedule Rate' })).toBeNull();
  });

  it('hides Create Rate Policy on the list without request permission', () => {
    jest.mocked(hasActionPermission).mockReturnValue(false);
    showPage();
    expect(
      screen.queryByRole('button', { name: 'Create Rate Policy' })
    ).toBeNull();
  });

  it('keeps fetched rate policies read-only if submitting approvals is unavailable', async () => {
    showPage('/reports/rate-policy-setting?pair=USDGNF', {
      onRequestApproval: undefined
    });
    expect(await screen.findByRole('heading', { name: 'USDGNF' })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Request Disable' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Schedule Rate' })).toBeNull();
  });

  it('filters pairs by policy ID and shows an empty result for an unknown pair', async () => {
    showPage();
    const search = await screen.findByLabelText(
      'Search pair, policy name or ID'
    );
    expect(
      await screen.findByRole('combobox', { name: 'Currency pair' })
    ).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Status' })).toBeTruthy();
    expect(
      screen.getAllByRole('columnheader').map((header) => header.textContent)
    ).toEqual([
      'Currency pair',
      'Status',
      'Current policy',
      'Current rate',
      'Next policy',
      'Next rate',
      'Next effective at',
      'Action'
    ]);
    expect(
      screen.queryByRole('button', { name: /Pending requests/i })
    ).toBeNull();
    fireEvent.change(search, { target: { value: 'RP-1004' } });
    expect(screen.getAllByRole('button', { name: 'Manage' })).toHaveLength(1);
    expect(screen.getByText('USDGNF')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'not-a-pair' } });
    expect(screen.getByText('No matching rate pairs.')).toBeTruthy();
  });

  it('shows the pair detail and refreshes the current policy card', async () => {
    showPage();
    await screen.findByRole('heading', { name: 'Rate Policies Setting' });
    const row = (await screen.findByText('USDGNF')).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Manage' }));

    await screen.findByRole('heading', { name: 'USDGNF' });
    expect(
      screen.queryByRole('button', { name: 'Create Rate Policy' })
    ).toBeNull();
    const currentPolicy = screen.getByRole('heading', {
      name: 'Current policy'
    });
    const refresh = within(currentPolicy.parentElement!).getByRole('button', {
      name: 'Refresh current and next scheduled rates'
    });
    expect(
      within(currentPolicy.parentElement!).getByRole('status').textContent
    ).toMatch(
      /Last Updated at \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} [AP]M Myanmar/
    );
    await userEvent.click(refresh);
    expect(await screen.findAllByText('Data refreshed')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'Rate pairs' }));
    expect(
      await screen.findByRole('button', { name: 'Create Rate Policy' })
    ).toBeTruthy();
  });

  it('prevents duplicate creation, generates a policy name, and delegates submission to the connected service', async () => {
    const user = userEvent;
    showPage();
    const dialog = await openCreateDialog();
    const submit = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    expect(submit.hasAttribute('disabled')).toBe(true);
    expect(
      await within(dialog).findByText(/A policy already exists/)
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        within(dialog)
          .getAllByRole('combobox')
          .filter((element) => !element.hasAttribute('disabled'))
      ).toHaveLength(3)
    );
    await user.type(within(dialog).getAllByRole('combobox')[1], 'EUR');
    await user.click(screen.getByRole('option', { name: 'EUR' }));
    expect(
      (
        within(dialog).getByLabelText(
          'Policy name (generated automatically)'
        ) as HTMLInputElement
      ).value
    ).toBe('USDEUR_HALF_DOWN');
    await waitFor(() => expect(submit.hasAttribute('disabled')).toBe(false));
    await user.click(submit);
    expect(
      await screen.findAllByText('Rate policy request submitted for approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(requestApproval).toHaveBeenCalledWith({
      action: 'CREATE_POLICY',
      data: {
        sourceCurrency: 'USD',
        targetCurrency: 'EUR',
        rounding: 'HALF_DOWN'
      }
    });
  });

  it('validates a scheduled rate and submits a pending rate without replacing the current one', async () => {
    const user = userEvent;
    showPage('/reports/rate-policy-setting?pair=EURUSD');
    await user.click(
      (await screen.findAllByRole('button', { name: 'Schedule Rate' }))[0]
    );
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Updated rate/), '0');
    await user.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );
    expect(
      await within(dialog).findByText(
        'Enter a positive decimal rate greater than zero.'
      )
    ).toBeTruthy();
    await user.clear(within(dialog).getByLabelText(/Updated rate/));
    await user.type(
      within(dialog).getByLabelText(/Updated rate/),
      '1.1000000000001'
    );
    fireEvent.change(within(dialog).getByLabelText('Effective date and time'), {
      target: { value: '2099-12-01T18:30:00' }
    });
    await user.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );
    expect(
      await screen.findAllByText('Rate policy request submitted for approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(requestApproval).toHaveBeenCalledWith({
      action: 'SCHEDULE_RATE',
      data: {
        ratePolicyId: 'RP-2001',
        rate: '1.1000000000001',
        startAt: '2099-12-01T12:00:00.000Z',
        schedulingTimezone: 'Asia/Rangoon'
      }
    });
    expect(
      screen.getByText('Rate: 1.0850 · Rounding approach: HALF_UP')
    ).toBeTruthy();
  });

  it('submits a status request without updating the pair locally', async () => {
    const user = userEvent;
    showPage('/reports/rate-policy-setting?pair=USDGNF');
    await user.click(
      await screen.findByRole('button', { name: 'Request Disable' })
    );
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Request for Approval'
      })
    );
    expect(
      await screen.findAllByText('Rate policy request submitted for approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(requestApproval).toHaveBeenCalledWith({
      action: 'SET_PAIR_STATUS',
      data: { ratePair: 'USDGNF', enabled: false }
    });
    expect(screen.getByText('Enabled')).toBeTruthy();
  });

  it('keeps the request dialog open when the connected service rejects a request', async () => {
    requestApproval.mockRejectedValueOnce(new Error('ui.rp_request_failed'));
    showPage('/reports/rate-policy-setting?pair=USDGNF');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Request Disable' })
    );
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Request for Approval' })
    );
    expect(
      await screen.findAllByText(
        'Could not save the request. Please try again.'
      )
    ).toBeTruthy();
    expect(screen.getByRole('alertdialog')).toBe(dialog);
    expect(
      screen.queryByText('Rate policy request submitted for approval.')
    ).toBeNull();
  });
});

it('sends one status request for rapid clicks and keeps confirmation open while pending', async () => {
  let finish!: () => void;
  const barrier = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const request = requestApproval.mockReturnValueOnce(barrier);
  try {
    showPage('/reports/rate-policy-setting?pair=GNFUSD');
    await userEvent.click(
      await screen.findByRole('button', { name: /Request Enable/i })
    );
    const dialog = screen.getByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    act(() => {
      confirm.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      confirm.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      within(dialog).getByRole('button', { name: 'Cancel' }).click();
    });
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape' });
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(
      await screen.findAllByText('Rate policy request submitted for approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    finish();
  }
});

it('validates currency selection on change and clears the field error after correction', async () => {
  showPage();
  const dialog = await openCreateDialog();
  await waitFor(() =>
    expect(
      within(dialog)
        .getAllByRole('combobox')
        .filter((element) => !element.hasAttribute('disabled'))
    ).toHaveLength(3)
  );
  const target = within(dialog).getAllByRole('combobox')[1];
  await userEvent.type(target, 'USD');
  expect(dialog.contains(screen.getByRole('listbox'))).toBe(false);
  await userEvent.click(screen.getByRole('option', { name: 'USD' }));
  expect(
    await within(dialog).findByText('Source and target currencies must differ.')
  ).toBeTruthy();
  await userEvent.type(target, 'JPY');
  await userEvent.click(screen.getByRole('option', { name: 'JPY' }));
  await waitFor(() =>
    expect(
      within(dialog).queryByText('Source and target currencies must differ.')
    ).toBeNull()
  );
  expect(
    (
      within(dialog).getByLabelText(
        'Policy name (generated automatically)'
      ) as HTMLInputElement
    ).value
  ).toBe('USDJPY_HALF_DOWN');
});

it('revalidates the effective date when its scheduling timezone changes', async () => {
  showPage('/reports/rate-policy-setting?pair=EURUSD');
  await userEvent.click(
    (await screen.findAllByRole('button', { name: 'Schedule Rate' }))[0]
  );
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Updated rate/), {
    target: { value: '1.25' }
  });
  const localTime = new Date(Date.now() + 3600000).toISOString().slice(0, 19);
  fireEvent.change(within(dialog).getByLabelText('Effective date and time'), {
    target: { value: localTime }
  });
  expect(
    await within(dialog).findByText(
      'Choose a valid future effective date and time.'
    )
  ).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText('Scheduling timezone'), {
    target: { value: 'UTC' }
  });
  await waitFor(() =>
    expect(
      within(dialog).queryByText(
        'Choose a valid future effective date and time.'
      )
    ).toBeNull()
  );
});

it('sorts rate schedule history by timestamp in ascending and descending order', async () => {
  showPage('/reports/rate-policy-setting?pair=USDGNF');
  const heading = await screen.findByRole('heading', {
    name: 'Pair Schedule History'
  });
  const section = heading.parentElement!;
  const controls = within(section).getAllByRole('combobox');
  await userEvent.type(controls[0], 'All');
  await userEvent.click(
    within(section).getByRole('option', { name: 'ALL', exact: true })
  );
  const data = fixture;
  const ascending = data.schedules
    .filter((item) => item.ratePair === 'USDGNF' && !item.removed)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
    .map((item) => formatEpochToTZ(Date.parse(item.startAt), 'Asia/Rangoon'));
  const dates = () =>
    within(within(section).getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[3].textContent);
  expect(dates()).toEqual(ascending);
  const dateHeader = within(section).getByRole('columnheader', {
    name: 'Effective date and time'
  });
  expect(dateHeader.getAttribute('aria-sort')).toBe('ascending');
  await userEvent.click(within(dateHeader).getByRole('button'));
  expect(dateHeader.getAttribute('aria-sort')).toBe('descending');
  expect(dates()).toEqual([...ascending].reverse());
  expect(
    within(controls[2].closest('[role="group"]')!).getByText('Newest first')
  ).toBeTruthy();
  await userEvent.click(within(dateHeader).getByRole('button'));
  expect(dates()).toEqual(ascending);
  await userEvent.type(controls[2], 'Newest');
  await userEvent.click(
    within(section).getByRole('option', { name: 'Newest first' })
  );
  expect(dates()).toEqual([...ascending].reverse());
  expect(dateHeader.getAttribute('aria-sort')).toBe('descending');
  await userEvent.type(controls[2], 'Oldest');
  await userEvent.click(
    within(section).getByRole('option', { name: 'Oldest first' })
  );
  expect(dates()).toEqual(ascending);
});

it('blocks creation after a currency API error and retries with only the returned choices', async () => {
  currencyApi
    .mockRejectedValueOnce(new Error('Currency service unavailable'))
    .mockResolvedValueOnce(['USD', 'AUD']);
  showPage();
  const dialog = await openCreateDialog();
  expect(await within(dialog).findByText('Load failed')).toBeTruthy();
  const save = within(dialog).getByRole('button', {
    name: 'Request for Approval'
  });
  expect(save.hasAttribute('disabled')).toBe(true);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(within(dialog).queryByText('Load failed')).toBeNull()
  );
  expect(within(dialog).queryByText('GNF')).toBeNull();
  await waitFor(() =>
    expect(
      within(dialog)
        .getAllByRole('combobox')
        .filter((element) => !element.hasAttribute('disabled'))
    ).toHaveLength(3)
  );
  const target = within(dialog).getAllByRole('combobox')[1];
  await userEvent.click(target);
  expect(
    screen.getAllByRole('option').map((option) => option.textContent)
  ).toEqual(['USD', 'AUD']);
  await userEvent.click(screen.getByRole('option', { name: 'AUD' }));
  await userEvent.click(save);
  expect(
    await screen.findAllByText('Rate policy request submitted for approval.')
  ).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(requestApproval).toHaveBeenCalledWith({
    action: 'CREATE_POLICY',
    data: {
      sourceCurrency: 'USD',
      targetCurrency: 'AUD',
      rounding: 'HALF_DOWN'
    }
  });
  expect(currencyApi).toHaveBeenCalledTimes(2);
});

it('keeps rate policy creation disabled when the currency API returns an empty list', async () => {
  currencyApi.mockResolvedValueOnce([]);
  showPage();
  const dialog = await openCreateDialog();
  expect(await within(dialog).findByText('No data found')).toBeTruthy();
  expect(
    within(dialog)
      .getByRole('button', { name: 'Request for Approval' })
      .hasAttribute('disabled')
  ).toBe(true);
  await waitFor(() =>
    expect(
      (
        within(dialog).getByLabelText(
          'Policy name (generated automatically)'
        ) as HTMLInputElement
      ).value
    ).toBe('')
  );
});
