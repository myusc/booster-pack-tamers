// Which Tamers this player has won the Sparkle Cup with, saved on the device like the player name.
// The main menu shows their portraits in color, and the Tamer pick marks them with a 🏆.
// Also whether they beat Pako, the secret boss: then he holds the trophy on the main menu.
import { TAMERS_BY_ID } from '../shared/data/tamers.js';

const KEY = 'tamers.champions';
let unsaved = [];      // wins that couldn't be saved (storage blocked or full): remembered until the page closes

function read() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(ids) ? ids : [];
  } catch { return []; }
}

export function wonTamers() {
  return new Set([...read(), ...unsaved].filter((id) => typeof id === 'string' && Object.hasOwn(TAMERS_BY_ID, id)));
}

// Returns true the first time this Tamer wins the cup.
export function recordWin(id) {
  const won = wonTamers();
  if (!Object.hasOwn(TAMERS_BY_ID, id) || won.has(id)) return false;
  won.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...won])); unsaved = []; } catch { unsaved.push(id); }
  return true;
}

const BOSS_KEY = 'tamers.boss';
let bossUnsaved = false;

export function bossBeaten() {
  try { return bossUnsaved || localStorage.getItem(BOSS_KEY) === '1'; } catch { return bossUnsaved; }
}

// Returns true the first time.
export function beatBoss() {
  if (bossBeaten()) return false;
  try { localStorage.setItem(BOSS_KEY, '1'); } catch { bossUnsaved = true; }
  return true;
}

// Back to a brand-new game: every Tamer locked, Pako unbeaten. The name, sound and battle speed aren't progress, so they stay.
export function resetProgress() {
  unsaved = []; bossUnsaved = false;
  try { localStorage.removeItem(KEY); localStorage.removeItem(BOSS_KEY); } catch { /* storage blocked: nothing was saved */ }
}
