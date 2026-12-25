// Trainees' passport photos: cropped and shrunk in the browser, then uploaded.
import { API_BASE, uploadFile } from "../../api/client";

export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

// Passport shape (35 × 45 mm). Small enough to stay around 30–60 KB.
const WIDTH = 420;
const HEIGHT = 540;

// The address of a photo. The backend checks who may see it.
export function traineePhotoUrl(photoId?: string) {
  return photoId ? `${API_BASE}/trainees/photos/${photoId}` : undefined;
}

// Cuts the middle of the picture to passport shape, taking less from the top, where the face is.
async function makePassportPhoto(file: File) {
  if (!PHOTO_TYPES.split(",").includes(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo can't be opened.");
  });
  const scale = Math.max(WIDTH / bitmap.width, HEIGHT / bitmap.height);
  const cropWidth = WIDTH / scale;
  const cropHeight = HEIGHT / scale;
  const left = (bitmap.width - cropWidth) / 2;
  const top = (bitmap.height - cropHeight) * 0.35;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't prepare photos for upload.");
  context.fillStyle = "#fff"; // see-through parts of a PNG become white
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(bitmap, left, top, cropWidth, cropHeight, 0, 0, WIDTH, HEIGHT);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("This browser can't prepare photos for upload.");
  return blob;
}

// Returns the new photo's id.
export async function uploadTraineePhoto(traineeId: string, file: File) {
  const data = await uploadFile<{ photo: string }>(`/trainees/${traineeId}/photo`, await makePassportPhoto(file));
  return data.photo;
}
