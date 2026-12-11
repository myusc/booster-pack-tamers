# pixelfx (vendored)

A trimmed copy of [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) at commit `5294518`, MIT licensed
(see `LICENSE`). Only `core/` and the effects the trap spells use are here; `../trap-fx.js` picks and recolours
them. To add one, copy `src/fx/<category>/<name>.js` and that category's `_lib.js` from the checkout.
Preview sheet: `node pixel-art/trap-fx/preview.mjs 2` (needs the pixelfx checkout next to this repo).
