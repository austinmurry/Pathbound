// Artwork only: use two delivery routes for the same immutable catalogue
// revision. Never substitute a different character or an unpinned revision.
export type CharacterArt = {portrait?: unknown; icon?: unknown};
export type CharacterArtSource = {src: string; kind: 'portrait' | 'icon'};

const safePath = (path: unknown): path is string =>
  typeof path === 'string' && /^(icon|image)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.png$/.test(path);

export function characterArtSources(art: CharacterArt | undefined, revision: string, mode: 'portrait' | 'icon'): CharacterArtSource[] {
  if (!art || !/^[a-f0-9]{40}$/.test(revision)) return [];
  const roots = [
    'https://cdn.jsdelivr.net/gh/Mar-7th/StarRailRes@' + revision + '/',
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/' + revision + '/',
  ];
  const paths: {path: unknown; kind: CharacterArtSource['kind']}[] = mode === 'portrait'
    ? [{path: art.portrait, kind: 'portrait'}, {path: art.icon, kind: 'icon'}]
    : [{path: art.icon, kind: 'icon'}];
  const sources: CharacterArtSource[] = [];
  for (const {path, kind} of paths) {
    if (!safePath(path)) continue;
    for (const root of roots) {
      const src = root + path;
      if (!sources.some(source => source.src === src)) sources.push({src, kind});
    }
  }
  return sources;
}
