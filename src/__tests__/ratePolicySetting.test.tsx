// SPDX-License-Identifier: Apache-2.0
// Copyright 2024-2026 ThitsaWorks Pte. Ltd.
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
import * as participantService from '@services/participant';
import * as ratePolicyService from '@services/rate-policy';
import RatePolicySetting from '../pages/RatePolicySetting';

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

const showPage = (path = '/reports/rate-policy-setting') => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <ChakraProvider theme={theme}>
          <RatePolicySetting />
        </ChakraProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
};

describe('Rate Policy Setting UI', () => {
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
    expect(
      screen.queryByRole('button', { name: 'Schedule Rate' })
    ).toBeNull();
  });

  it('filters pairs by policy ID and shows an empty result for an unknown pair', async () => {
    showPage();
    const search = await screen.findByLabelText(
      'Search pair, policy name or ID'
    );
    expect(
      screen.queryByRole('button', { name: /Pending requests/i })
    ).toBeNull();
    fireEvent.change(search, { target: { value: 'RP-1004' } });
    expect(screen.getAllByRole('button', { name: 'Manage' })).toHaveLength(1);
    expect(screen.getByText('USDGNF')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'not-a-pair' } });
    expect(screen.getByText('No matching rate pairs.')).toBeTruthy();
  });

  it('prevents duplicate creation, generates a policy name, and queues a local pending request', async () => {
    const user = userEvent;
    showPage();
    await user.click(
      await screen.findByRole('button', { name: 'Create Rate Policy' })
    );
    const dialog = screen.getByRole('dialog');
    const submit = within(dialog).getByRole('button', {
      name: 'Request for Approval'
    });
    expect(submit.hasAttribute('disabled')).toBe(true);
    expect(within(dialog).getByText(/A policy already exists/)).toBeTruthy();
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
      await screen.findAllByText('Preview request saved and awaiting approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await ratePolicyService.getRatePolicyData()).requests.find(
        (item) => item.target === 'USDEUR_HALF_DOWN'
      )
    ).toMatchObject({ status: 'PENDING', requestedBy: 'Preview admin' });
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
      await screen.findAllByText('Preview request saved and awaiting approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      (await ratePolicyService.getRatePolicyData()).requests.find(
        (item) => item.change.action === 'SCHEDULE_RATE'
      )?.change
    ).toMatchObject({
      data: { rate: '1.1000000000001', schedulingTimezone: 'Asia/Rangoon' }
    });
    expect(
      screen.getByText('Rate: 1.0850 · Rounding approach: HALF_UP')
    ).toBeTruthy();
  });

  it('queues a status request and disables a repeated request while retaining enabled status', async () => {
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
      await screen.findAllByText('Preview request saved and awaiting approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(
      screen
        .getByRole('button', { name: 'Status approval pending' })
        .hasAttribute('disabled')
    ).toBe(true);
    expect(screen.getByText('Enabled')).toBeTruthy();
  });
});

it('sends one status request for rapid clicks and keeps confirmation open while pending', async () => {
  let finish!: () => void;
  const barrier = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const original = ratePolicyService.requestRatePolicyChange;
  const request = jest
    .spyOn(ratePolicyService, 'requestRatePolicyChange')
    .mockImplementation(async (...args) => {
      await barrier;
      return original(...args);
    });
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
      await screen.findAllByText('Preview request saved and awaiting approval.')
    ).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(request).toHaveBeenCalledTimes(1);
  } finally {
    finish();
    request.mockRestore();
  }
});

it('validates currency selection on change and clears the field error after correction', async () => {
  showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Rate Policy' })
  );
  const dialog = screen.getByRole('dialog');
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
  const data = await ratePolicyService.getRatePolicyData();
  const ascending = data.schedules
    .filter((item) => item.ratePair === 'USDGNF')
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
  const api = jest.mocked(participantService.getParticipantCurrencyList);
  api
    .mockRejectedValueOnce(new Error('Currency service unavailable'))
    .mockResolvedValueOnce([{ currency: 'USD' }, { currency: 'AUD' }]);
  showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Rate Policy' })
  );
  const dialog = screen.getByRole('dialog');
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
    await screen.findAllByText('Preview request saved and awaiting approval.')
  ).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(
    (await ratePolicyService.getRatePolicyData()).requests.some(
      (item) => item.target === 'USDAUD_HALF_DOWN'
    )
  ).toBe(true);
  expect(api).toHaveBeenCalledTimes(2);
});

it('keeps rate policy creation disabled when the currency API returns an empty list', async () => {
  jest
    .mocked(participantService.getParticipantCurrencyList)
    .mockResolvedValueOnce([]);
  showPage();
  await userEvent.click(
    await screen.findByRole('button', { name: 'Create Rate Policy' })
  );
  const dialog = screen.getByRole('dialog');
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
