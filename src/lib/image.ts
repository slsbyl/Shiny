/**
 * Image helpers for uploads. Files are checked before they are read, and large photos
 * are scaled down in the browser so requests stay well under the API's 25 MB limit.
 */

const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export class ImageError extends Error {}

const readAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new ImageError("That image could not be read."));
    reader.readAsDataURL(blob);
  });

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ImageError("That file is not a valid image."));
    img.src = src;
  });

/** Validate an uploaded file and return a (possibly downscaled) JPEG/PNG data URL. */
export const fileToDataUrl = async (file: File, maxSide = 1600): Promise<string> => {
  if (!ACCEPTED.includes(file.type)) throw new ImageError("Please choose a JPG, PNG, WebP or GIF image.");
  if (file.size > MAX_FILE_BYTES) throw new ImageError("Images must be smaller than 10 MB.");

  const original = await readAsDataUrl(file);
  if (file.type === "image/gif") return original;

  const img = await loadImage(original);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  if (scale === 1 && file.size < 1.5 * 1024 * 1024) return original;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return original;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  // WebP is about a third lighter than JPEG at the same look; older browsers fall back to JPEG.
  const webp = canvas.toDataURL("image/webp", 0.86);
  if (webp.startsWith("data:image/webp")) return webp;
  return file.type === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.88);
};

/** Fetch an image URL (same-origin or CORS-enabled) and return it as a data URL. */
export const urlToDataUrl = async (url: string): Promise<string> => {
  if (url.startsWith("data:image/")) return url;
  const response = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!response.ok) throw new ImageError("The product image could not be loaded.");
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) throw new ImageError("The product image could not be loaded.");
  return readAsDataUrl(blob);
};
