import type { DB, PhotoResult, Question, User } from '../domain/types';
import { getMachine, getSymptom } from '../lexicon';
import { runtimeConfig } from '../store/config';
import { langFor } from '../store/prefs';

/** The server can look at photos (it has the internet-answers key) and this device is online. */
export function photosAvailable(): boolean {
  if (!runtimeConfig().photos) return false;
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** What goes to /api/photos: the machine, the fault, what was said, the Ustaad's answer, and the photos. */
export function photoRequest(_db: DB, user: User, q: Question) {
  return {
    lang: langFor(user.lang),
    machine: getMachine(q.machine)?.label.en ?? q.machine,
    fault: q.symptoms.map((id) => getSymptom(id)?.label.en ?? id).join(', '),
    statement: q.statement,
    answer: q.answer?.text ?? '',
    images: (q.photos ?? []).slice(0, 3),
  };
}

export async function checkPhotos(request: ReturnType<typeof photoRequest>, fetcher: typeof fetch = fetch): Promise<PhotoResult> {
  try {
    const response = await fetcher('./api/photos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) });
    const body = (await response.json().catch(() => ({}))) as { status?: string; text?: unknown };
    if (response.ok && body.status === 'ok' && typeof body.text === 'string' && body.text.trim()) return { status: 'ok', text: body.text };
    return { status: 'error' };
  } catch {
    return { status: 'error' };
  }
}

/** A photo from the camera or the gallery, made small enough to keep: JPEG, at most 1024 px. */
export async function shrinkPhoto(file: File, max = 960): Promise<string> {
  // Read without a blob: URL, which the page's security policy does not allow.
  const source: { width: number; height: number; draw: CanvasImageSource } = await (async () => {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      return { width: bitmap.width, height: bitmap.height, draw: bitmap };
    }
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('unreadable'));
      reader.readAsDataURL(file);
    });
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('not an image'));
      img.src = url;
    });
    return { width: image.width, height: image.height, draw: image };
  })();
  if (!source.width || !source.height) throw new Error('not an image');
  const scale = Math.min(1, max / Math.max(source.width, source.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  canvas.getContext('2d')?.drawImage(source.draw, 0, 0, canvas.width, canvas.height);
  if ('close' in source.draw && typeof source.draw.close === 'function') source.draw.close();
  return canvas.toDataURL('image/jpeg', 0.66);
}
