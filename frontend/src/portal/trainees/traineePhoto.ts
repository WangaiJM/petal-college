// The address of a trainee's photo, which is on her record. The backend checks who may see it.
import { API_BASE } from "../../api/client";

export function traineePhotoUrl(photoId?: string) {
  return photoId ? `${API_BASE}/trainees/photos/${photoId}` : undefined;
}
