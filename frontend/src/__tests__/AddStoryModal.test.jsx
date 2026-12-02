/**
 * AddStoryModal.test.jsx
 * Tests for the AddStoryModal component.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AddStoryModal from '../components/AddStoryModal';

jest.mock('lucide-react', () => ({
  X: (props) => <span {...props} data-testid="close-icon" />,
  Trash2: () => null,
  AlertCircle: () => null,
}));

describe('AddStoryModal', () => {
  const onClose = jest.fn();
  const onCreate = jest.fn(() => Promise.resolve());

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders form fields and default values', () => {
    render(<AddStoryModal onClose={onClose} onCreate={onCreate} />);
    expect(screen.getByText('Add Backlog Story')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Implement Rate Limiting/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Has Blocker/i)).not.toBeChecked();
  });

  test('calls onClose when Cancel is clicked', () => {
    render(<AddStoryModal onClose={onClose} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('prevents submit when title is empty', async () => {
    render(<AddStoryModal onClose={onClose} onCreate={onCreate} />);
    fireEvent.submit(screen.getByRole('button', { name: /create story/i }).closest('form'));
    expect(onCreate).not.toHaveBeenCalled();
  });

  test('calls onCreate with correct payload and then onClose', async () => {
    const user = userEvent.setup();
    render(<AddStoryModal onClose={onClose} onCreate={onCreate} />);

    await user.type(screen.getByPlaceholderText(/Implement Rate Limiting/i), 'Auth Service');

    // change lane to active_sprint (first combobox is Target Lane)
    const [laneSelect] = screen.getAllByRole('combobox');
    await user.selectOptions(laneSelect, 'active_sprint');

    // Check the blocker checkbox
    await user.click(screen.getByLabelText(/Has Blocker/i));

    await user.click(screen.getByRole('button', { name: /create story/i }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledTimes(1);
    });

    const payload = onCreate.mock.calls[0][0];
    expect(payload.title).toBe('Auth Service');
    expect(payload.blockerFlag).toBe(1);
    expect(onClose).toHaveBeenCalled();
  });

  test('shows "Creating..." while submitting', async () => {
    // Make onCreate a slow promise
    const slowCreate = jest.fn(() => new Promise((r) => setTimeout(r, 300)));
    const user = userEvent.setup();
    render(<AddStoryModal onClose={onClose} onCreate={slowCreate} />);

    await user.type(screen.getByPlaceholderText(/Implement Rate Limiting/i), 'Slow Story');
    fireEvent.submit(screen.getByRole('button', { name: /create story/i }).closest('form'));

    expect(await screen.findByText('Creating...')).toBeInTheDocument();
  });

  test('story points select contains fibonacci options', () => {
    render(<AddStoryModal onClose={onClose} onCreate={onCreate} />);
    // The points select is the first select (lane is second)
    const selects = screen.getAllByRole('combobox');
    // story points select options
    const pointsSelect = selects.find((s) =>
      Array.from(s.options).some((o) => o.text === '1 pts')
    );
    expect(pointsSelect).toBeDefined();
    const optionTexts = Array.from(pointsSelect.options).map((o) => o.text);
    expect(optionTexts).toEqual(expect.arrayContaining(['1 pts', '2 pts', '3 pts', '5 pts', '8 pts', '13 pts']));
  });
});
