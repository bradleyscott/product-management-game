import { createContext, useContext, type ReactNode } from 'react';

interface SoundContextValue {
  enabled: boolean;
  toggle: () => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({
  enabled,
  onToggle,
  children,
}: {
  enabled: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <SoundContext.Provider value={{ enabled, toggle: onToggle }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext) ?? { enabled: true, toggle: () => {} };
}

export function SoundToggle({
  className = '',
}: {
  className?: string;
} = {}) {
  const { enabled, toggle } = useSound();
  return (
    <button
      type="button"
      className={`sound-toggle ${className} ${enabled ? '' : 'is-muted'}`}
      aria-pressed={enabled}
      aria-label={enabled ? 'Mute all sound' : 'Unmute all sound'}
      title={enabled ? 'Mute all sound' : 'Unmute all sound'}
      onClick={toggle}
    >
      <svg
        viewBox="0 0 24 24"
        width="19"
        height="19"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M4 9.5h3.6L13 5.2v13.6l-5.4-4.3H4z"
          fill="currentColor"
          stroke="none"
        />
        {enabled ? (
          <>
            <path d="M16.2 8.8a4.8 4.8 0 0 1 0 6.4" />
            <path d="M18.8 6.3a8.3 8.3 0 0 1 0 11.4" />
          </>
        ) : (
          <>
            <path d="M16 9l5 6" />
            <path d="M21 9l-5 6" />
          </>
        )}
      </svg>
    </button>
  );
}
