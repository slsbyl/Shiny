/**
 * Product photos live on Cloudinary, which resizes them on the fly: each place asks for the size it
 * shows (a card never downloads the full photo), and f_auto/q_auto pick WebP/AVIF and the lightest
 * quality that still looks right. Other images (local demo photos, bundled assets) pass through.
 */
const UPLOAD = "/image/upload/";
const isCloudinary = (url: string) => url.startsWith("https://res.cloudinary.com/") && url.includes(UPLOAD);

export function cdnImage(url: string | undefined, width: number): string | undefined {
  if (!url || !isCloudinary(url)) return url;
  return url.replace(UPLOAD, `${UPLOAD}c_limit,w_${width},f_auto,q_auto/`);
}

/**
 * A JPEG copy for code that downloads the photo itself (the try-on sends it to the API, which takes
 * JPEG/PNG/WebP/GIF only, so f_auto's AVIF must not be used here).
 */
export function cdnJpeg(url: string, width: number): string {
  return isCloudinary(url) ? url.replace(UPLOAD, `${UPLOAD}c_limit,w_${width},f_jpg,q_auto/`) : url;
}

/** srcset for a photo shown about `width` CSS pixels wide (1x and 2x screens). */
export function cdnSrcSet(url: string | undefined, width: number): string | undefined {
  if (!url || !isCloudinary(url)) return undefined;
  return `${cdnImage(url, width)} 1x, ${cdnImage(url, width * 2)} 2x`;
}

/** Spread onto an <img>: src and srcSet sized for about `width` CSS pixels. */
export const cdnProps = (url: string | undefined, width: number) => ({ src: cdnImage(url, width), srcSet: cdnSrcSet(url, width) });
