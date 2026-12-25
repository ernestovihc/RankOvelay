// Artwork paths are constructed exclusively from validated rank codes and operator config.
export function artworkPath(config, kind, value) {
  const enabled = (list, key) => Array.isArray(list) && list.includes(key);
  if (kind === 'dota') {
    if (!Number.isInteger(value) || !(value === 80 ||
      (Math.floor(value / 10) >= 1 && Math.floor(value / 10) <= 7 && value % 10 >= 1 && value % 10 <= 5)) ||
      !enabled(config?.dotaMedals, value)) return null;
    return './artwork/dota-' + value + '.png';
  }
  if (kind === 'faceit') {
    if (!Number.isInteger(value) || value < 1 || value > 10 || !enabled(config?.faceitLevels, value)) return null;
    return './artwork/faceit-' + value + '.png';
  }
  if (kind === 'logo' && (value === 'dota' || value === 'faceit') && enabled(config?.logos, value)) {
    return './artwork/' + value + '-logo.png';
  }
  return null;
}
const mounts = new WeakMap();
// The existing text/shape remains visible until the correct image loads.
// Old image events cannot replace a newer rating. A failed file is retried on a later refresh.
export function mountArtwork(container, path) {
  if (!container) return;
  const previous = mounts.get(container);
  if (previous?.path === path && previous.state !== 'failed') return;
  if (previous?.image) previous.image.remove();
  container.classList.remove('has-artwork');
  if (!path) { mounts.delete(container); return; }
  const image = container.ownerDocument.createElement('img');
  image.className = 'rank-artwork';
  image.alt = '';
  image.hidden = true;
  image.decoding = 'async';
  const entry = {path, image, state:'loading'};
  mounts.set(container, entry);
  image.addEventListener('load', () => {
    if (mounts.get(container) !== entry) return;
    if (!image.naturalWidth || !image.naturalHeight) {
      entry.state = 'failed'; image.remove(); return;
    }
    entry.state = 'loaded';
    image.hidden = false;
    container.classList.add('has-artwork');
  }, {once:true});
  image.addEventListener('error', () => {
    if (mounts.get(container) !== entry) return;
    entry.state = 'failed'; image.remove(); container.classList.remove('has-artwork');
  }, {once:true});
  container.append(image);
  image.src = path;
}
