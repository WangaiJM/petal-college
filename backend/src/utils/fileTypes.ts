// The pictures and PDFs people may upload, and their size limits.
export const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"] as const;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

// Checks the first bytes of the file really match its type, so a renamed file
// (e.g. a web page called photo.jpg) can't be uploaded and served as something else.
export function looksLike(mimeType: string, data: Buffer) {
  const text = (from: number, to: number) => data.subarray(from, to).toString("latin1");
  switch (mimeType) {
    case "image/jpeg":
      return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    case "image/png":
      return data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    case "image/gif":
      return text(0, 4) === "GIF8";
    case "image/webp":
      return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
    case "application/pdf":
      return text(0, 4) === "%PDF";
    default:
      return false;
  }
}
