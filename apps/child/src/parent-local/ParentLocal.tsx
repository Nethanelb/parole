/** `#/parent`: the gate, then the parent view. Leaving the page locks it again. */
import { useState } from 'preact/hooks';
import { Gate } from './Gate';
import { ParentView } from './ParentView';

export function ParentLocal({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <ParentView onBack={onBack} />
  ) : (
    <Gate onUnlock={() => setOpen(true)} onBack={onBack} />
  );
}
