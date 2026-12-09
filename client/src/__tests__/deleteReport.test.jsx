import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DeleteReportButton from '../components/DeleteReportButton.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';

const report = { id: 'report-id', title: 'Test wallet', mine: true, status: 'open' };
const dialogPrototype = HTMLDialogElement.prototype;
const originals = ['showModal', 'close'].map((name) => [name, Object.getOwnPropertyDescriptor(dialogPrototype, name)]);

beforeEach(() => {
  document.cookie = 'csrf=testtoken';
  Object.defineProperty(dialogPrototype, 'showModal', { configurable: true, value() { this.open = true; } });
  Object.defineProperty(dialogPrototype, 'close', { configurable: true, value() { this.open = false; } });
});

afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  for (const [name, descriptor] of originals) {
    if (descriptor) Object.defineProperty(dialogPrototype, name, descriptor);
    else delete dialogPrototype[name];
  }
});

function button(item = report, onDeleted = vi.fn()) {
  render(<ToastProvider><DeleteReportButton item={item} onDeleted={onDeleted} /></ToastProvider>);
  return onDeleted;
}

describe('report deletion controls', () => {
  it('hides the delete button from visitors and disables it during recovery', () => {
    button({ ...report, mine: false });
    expect(screen.queryByRole('button', { name: /delete report/i })).not.toBeInTheDocument();
    button({ ...report, status: 'recovering' });
    expect(screen.getByRole('button', { name: /delete report/i })).toBeDisabled();
  });

  it('requires confirmation and sends the authenticated deletion request', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
    const onDeleted = button();
    await userEvent.click(screen.getByRole('button', { name: /delete report test wallet/i }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete this report?' });
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(fetcher).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete report' }));
    expect(await screen.findByText('Report deleted.')).toBeInTheDocument();
    expect(onDeleted).toHaveBeenCalledWith(report.id);
    expect(fetcher).toHaveBeenCalledWith('/api/items/report-id', expect.objectContaining({ method: 'DELETE', credentials: 'include', headers: { 'x-csrf-token': 'testtoken' } }));
  });

  it('shows the recovery conflict and keeps the report in place', async () => {
    const message = 'This report is part of an active recovery and cannot be deleted.';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 409, json: async () => ({ error: message }) });
    const onDeleted = button();
    await userEvent.click(screen.getByRole('button', { name: /delete report test wallet/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete report' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
