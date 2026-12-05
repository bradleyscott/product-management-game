interface Props {
  kind: 'sunset' | 'sunrise' | 'night';
}

export function PhaseTransition({ kind }: Props) {
  const word =
    kind === 'sunset' ? 'SUNSET' : kind === 'sunrise' ? 'SUNRISE' : 'NIGHT';

  return (
    <div
      className={`phase-transition phase-transition-${kind}`}
      aria-hidden="true"
    >
      <div className="phase-sky" />
      <div className="phase-sun" />
      <div className="phase-city" />
      <div className="phase-copy">
        <span className="eyebrow">{word}</span>
        <strong>
          {kind === 'sunset'
            ? 'The day is done.'
            : kind === 'sunrise'
              ? 'A new day. Same week.'
              : 'Go home. Come back.'}
        </strong>
      </div>
    </div>
  );
}
