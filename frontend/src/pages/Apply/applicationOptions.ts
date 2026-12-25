// Words and helpers for applications, used by the website and the portal.
import { API_BASE, uploadFile } from "../../api/client";
import type { ApplicationDocument, ApplicationStatus, DocumentKind } from "../../api/types";
import { formatSize, shrinkPhoto } from "../../utils/files";

export const documentKinds: { value: DocumentKind; label: string }[] = [
  { value: "id", label: "Birth certificate or national ID" },
  { value: "results", label: "KCPE or KCSE certificate or result slip" },
  { value: "photo", label: "Passport-size photo" },
  { value: "other", label: "Anything else (optional)" },
];
export const missingKinds = (documents: ApplicationDocument[]) =>
  documentKinds.filter((k) => k.value !== "other" && !documents.some((d) => d.kind === k.value)).map((k) => k.label);

// What the applicant reads. The office's own words are in the portal's officeOptions.ts.
export const applicantStatus: Record<ApplicationStatus, string> = {
  new: "Received. The college will look at it soon.",
  asked: "The college needs something more from you.",
  admitted: "You have been admitted. Congratulations!",
  declined: "Not successful this time.",
};

// Same limits as the backend's document.model.ts.
export const DOCUMENT_TYPES = "image/jpeg,image/png,image/webp,application/pdf";
export const MAX_FILES_PER_KIND = 3;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_PDF_BYTES = 5 * 1024 * 1024;

// The secret part of an applicant's link. It goes in a header, so it isn't written in server logs.
export const keyHeader = (key: string) => ({ "x-application-key": key });

// Photos are always saved again, smaller and without the place where the phone took them.
export async function uploadDocument(path: string, kind: DocumentKind, file: File, headers?: Record<string, string>) {
  const isPdf = file.type === "application/pdf";
  const body = isPdf ? file : await shrinkPhoto(file, { maxWidth: 1600, quality: 0.8, always: true }).catch(() => file);
  const max = isPdf ? MAX_PDF_BYTES : MAX_PHOTO_BYTES;
  if (body.size > max) throw new Error(`${file.name} is ${formatSize(body.size)}. ${isPdf ? "PDFs" : "Photos"} can be at most ${formatSize(max)}.`);
  const name = body.type === file.type ? file.name : `${file.name.replace(/\.\w+$/, "")}.jpg`;
  await uploadFile(`${path}?kind=${kind}&name=${encodeURIComponent(name.slice(-150))}`, body, headers);
}

// The letter needs her key in a header, which a plain link can't send.
export async function downloadLetter(key: string, number: string) {
  const response = await fetch(`${API_BASE}/applications/mine/letter.pdf`, { headers: keyHeader(key) });
  if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw new Error("The letter could not be opened. Please try again.");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(await response.blob());
  link.download = `Admission letter ${number}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
