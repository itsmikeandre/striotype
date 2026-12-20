// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Studio from '../../src/components/editor/Studio';

describe('Studio', () => {
  // Unique across tests, because revocation is delayed and may land in a later one.
  let serial = 0;
  const created: string[] = [];
  const revoked: string[] = [];

  beforeEach(() => {
    created.length = 0;
    revoked.length = 0;
    // jsdom has no object URLs.
    URL.createObjectURL = vi.fn(() => {
      const url = `blob:${String(serial++)}`;
      created.push(url);
      return url;
    });
    URL.revokeObjectURL = vi.fn((url: string) => {
      revoked.push(url);
    });
  });
  afterEach(cleanup);

  it('turns off printing and downloads as soon as data is invalid', async () => {
    const user = userEvent.setup();
    render(<Studio />);
    const download = screen.getByRole<HTMLButtonElement>('button', { name: 'Download' });
    const print = screen.getByRole<HTMLButtonElement>('button', { name: 'Print' });
    expect([download.disabled, print.disabled]).toEqual([false, false]);

    await user.type(screen.getByRole('textbox', { name: 'Barcode data' }), 'é');
    expect([download.disabled, print.disabled]).toEqual([true, true]);
    expect(screen.getByRole('button', { name: /needs attention/ })).toBeTruthy();
  });

  it('shows only the settings a format supports', () => {
    render(<Studio />);
    const choose = (value: string) =>
      fireEvent.change(screen.getByRole('combobox', { name: 'Format' }), { target: { value } });
    expect(screen.queryByText('Magnification')).toBeNull();
    expect(screen.queryByText('Check character')).toBeNull();

    choose('code39');
    expect(screen.getByText('Check character')).toBeTruthy();

    choose('ean13');
    expect(screen.getByText('Magnification')).toBeTruthy();
    expect(screen.queryByText('Text size')).toBeNull();

    choose('qrcode');
    expect(screen.getByText('Error correction')).toBeTruthy();
    expect(screen.queryByText('Bar height')).toBeNull();
    expect(screen.queryByText('Readable text')).toBeNull();
  });

  it('revokes every preview URL it creates', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Studio />);
    await user.type(screen.getByRole('textbox', { name: 'Barcode data' }), 'ABC');
    unmount();
    expect(created.length).toBeGreaterThan(1);
    await vi.waitFor(
      () => {
        expect(created.filter((url) => !revoked.includes(url))).toEqual([]);
      },
      { timeout: 3000 },
    );
  });
});
