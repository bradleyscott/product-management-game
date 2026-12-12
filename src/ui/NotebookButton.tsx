interface Props {
  onClick: () => void;
}

/**
 * Clock-adjacent notebook control, kept one tap away from the mute.
 */
export function NotebookButton({ onClick }: Props) {
  return (
    <button
      type="button"
      className="clock-notebook-toggle"
      aria-label="Open notebook"
      aria-haspopup="dialog"
      title="Open notebook"
      onClick={onClick}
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
        <path d="M3.5 5.1C6.5 4.1 9.4 4.6 12 6.3c2.6-1.7 5.5-2.2 8.5-1.2v12.7c-3-1-5.9-.5-8.5 1.2-2.6-1.7-5.5-2.2-8.5-1.2z" />
        <path d="M12 6.3v12.7" />
      </svg>
    </button>
  );
}
