// Helpers for the Website pages in the portal.
import { uploadFile } from "../../api/client";
import type { MediaFile } from "../../api/types";
import { sitePages } from "../../siteContent/sitePages";
import { shrinkPhoto } from "../../utils/files";

export const IMAGE_TYPES = "image/jpeg,image/png,image/webp,image/gif";
export const PDF_TYPE = "application/pdf";

export function isImage(file: MediaFile) {
  return file.mimeType.startsWith("image/");
}

export function pageTitle(id: string) {
  return sitePages.find((p) => p.id === id)?.title ?? id;
}

// Uploads one picture or PDF and returns it as the media library lists it.
export async function uploadMedia(file: File) {
  const body = await shrinkPhoto(file).catch(() => file);
  // A shrunk photo is always a JPG, so give it a matching name.
  const name = body.type === file.type ? file.name : file.name.replace(/\.\w+$/, "") + ".jpg";
  const res = await uploadFile<{ media: MediaFile }>(`/media?name=${encodeURIComponent(name)}`, body);
  return res.media;
}
