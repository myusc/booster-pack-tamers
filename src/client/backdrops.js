// Pixel-art battle backdrops: one 240×120 scene per Battlefield, painted with pixel-art-studio
// (source: pixel-art/backdrops/build.py → src/client/art/backdrops/<id>.png) and shown scaled up
// with crisp pixels behind the battle stage.

export const BACKDROP_IDS = ['sunny', 'hush', 'hailstorm', 'cave', 'treehouse', 'festival', 'picnic', 'swamp', 'heatwave', 'onsen', 'rainbow', 'misty', 'idol'];

// Absolute URL (it ends up inside a CSS custom property, which would resolve a relative one
// against the stylesheet instead of the page).
export function backdropUrl(id) {
  const name = BACKDROP_IDS.includes(id) ? id : 'sunny';
  return new URL(`./art/backdrops/${name}.png`, import.meta.url).href;
}
