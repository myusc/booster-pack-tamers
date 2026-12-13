// About & Privacy page (about.html). The text is plain HTML; this only adds Pako, the version, full screen
// and the Debug button (which opens dev-menu.js).
import { VERSION } from '../shared/version.js';
import { spriteImg, installPixelStyles } from './sprites.js';
import { installFullscreen } from './fullscreen.js';

installPixelStyles();
installFullscreen();
document.querySelector('.about-version').textContent = ` · Version ${VERSION}`;
document.querySelector('.pako-slot').innerHTML = `<div class="pako"><span class="face">${spriteImg('pako', 'px-pako', 'Pako')}</span><span class="bubble">Pako: No peeking, no tracking. Just packs~! ✨</span></div>`;

// Hidden developer menu: hold the Debug button for 3 seconds. A short press does nothing.
const HOLD_MS = 3000;
const debug = document.createElement('button');
debug.type = 'button';
debug.className = 'debug-btn';
debug.textContent = 'Debug';
debug.style.setProperty('--hold', `${HOLD_MS}ms`);
document.querySelector('.about').append(debug);

let holding = null;
const press = () => {
  clearTimeout(holding);
  debug.classList.add('holding');
  holding = setTimeout(async () => {
    letGo();
    (await import('./dev-menu.js')).openDevMenu(debug);
  }, HOLD_MS);
};
const letGo = () => { clearTimeout(holding); debug.classList.remove('holding'); };
debug.addEventListener('pointerdown', (ev) => { if (ev.button === 0) press(); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) debug.addEventListener(ev, letGo);
debug.addEventListener('keydown', (ev) => { if (!ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) press(); });
debug.addEventListener('contextmenu', (ev) => ev.preventDefault());   // a long press opens the phone's own menu otherwise
