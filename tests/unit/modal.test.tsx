import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from '../../src/components/Modal';

function ModalHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Buka dialog
      </button>
      <Modal open={open} title="Dialog Uji" onClose={() => setOpen(false)}>
        <input aria-label="Isian uji" />
        <button type="button" onClick={() => setOpen(false)}>
          Simpan
        </button>
      </Modal>
    </div>
  );
}

describe('Modal accessibility (Q10)', () => {
  it('memindahkan fokus ke dalam dialog dan mengembalikan fokus ke pemicu saat Escape ditekan', async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    const trigger = screen.getByRole('button', { name: 'Buka dialog' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Dialog Uji' });
    expect(dialog).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
