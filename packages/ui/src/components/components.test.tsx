import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { ColoredWord, letterKinds } from './ColoredWord';
import { Option } from './Option';
import { Stars } from './Stars';
import { TapButton } from './TapButton';

const isVowel = (ch: string) => 'aeiouàèéìòù'.includes(ch.toLowerCase());

describe('ColoredWord', () => {
  it('marks vowels and consonants with their fixed classes', () => {
    const { container } = render(<ColoredWord text="mano" lang="it" isVowel={isVowel} />);
    const classes = Array.from(container.querySelectorAll('[aria-hidden]')).map((s) => s.className);
    expect(classes).toEqual(['p-con', 'p-vow', 'p-con', 'p-vow']);
    expect(screen.getByText('mano').closest('.p-word')?.getAttribute('lang')).toBe('it');
  });

  it('leaves non-letters uncoloured', () => {
    expect(letterKinds("l'ape", isVowel).map((l) => l.kind)).toEqual([
      'con',
      'other',
      'vow',
      'con',
      'vow',
    ]);
  });
});

describe('TapButton', () => {
  it('renders a button and fires onClick', () => {
    const onClick = vi.fn();
    render(<TapButton onClick={onClick}>Respiriamo</TapButton>);
    const button = screen.getByRole('button', { name: 'Respiriamo' });
    expect(button.className).toContain('p-tap');
    expect(button.getAttribute('type')).toBe('button');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Option', () => {
  it('has an accessible name even with only an emoji', () => {
    const onSelect = vi.fn();
    render(<Option emoji="🐱" label="gatto" onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'gatto' }));
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe('Stars', () => {
  it('exposes the count through its label', () => {
    render(<Stars count={3} label="3 stelle" />);
    expect(screen.getByRole('img', { name: '3 stelle' }).textContent).toContain('3');
  });
});
