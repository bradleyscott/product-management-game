import { useEffect } from 'react';
import { playSteps } from './audio';

interface Props {
  label: string;
}

export function Interlude({ label }: Props) {
  useEffect(() => {
    playSteps();
  }, []);

  return (
    <div className="interlude-layer">
      <div className="interlude-card">
        <div className="eyebrow">THE OFFICE</div>
        <p>{label}</p>
      </div>
    </div>
  );
}
