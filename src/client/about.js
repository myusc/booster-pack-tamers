// About & Privacy page (about.html). The text is plain HTML; this only adds Pako, the version and full screen.
import { VERSION } from '../shared/version.js';
import { spriteImg, installPixelStyles } from './sprites.js';
import { installFullscreen } from './fullscreen.js';

installPixelStyles();
installFullscreen();
document.querySelector('.about-version').textContent = ` · Version ${VERSION}`;
document.querySelector('.pako-slot').innerHTML = `<div class="pako"><span class="face">${spriteImg('pako', 'px-pako', 'Pako')}</span><span class="bubble">Pako: No peeking, no tracking. Just packs~! ✨</span></div>`;
