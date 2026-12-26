import { useEffect, useState } from "react";

import { FaBars } from "react-icons/fa6";
import { IoMdClose } from "react-icons/io";

import { api } from "../../api/client";
import { mediaUrl } from "../../siteContent/contentHelpers";
import { useSite } from "../../siteContent/usePageContent";

import "./NavBar.scss";

const NavBar = () => {
  const [isOpen, setIsOPen] = useState(false);
  const site = useSite();
  const logo = mediaUrl(site.logo);

  // The Gallery is in the menu only while it has a published album.
  const [hasGallery, setHasGallery] = useState(false);
  useEffect(() => {
    api<{ albums: unknown[] }>("/gallery/albums")
      .then((data) => setHasGallery(data.albums.length > 0))
      .catch(() => setHasGallery(false));
  }, []);

  return (
    <nav className="nav">
      <h1 className="nav__logo">
        <a href="/" className="nav__link">
          <img src={logo} alt="" />
          {site.collegeName}
          <img src={logo} alt="" />
        </a>
      </h1>
      <button className="nav__button" onClick={() => setIsOPen(!isOpen)}>
        {isOpen ? <IoMdClose /> : <FaBars />}
      </button>
      <ul className={`nav__list ${isOpen ? "nav__list--show" : ""}`}>
        <li className="nav__item">
          <a href="/about" className="nav__link">
            About Us
          </a>
        </li>
        <li className="nav__item">
          <a href="/admissions" className="nav__link">
            Admissions
          </a>
        </li>
        <li className="nav__item">
          <a href="/programs" className="nav__link">
            Programs
          </a>
        </li>
        {hasGallery && (
          <li className="nav__item">
            <a href="/gallery" className="nav__link">
              Gallery
            </a>
          </li>
        )}
        <li className="nav__item">
          <a href="/donate" className="nav__link">
            Donate
          </a>
        </li>
        <li className="nav__item">
          <a href="/contacts" className="nav__link">
            Contacts
          </a>
        </li>
        <li className="nav__item">
          <a href="/login" className="nav__link">
            Portal
          </a>
        </li>
      </ul>
    </nav>
  );
};
export default NavBar;
