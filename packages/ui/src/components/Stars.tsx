export interface StarsProps {
  count: number;
  /** Accessible label, translated by the app, e.g. "5 stelle". */
  label: string;
}

export function Stars({ count, label }: StarsProps) {
  return (
    <span class="p-stars" role="img" aria-label={label}>
      <span aria-hidden="true">⭐ {count}</span>
    </span>
  );
}
