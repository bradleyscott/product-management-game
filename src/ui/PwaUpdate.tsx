import { useRegisterSW } from 'virtual:pwa-register/react';

/**
 * Non-blocking prompt for a new build. The game autosaves after every action,
 * so a reload is safe, but the player decides when to take it.
 */
export function PwaUpdate() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="pwa-update" role="status" aria-live="polite">
      <div className="pwa-update-copy">
        <strong>A new version is ready.</strong>
        <span>
          Reload when you’re ready. Progress saves after every action.
        </span>
      </div>
      <div className="pwa-update-actions">
        <button
          type="button"
          className="pwa-update-later"
          onClick={() => setNeedRefresh(false)}
        >
          Later
        </button>
        <button
          type="button"
          className="pwa-update-reload"
          onClick={() => void updateServiceWorker(true)}
        >
          Reload
        </button>
      </div>
    </div>
  );
}
