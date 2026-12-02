/**
 * StoryDetailModal.test.jsx
 * Tests for the StoryDetailModal component.
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StoryDetailModal from '../components/StoryDetailModal';

// Stub all used icons
jest.mock('lucide-react', () => ({
  X: (props) => <span {...props}>X</span>,
  Trash2: () => <span>Trash</span>,
  AlertCircle: () => <span>!</span>,
}));

// RiskBadge is a sibling component; test it independently but let it render here too
// (no mock needed; it only uses native DOM)

const baseStory = {
  _id: 'story-1',
  title: 'Implement OAuth',
  description: 'Support Google SSO',
  epic: 'Auth',
  version: 1,
  lane: 'active_sprint',
  storyPoints: 5,
  blockerFlag: 0,
  historicalVariance: 0.2,
  dependencies: [],
  riskLevel: 'Medium',
  riskScore: 0.45,
  flags: [],
  riskBreakdown: {
    weightedContributions: {
      points: 0.154,
      dependencies: 0,
      variance: 0.05,
      blocker: 0,
    },
  },
};

describe('StoryDetailModal', () => {
  const onClose = jest.fn();
  const onSave = jest.fn(() => Promise.resolve());
  const onDelete = jest.fn();

  beforeEach(() => jest.clearAllMocks());

  test('renders story title and description', () => {
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );
    expect(screen.getByText('Implement OAuth')).toBeInTheDocument();
    expect(screen.getByText('Support Google SSO')).toBeInTheDocument();
  });

  test('calls onClose when X button is clicked', () => {
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );
    fireEvent.click(screen.getByRole('button', { name: /close detail panel/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('calls onDelete with story id when Delete Story is clicked', () => {
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );
    fireEvent.click(screen.getByRole('button', { name: /delete story/i }));
    expect(onDelete).toHaveBeenCalledWith('story-1');
  });

  test('calls onSave with updated storyPoints when form is submitted', async () => {
    const user = userEvent.setup();
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );

    // Change story points to 13
    await user.selectOptions(screen.getByRole('combobox'), '13');

    await user.click(screen.getByRole('button', { name: /save & recalculate risk/i }));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const [id, payload] = onSave.mock.calls[0];
    expect(id).toBe('story-1');
    expect(payload.storyPoints).toBe(13);
    expect(payload.version).toBe(1);
  });

  test('blockerFlag checkbox starts unchecked for 0 and toggles', async () => {
    const user = userEvent.setup();
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );
    const checkbox = screen.getByRole('checkbox', { name: /active blocker flag/i });
    expect(checkbox).not.toBeChecked();
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  test('renders flags as badges when present', () => {
    const storyWithFlags = { ...baseStory, flags: ['Oversized Story', 'Active Blocker'] };
    render(
      <StoryDetailModal
        story={storyWithFlags}
        onClose={onClose}
        onSave={onSave}
        onDelete={onDelete}
      />
    );
    expect(screen.getByText('Oversized Story')).toBeInTheDocument();
    expect(screen.getByText('Active Blocker')).toBeInTheDocument();
  });

  test('shows "Recalculating Risk..." while saving', async () => {
    const slowSave = jest.fn(() => new Promise((r) => setTimeout(r, 300)));
    const user = userEvent.setup();
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={slowSave} onDelete={onDelete} />
    );
    fireEvent.submit(screen.getByRole('button', { name: /save & recalculate risk/i }).closest('form'));
    expect(await screen.findByText(/recalculating risk/i)).toBeInTheDocument();
  });

  test('renders all four risk breakdown bars', () => {
    render(
      <StoryDetailModal story={baseStory} onClose={onClose} onSave={onSave} onDelete={onDelete} />
    );
    expect(screen.getByText('Story Points (40%)')).toBeInTheDocument();
    expect(screen.getByText('Dependencies (25%)')).toBeInTheDocument();
    expect(screen.getByText('Historical Variance (25%)')).toBeInTheDocument();
    expect(screen.getByText('Blocker Flag (10%)')).toBeInTheDocument();
  });
});
