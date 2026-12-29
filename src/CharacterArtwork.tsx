import {useState, type ReactNode} from 'react';
import {GAME_DATA_VERSION} from './hsrStats';
import {characterArtSources, type CharacterArt, type CharacterArtSource} from './characterArt';

type Props = {
  art?: CharacterArt;
  mode: 'portrait' | 'icon';
  alt: string;
  fallback: ReactNode;
};

function ArtworkAttempt({sources, mode, alt, fallback}: Omit<Props, 'art'> & {sources: CharacterArtSource[]}) {
  const [index, setIndex] = useState(0);
  const source = sources[index];
  if (!source) return <>{fallback}</>;
  const className = mode === 'portrait'
    ? 'studio-character-art' + (source.kind === 'icon' ? ' studio-character-art-icon' : '')
    : undefined;
  return <img key={source.src} className={className} src={source.src} alt={alt}
    referrerPolicy="no-referrer"
    onError={() => setIndex(current => current === index ? current + 1 : current)}/>;
}

export default function CharacterArtwork({art, ...props}: Props) {
  const sources = characterArtSources(art, GAME_DATA_VERSION, props.mode);
  // Reset error history synchronously when the selected artwork changes.
  // The old img's events cannot advance the new character's request.
  return <ArtworkAttempt key={JSON.stringify([props.mode, sources])} sources={sources} {...props}/>;
}
