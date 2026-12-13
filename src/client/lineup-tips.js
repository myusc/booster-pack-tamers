// Beast info cards on the lineup page. Mouse: point at a beast. Touch: hold a finger on it; tap elsewhere to close.
// A quick tap still adds or selects the beast, and moving the finger still drags or scrolls (drag.js).
const HOVER_MS = 200;
const HOLD_MS = 400;
const MOVED = 8;      // px, the same as a drag in drag.js

// Puts a card above the element, or below it, or beside it: wherever it fits in the window.
export function placeTip(tip, el) {
  const b = el.getBoundingClientRect();
  const w = tip.offsetWidth, h = tip.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight;
  const clamp = (v, max) => Math.max(6, Math.min(max - 6, v));
  let x = clamp(b.left + b.width / 2 - w / 2, W - w);
  let y;
  if (b.top - h - 8 >= 6) y = b.top - h - 8;                    // above
  else if (b.bottom + 8 + h <= H - 6) y = b.bottom + 8;         // below
  else {                                                        // beside, where there's more room
    y = clamp(b.top + b.height / 2 - h / 2, H - h);
    x = clamp(b.left > W - b.right ? b.left - w - 8 : b.right + 8, W - w);
  }
  tip.style.left = `${x}px`; tip.style.top = `${y}px`;
}

// root: where the [data-tip] beasts are. html(key): the card for a key, or ''. Returns { refresh }, to call after a redraw.
export function setupLineupTips(root, { enabled, html }) {
  const tip = document.createElement('div');
  tip.className = 'tipcard lu-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
  document.body.appendChild(tip);          // outside the page, so a redraw doesn't remove it
  let cur = null;                          // the key of the open card
  let pinned = false;                      // opened by a finger: stays until a tap elsewhere
  let timer = null;
  let press = null;                        // a finger that is down on a beast: { id, x, y, key, at }
  let left = null;                         // a beast that was just clicked: no card until the mouse comes back to it
  let eatClick = 0;                        // a hold isn't a tap, even if its card didn't open: drop the click that follows it, until this time

  const find = (key) => root.querySelector(`[data-tip="${CSS.escape(key)}"]`);
  const stop = () => { clearTimeout(timer); timer = null; };
  const hide = () => { stop(); cur = null; pinned = false; tip.hidden = true; };

  function show(key, pin) {
    const el = enabled() && find(key);
    const card = el && html(key);
    if (!card) return hide();
    tip.innerHTML = card; tip.hidden = false;
    cur = key; pinned = pin;
    placeTip(tip, el);
  }

  const target = (ev) => (enabled() && !ev.target.closest?.('button') && ev.target.closest?.('[data-tip]')) || null;

  // ---- Mouse
  document.addEventListener('pointerover', (ev) => {
    if (ev.pointerType !== 'mouse' || pinned) return;
    const key = target(ev)?.dataset.tip || null;
    if (key !== left) left = null;
    if (key && key === cur) return;
    hide();
    if (key && key !== left && !ev.buttons) timer = setTimeout(() => show(key, false), HOVER_MS);
  });
  document.documentElement.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse' && !pinned) hide(); });

  // ---- Touch and pen
  document.addEventListener('pointerdown', (ev) => {
    eatClick = 0;
    const key = target(ev)?.dataset.tip || null;
    hide();
    if (ev.pointerType === 'mouse') { left = key; return; }
    if (!ev.isPrimary || !key) { press = null; return; }
    press = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, key, at: performance.now() };
    timer = setTimeout(() => show(key, true), HOLD_MS);
  });
  document.addEventListener('pointermove', (ev) => {
    if (!press || ev.pointerId !== press.id || Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < MOVED) return;
    press = null; hide();                                         // a drag
  });
  const lift = (ev) => {
    if (!press || ev.pointerId !== press.id) return;
    if (performance.now() - press.at >= HOLD_MS) eatClick = performance.now() + 400;
    press = null; stop();                                         // an open card stays
  };
  document.addEventListener('pointerup', lift);
  document.addEventListener('pointercancel', lift);               // the page took the finger to scroll
  document.addEventListener('click', (ev) => {
    if (performance.now() > eatClick) return;
    eatClick = 0; ev.preventDefault(); ev.stopImmediatePropagation();
  }, true);
  document.addEventListener('contextmenu', (ev) => { if ((press || performance.now() < eatClick) && target(ev)) ev.preventDefault(); });   // the phone's own long-press menu

  document.addEventListener('scroll', (ev) => {                   // only when the beast itself moves
    const key = cur || press?.key;
    if (key && ev.target.contains(find(key))) hide();
  }, true);
  addEventListener('resize', () => { if (cur) hide(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') hide(); });

  return { refresh() { if (cur) show(cur, pinned); } };
}
