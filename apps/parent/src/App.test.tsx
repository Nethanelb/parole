import { render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('parent App', () => {
  it('shows the placeholder and the practice-aid disclaimer', () => {
    render(<App />);
    expect(screen.getByText('Parent dashboard: coming in M2')).toBeTruthy();
    expect(screen.getByText(/not a diagnosis or treatment/)).toBeTruthy();
  });
});
