// Pointer-based drag and drop for the Lineup Builder (works with mouse, pen and touch).
// Draggables: [data-drag="pool"|"slot"] with data-iid / data-pos.
// Drop zones: [data-dropzone="lineup"] (contains [data-pos] slots and [data-open] free spots; the nearest one is used) and [data-dropzone="pool"].
// A press that doesn't move is left alone, so tapping still works as a click.
export function setupDrag(root, { enabled, onDrop }) {
  let st = null;
  let suppressClick = false;

  const clearMarks = () => document.querySelectorAll('.drop-on, .drop-over')
    .forEach((x) => x.classList.remove('drop-on', 'drop-over'));

  function target(x, y) {
    const under = document.elementFromPoint(x, y);
    const zone = under?.closest('[data-dropzone]');
    if (!zone) return null;
    if (zone.dataset.dropzone === 'pool') return { zone: 'pool', el: zone };
    // The nearest spot: a taken slot (the beast takes that place, the others shift) or a free one (goes to the end).
    const slots = [...zone.querySelectorAll(':scope > [data-pos]')];
    const far = (el) => { const b = el.getBoundingClientRect(); return Math.hypot(x - b.left - b.width / 2, y - b.top - b.height / 2); };
    const el = [...slots, ...zone.querySelectorAll(':scope > [data-open]')].sort((a, b) => far(a) - far(b))[0] || zone;
    return { zone: 'lineup', el, index: slots.includes(el) ? slots.indexOf(el) : slots.length };
  }

  function end(apply) {
    if (!st) return;
    const s = st;
    st = null;
    if (!s.ghost) return;
    s.ghost.remove();
    s.el.classList.remove('drag-src');
    document.body.classList.remove('dragging');
    clearMarks();
    if (apply && s.drop) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      onDrop({ kind: s.el.dataset.drag, iid: s.el.dataset.iid, pos: Number(s.el.dataset.pos), zone: s.drop.zone, index: s.drop.index });
    }
  }

  root.addEventListener('pointerdown', (e) => {
    if (!enabled() || e.button !== 0 || e.target.closest('button')) return;
    const el = e.target.closest('[data-drag]');
    if (!el) return;
    const r = el.getBoundingClientRect();
    st = { el, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, ghost: null, drop: null };
  });

  window.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    if (!st.ghost) {
      if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < 8) return;
      const g = st.el.cloneNode(true);
      g.classList.add('drag-ghost');
      g.style.width = `${st.w}px`;
      document.body.appendChild(g);
      st.ghost = g;
      st.el.classList.add('drag-src');
      document.body.classList.add('dragging');
    }
    e.preventDefault();
    st.ghost.style.left = `${e.clientX - st.dx}px`;
    st.ghost.style.top = `${e.clientY - st.dy}px`;
    clearMarks();
    st.drop = target(e.clientX, e.clientY);
    const d = st.drop;
    if (d?.zone === 'lineup') d.el.classList.add('drop-on');
    else if (d?.zone === 'pool' && st.el.dataset.drag === 'slot') d.el.classList.add('drop-over');
  }, { passive: false });

  window.addEventListener('pointerup', (e) => { if (st && e.pointerId === st.id) end(true); });
  window.addEventListener('pointercancel', () => end(false));
  root.addEventListener('click', (e) => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false; }
  }, true);
}
