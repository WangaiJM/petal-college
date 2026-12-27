import "./Gallery.scss";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api, ApiRequestError } from "../../api/client";
import type { GalleryAlbum, GalleryPhoto } from "../../api/types";
import Footer from "../../components/footer/Footer";
import NavBar from "../../components/navbar/NavBar";
import Lightbox from "../../components/Lightbox/Lightbox";
import { Paragraphs } from "../../siteContent/RichText";
import { formatDate } from "../../utils/date";
import { galleryPhotoUrl } from "../../utils/files";

// One album: its photos as a grid of small copies. Selecting one opens the viewer.
const AlbumPage = () => {
  const { albumId } = useParams();
  const [album, setAlbum] = useState<GalleryAlbum | null>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    api<{ album: GalleryAlbum; photos: GalleryPhoto[] }>(`/gallery/albums/${albumId}`)
      .then((data) => {
        setAlbum(data.album);
        setPhotos(data.photos);
      })
      .catch((err) =>
        setError(
          err instanceof ApiRequestError && err.status === 404
            ? "This album isn't available."
            : "The photos can't be loaded right now. Please try again later.",
        ),
      );
  }, [albumId]);

  return (
    <div>
      <NavBar />
      <main className="container gallery-page">
        <p className="gallery-page__back">
          <Link to="/gallery">← All albums</Link>
        </p>

        {error ? (
          <p className="gallery-page__note">{error}</p>
        ) : !album ? (
          <p className="gallery-page__note">Loading photos…</p>
        ) : (
          <>
            <header className="gallery-page__heading">
              <p className="gallery-page__eyebrow">{formatDate(album.date)}</p>
              <h2>{album.title}</h2>
              {album.description && <Paragraphs text={album.description} />}
            </header>

            <div className="gallery-grid">
              {photos.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  className="gallery-card"
                  onClick={() => setOpen(index)}
                  aria-label={`Open photo ${index + 1}${photo.caption ? `: ${photo.caption}` : ""}`}
                >
                  <img src={galleryPhotoUrl(photo.id, "thumb")} alt={photo.caption} loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </>
        )}
      </main>
      <Footer />

      {open !== null && <Lightbox photos={photos} index={open} onChange={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
};

export default AlbumPage;
