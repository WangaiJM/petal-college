import { API_BASE } from "../api/client";

// "230 KB" or "1.4 MB", for showing file sizes.
export function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// The address of an announcement's attached file. The backend checks who may open it.
export function announcementFileUrl(id: string) {
  return `${API_BASE}/announcements/files/${id}`;
}

// A photo in the Gallery: "thumb" is the small copy used in grids.
export function galleryPhotoUrl(id: string, size: "thumb" | "full" = "full") {
  return `${API_BASE}/gallery/photos/${id}${size === "thumb" ? "?size=thumb" : ""}`;
}

// Phone photos are often 4–8 MB, which makes pages slow. Large JPG and WebP photos are
// shrunk to at most 1600 pixels wide before upload.
// PNG and GIF are sent as they are (they may have see-through parts or animation).
const MAX_WIDTH = 1600;
const SHRINK_OVER_BYTES = 1024 * 1024;

// Evidence photos are made smaller still, and `always` saves small ones again too.
type ShrinkOptions = { maxWidth?: number; quality?: number; always?: boolean };

export async function shrinkPhoto(file: File, { maxWidth = MAX_WIDTH, quality = 0.85, always = false }: ShrinkOptions = {}): Promise<Blob> {
  if (!["image/jpeg", "image/webp"].includes(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  if (!always && bitmap.width <= maxWidth && file.size <= SHRINK_OVER_BYTES) return file;

  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  // Keep the original if the browser can't make a smaller copy.
  return blob && blob.size < file.size ? blob : file;
}

// One value in a CSV file: quoted when it holds a comma, a quote or a line break.
// A text that Excel would run as a formula gets a ' in front, because anyone can type into the
// application form. Numbers and phone numbers like +254 7... are left alone.
export const csvValue = (value: string | number | null | undefined) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=@\t\r+-]/.test(text) && !/^[+-][\d\s,.()-]*$/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// Saves text as a file through a temporary link.
export function downloadFile(name: string, text: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}
