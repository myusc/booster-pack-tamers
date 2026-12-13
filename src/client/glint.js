// The shine and sparkles on rare and better cards come in short bursts, not nonstop: redrawing them all the time was
// more than half of the pack page's work, which costs phone battery. The html.glint class plays each once (style.css).
const EVERY_MS = 8000;
const BURST_MS = 3300;      // the longest of them
let end = null;

export function glint() {
  if (!document.querySelector('.card:is(.rarity-rare, .rarity-epic, .rarity-legendary)')) return;
  document.documentElement.classList.add('glint');
  clearTimeout(end);
  end = setTimeout(() => document.documentElement.classList.remove('glint'), BURST_MS);
}

if (typeof document !== 'undefined') setInterval(glint, EVERY_MS);
