import { personaPhoto } from './faces';

/**
 * A slow, cinematic reel of photos: each holds for a few seconds, zooming and
 * drifting, then dissolves into the next. Decorative, so screen readers skip
 * it; still for people who ask for less motion. Only photos whose files are
 * there are used (the demo shop's AI-generated portraits of fictional people).
 */
export function PhotoReel({ ids, className = '' }: { ids: string[]; className?: string }) {
  const photos = ids.map((id) => personaPhoto(id)).filter(Boolean) as string[];
  if (!photos.length) return null;
  return (
    <div className={`reelpics ${className}`} aria-hidden="true" style={{ ['--n' as string]: String(photos.length) }}>
      {photos.map((src, i) => (
        <img key={src} src={src} alt="" style={{ ['--i' as string]: String(i) }} loading="lazy" decoding="async" />
      ))}
    </div>
  );
}
