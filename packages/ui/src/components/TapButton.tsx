import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';

export interface TapButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'class'> {
  children: ComponentChildren;
  variant?: 'default' | 'primary';
  class?: string;
}

/** A button that is always at least 56 px and shows a clear focus ring. */
export function TapButton({
  children,
  variant = 'default',
  class: extra,
  ...rest
}: TapButtonProps) {
  const classes = ['p-tap', variant === 'primary' ? 'p-tap--primary' : '', extra ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <button type="button" {...rest} class={classes}>
      {children}
    </button>
  );
}
