// Full-screen mode and landscape-only play on phones.
// - Full screen (hides the browser's address bar): Android browsers allow it on request; iPhones don't
//   let pages do this, so there the ⛶ button never shows. Players get full screen there by adding the
//   game to the Home Screen (see manifest.webmanifest, which also asks for landscape).
// - Landscape only: in full screen or the home-screen app, phones play sideways. Android lets us lock
//   the orientation; iPhones don't, so holding the phone upright there shows a "turn your phone" screen
//   (and any battle pauses, via the 'tamers:upright' event).
// Any element with data-action="fullscreen" toggles full screen: the ⛶ in the top bar and in battles.

// Already running as a home-screen app (or full screen)? Then there's nothing to toggle.
export const inAppMode = () => window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches
  || navigator.standalone === true;
export const canFullscreen = () => !!document.fullscreenEnabled && !inAppMode();

const fsMode = () => !!document.fullscreenElement || inAppMode();
const uprightPhone = window.matchMedia?.('(orientation: portrait) and (pointer: coarse)');

async function lockLandscape() {
  try { await screen.orientation?.lock?.('landscape'); } catch { /* not allowed here (e.g. iPhone): the guard covers it */ }
}

export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await lockLandscape();
    }
  } catch { /* the browser said no: nothing to do */ }
}

function sync() {
  const on = !!document.fullscreenElement;
  document.querySelectorAll('[data-action="fullscreen"]').forEach((b) => {
    b.textContent = on ? '🗗' : '⛶';
    b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    b.title = on ? 'Exit full screen' : 'Full screen';
  });
  syncGuard();
}

// Landscape guard: shown (by CSS) on upright phones while in full screen / app mode.
let wasUpright = false;
function syncGuard() {
  document.documentElement.classList.toggle('fs-mode', fsMode());
  const upright = fsMode() && !!uprightPhone?.matches;
  if (upright !== wasUpright) {
    wasUpright = upright;
    window.dispatchEvent(new CustomEvent('tamers:upright', { detail: upright }));
  }
}

export function installFullscreen() {
  const guard = document.createElement('div');
  guard.className = 'rotate-guard';
  guard.setAttribute('role', 'alert');
  guard.innerHTML = '<div class="rotate-phone">📱</div><b>Turn your phone sideways</b><span>Booster Pack Tamers plays in landscape~ ✨</span>';
  document.body.appendChild(guard);
  uprightPhone?.addEventListener?.('change', syncGuard);
  document.addEventListener('fullscreenchange', sync);
  if (inAppMode()) lockLandscape();       // installed app on Android: lock right away
  if (!canFullscreen()) document.querySelectorAll('[data-action="fullscreen"]').forEach((b) => b.remove());
  else document.addEventListener('click', (ev) => { if (ev.target.closest('[data-action="fullscreen"]')) toggleFullscreen(); });
  sync();
}
