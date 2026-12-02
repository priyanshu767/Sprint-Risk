/**
 * CapacityDashboard.test.jsx
 * Tests for the CapacityDashboard component.
 */
import { render, screen } from '@testing-library/react';
import CapacityDashboard from '../components/CapacityDashboard';

// chart.js and react-chartjs-2 use canvas which isn't available in jsdom.
jest.mock('react-chartjs-2', () => ({
  Bar: () => <canvas data-testid="bar-chart" />,
}));

jest.mock('lucide-react', () => ({
  AlertTriangle: () => <span>⚠</span>,
  CheckCircle2: () => <span>✓</span>,
  Gauge: () => <span>G</span>,
  ShieldAlert: () => <span>S</span>,
}));

const baseVelocity = {
  scenario: 'steady',
  scenarioLabel: 'Steady',
  scenarioDescription: 'Consistent throughput',
  teamSize: 5,
  meanVelocity: 22,
  shortfallP95: -6,
  history: [
    { sprintLabel: 'Sprint 1', velocity: 22, target: 22, shortfall: 0 },
    { sprintLabel: 'Sprint 2', velocity: 23, target: 22, shortfall: 1 },
  ],
  availableScenarios: [],
};

const safeSprintSummary = {
  committedPoints: 18,
  meanVelocity: 22,
  shortfallP95: -6,
  safeCapacity: 16,
  overCommitted: false,
  overCommitPoints: 0,
  shortfallFactor: 0,
  sprintRiskScore: 0.25,
  sprintRiskLevel: 'Low',
  highRiskCount: 0,
  mediumRiskCount: 1,
  lowRiskCount: 2,
};

const overCommittedSprintSummary = {
  ...safeSprintSummary,
  committedPoints: 30,
  overCommitted: true,
  overCommitPoints: 8,
  shortfallFactor: 0.12,
  sprintRiskScore: 0.72,
  sprintRiskLevel: 'High',
};

describe('CapacityDashboard', () => {
  test('returns null when no props provided', () => {
    const { container } = render(<CapacityDashboard />);
    expect(container.firstChild).toBeNull();
  });

  test('returns null when velocity is missing', () => {
    const { container } = render(<CapacityDashboard sprintSummary={safeSprintSummary} />);
    expect(container.firstChild).toBeNull();
  });

  test('shows safe capacity banner when not over-committed', () => {
    render(<CapacityDashboard velocity={baseVelocity} sprintSummary={safeSprintSummary} />);
    expect(screen.getByText(/Sprint Capacity Within Safe Baseline/i)).toBeInTheDocument();
    expect(screen.getByText(/Committed 18 pts/i)).toBeInTheDocument();
  });

  test('shows over-commit warning when overCommitted is true', () => {
    render(
      <CapacityDashboard velocity={baseVelocity} sprintSummary={overCommittedSprintSummary} />
    );
    expect(screen.getByText(/Sprint Over-Committed by 8 pts/i)).toBeInTheDocument();
    expect(screen.getByText(/Committed \(30 pts\)/i)).toBeInTheDocument();
  });

  test('renders metric cards with committed, mean velocity, and risk', () => {
    render(<CapacityDashboard velocity={baseVelocity} sprintSummary={safeSprintSummary} />);
    expect(screen.getByText('Committed')).toBeInTheDocument();
    expect(screen.getByText('Mean Velocity')).toBeInTheDocument();
    expect(screen.getByText('Sprint Risk')).toBeInTheDocument();
  });

  test('renders the bar chart', () => {
    render(<CapacityDashboard velocity={baseVelocity} sprintSummary={safeSprintSummary} />);
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });

  test('displays scenario label and team size', () => {
    render(<CapacityDashboard velocity={baseVelocity} sprintSummary={safeSprintSummary} />);
    expect(screen.getByText(/Simulated Velocity History \(Steady\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Team: 5 devs/i)).toBeInTheDocument();
  });

  test('displays heuristic weight legend', () => {
    render(<CapacityDashboard velocity={baseVelocity} sprintSummary={safeSprintSummary} />);
    expect(screen.getByText(/Transparent Heuristic Weights/i)).toBeInTheDocument();
    expect(screen.getByText(/40% Points/i)).toBeInTheDocument();
  });
});
