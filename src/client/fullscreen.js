// Full-screen mode and portrait-only play on phones.
// - Full screen (hides the browser's address bar): Android browsers allow it on request; iPhones don't
//   let pages do this, so there the ⛶ button never shows. Players get full screen there by adding the
//   game to the Home Screen (see manifest.webmanifest, which also asks for portrait).
// - Portrait only: battles (anywhere), and everything in full screen or the home-screen app, play upright on
//   phones. Android lets us lock the orientation in full screen; everywhere else, holding the phone sideways
//   shows a "turn your phone upright" screen (and any battle pauses, via the 'tamers:sideways' event).
// Any element with data-action="fullscreen" toggles full screen: the ⛶ in the top bar and in battles.

// Is the "turn your phone upright" screen up right now?
export const isSideways = () => wasSideways;

// Already running as a home-screen app (or full screen)? Then there's nothing to toggle.
export const inAppMode = () => window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches
  || navigator.standalone === true;
export const canFullscreen = () => !!document.fullscreenEnabled && !inAppMode();

const fsMode = () => !!document.fullscreenElement || inAppMode();
const sidewaysPhone = window.matchMedia?.('(orientation: landscape) and (pointer: coarse) and (max-height: 500px)');

async function lockPortrait() {
  try { await screen.orientation?.lock?.('portrait'); } catch { /* not allowed here (e.g. iPhone): the guard covers it */ }
}

export async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await lockPortrait();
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

// Portrait guard: shown (by CSS) on sideways phones during a battle, or any time in full screen / app mode.
let wasSideways = false;
function syncGuard() {
  const uprightOnly = fsMode() || document.body.classList.contains('in-battle');
  document.documentElement.classList.toggle('upright-only', uprightOnly);
  const sideways = uprightOnly && !!sidewaysPhone?.matches;
  if (sideways !== wasSideways) {
    wasSideways = sideways;
    window.dispatchEvent(new CustomEvent('tamers:sideways', { detail: sideways }));
  }
}

export function installFullscreen() {
  const guard = document.createElement('div');
  guard.className = 'rotate-guard';
  guard.setAttribute('role', 'alert');
  guard.innerHTML = '<div class="rotate-phone">📱</div><b>Turn your phone upright</b><span>Booster Pack Tamers plays in portrait~ ✨</span>';
  document.body.appendChild(guard);
  sidewaysPhone?.addEventListener?.('change', syncGuard);
  document.addEventListener('fullscreenchange', sync);
  new MutationObserver(syncGuard).observe(document.body, { attributeFilter: ['class'] });   // a battle starts or ends
  if (inAppMode()) lockPortrait();        // installed app on Android: lock right away
  if (!canFullscreen()) document.querySelectorAll('[data-action="fullscreen"]').forEach((b) => b.remove());
  else document.addEventListener('click', (ev) => { if (ev.target.closest('[data-action="fullscreen"]')) toggleFullscreen(); });
  sync();
}
