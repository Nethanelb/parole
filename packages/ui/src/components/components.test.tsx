import { fireEvent, render, screen } from '@testing-library/preact';
import { describe, expect, it, vi } from 'vitest';
import { ColoredWord, letterKinds } from './ColoredWord';
import { Option } from './Option';
import { Slots } from './Slots';
import { Stars } from './Stars';
import { TapButton } from './TapButton';
import { Tiles } from './Tiles';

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

describe('Slots', () => {
  it('shows filled and empty slots with readable names', () => {
    render(
      <Slots
        filled={['ma', undefined]}
        filledLabels={['ma']}
        label="La parola"
        emptyLabel="vuoto"
        shake
      />,
    );
    const list = screen.getByRole('list', { name: 'La parola' });
    expect(list.className).toContain('shake');
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['mama', 'vuoto']);
    expect(items[0]?.className).toContain('p-slot--full');
  });
});

describe('Tiles', () => {
  it('fires onPick with the tile id and disables used tiles', () => {
    const onPick = vi.fn();
    render(
      <Tiles
        label="Le sillabe"
        onPick={onPick}
        tiles={[
          { id: '0', content: 'ma', label: 'ma' },
          { id: '1', content: 'no', label: 'no', used: true },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'ma' }));
    expect(onPick).toHaveBeenCalledWith('0');
    expect(screen.getByRole('button', { name: 'no' }).hasAttribute('disabled')).toBe(true);
  });
});
