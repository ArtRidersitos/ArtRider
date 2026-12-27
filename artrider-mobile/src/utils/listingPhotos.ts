export const MAX_PHOTOS = 8;

/** Las fotos ya guardadas se reutilizan sin descargarlas ni volver a subirlas. */
export type ListingPhoto = { uri: string; mime: string | null };

export function listingPhotos(cover: string | null, gallery: string[]): ListingPhoto[] {
  return Array.from(new Set([cover, ...gallery]))
    .filter((uri): uri is string => Boolean(uri))
    .map(uri => ({ uri, mime: null }));
}

export function movePhoto(photos: ListingPhoto[], from: number, to: number): ListingPhoto[] {
  if (!photos[from] || !photos[to] || from === to) return photos;
  const next = [...photos];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Una sola subida a la vez para no tener ocho imágenes en base64 en memoria. */
export async function resolvePhotos(photos: ListingPhoto[], upload: (uri: string, mime: string) => Promise<string>) {
  if (!photos.length || photos.length > MAX_PHOTOS) throw new Error('Selecciona entre 1 y 8 fotos.');
  const urls: string[] = [];
  for (const photo of photos) {
    const url = photo.mime === null ? photo.uri : await upload(photo.uri, photo.mime);
    if (!url || !/^https?:\/\//i.test(url)) throw new Error('No pudimos obtener la dirección de la foto.');
    urls.push(url);
  }
  return { cover_image_url: urls[0], gallery_images: urls.slice(1) };
}
