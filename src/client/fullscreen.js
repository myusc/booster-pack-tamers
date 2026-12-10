// Full-screen mode (hides the browser's address bar). Android browsers allow it on request; iPhones don't
// let pages do this, so there the button never shows. Players get full screen there by adding the game to
// the Home Screen (see manifest.webmanifest).
// Any element with data-action="fullscreen" toggles it: the ⛶ in the top bar and the one in battles.

// Already running as a home-screen app (or full screen)? Then there's nothing to toggle.
export const inAppMode = () => window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches
  || navigator.standalone === true;
export const canFullscreen = () => !!document.fullscreenEnabled && !inAppMode();

export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch { /* the browser said no: nothing to do */ }
}

function sync() {
  const on = !!document.fullscreenElement;
  document.querySelectorAll('[data-action="fullscreen"]').forEach((b) => {
    b.textContent = on ? '🗗' : '⛶';
    b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    b.title = on ? 'Exit full screen' : 'Full screen';
  });
}

export function installFullscreen() {
  if (!canFullscreen()) { document.querySelectorAll('[data-action="fullscreen"]').forEach((b) => b.remove()); return; }
  document.addEventListener('click', (ev) => { if (ev.target.closest('[data-action="fullscreen"]')) toggleFullscreen(); });
  document.addEventListener('fullscreenchange', sync);
  sync();
}
