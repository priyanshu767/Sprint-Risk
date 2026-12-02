/**
 * RiskBadge.test.jsx
 * Tests for the RiskBadge component.
 */
import { render, screen } from '@testing-library/react';
import RiskBadge from '../components/RiskBadge';

// lucide-react icons are ESM-only; stub them out for Jest (CJS environment)
jest.mock('lucide-react', () => ({
  X: () => null,
  Trash2: () => null,
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Gauge: () => null,
  ShieldAlert: () => null,
}));

describe('RiskBadge', () => {
  test('renders Low level with correct text and score', () => {
    render(<RiskBadge level="Low" score={0.1} showScore />);
    expect(screen.getByText('Low')).toBeInTheDocument();
    expect(screen.getByText('0.10')).toBeInTheDocument();
  });

  test('renders Medium level with correct text', () => {
    render(<RiskBadge level="Medium" score={0.5} />);
    expect(screen.getByText('Medium')).toBeInTheDocument();
  });

  test('renders High level with correct text', () => {
    render(<RiskBadge level="High" score={0.8} />);
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  test('falls back to Low for unknown level', () => {
    render(<RiskBadge level="Unknown" score={0} />);
    expect(screen.getByText('Low')).toBeInTheDocument();
  });

  test('hides score when showScore=false', () => {
    render(<RiskBadge level="High" score={0.9} showScore={false} />);
    expect(screen.queryByText('0.90')).not.toBeInTheDocument();
  });

  test('renders score 0 correctly when score prop is 0', () => {
    render(<RiskBadge level="Low" score={0} showScore />);
    expect(screen.getByText('0.00')).toBeInTheDocument();
  });

  test('title attribute contains level and score', () => {
    const { container } = render(<RiskBadge level="High" score={0.75} />);
    const span = container.querySelector('[title]');
    expect(span).toHaveAttribute('title', 'Risk Level: High (0.75)');
  });
});
