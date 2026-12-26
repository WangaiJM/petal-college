// The Gallery: published albums, newest first. Admins manage them in the portal (Website →
// Gallery); the banner and heading are under Website → Pages → Gallery.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { GalleryAlbum } from "../../api/types";
import NavBar from "./../../components/navbar/NavBar";
import Banner from "./../../components/banner/Banner";
import Footer from "./../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { Paragraphs } from "../../siteContent/RichText";
import { galleryPage } from "../../siteContent/pages/galleryPage";
import { usePageContent } from "../../siteContent/usePageContent";
import { formatDate } from "../../utils/date";
import { galleryPhotoUrl } from "../../utils/files";

import "./Gallery.scss";

const Gallery = () => {
  const c = usePageContent(galleryPage);
  const [albums, setAlbums] = useState<GalleryAlbum[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<{ albums: GalleryAlbum[] }>("/gallery/albums")
      .then((data) => setAlbums(data.albums))
      .catch(() => setFailed(true));
  }, []);

  return (
    <div>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          <Banner bannerTitle="gallery" image={c.bannerImage} title={c.bannerTitle} />
          <main className="container gallery-page">
            <header className="gallery-page__heading">
              <h2>{c.heading}</h2>
              <Paragraphs text={c.intro} />
            </header>

            {failed ? (
              <p className="gallery-page__note">The photos can't be loaded right now. Please try again later.</p>
            ) : !albums ? (
              <p className="gallery-page__note">Loading photos…</p>
            ) : albums.length === 0 ? (
              <p className="gallery-page__note">Photos are coming soon.</p>
            ) : (
              <div className="album-grid">
                {albums.map((album) => (
                  <a key={album.id} href={`/gallery/${album.id}`} className="album-card">
                    <span className="album-card__cover">
                      {album.coverId && <img src={galleryPhotoUrl(album.coverId, "thumb")} alt="" loading="lazy" />}
                    </span>
                    <span className="album-card__text">
                      <strong>{album.title}</strong>
                      <small>
                        {formatDate(album.date)} · {album.photoCount} photo{album.photoCount === 1 ? "" : "s"}
                      </small>
                    </span>
                  </a>
                ))}
              </div>
            )}
          </main>
        </>
      )}
      <Footer />
    </div>
  );
};
export default Gallery;
