import ButtonTop from "../buttonTop/ButtonTop";
import OfficePhone from "../OfficePhone";
import { contactHref, safeHref, splitLines } from "../../siteContent/contentHelpers";
import { useSite } from "../../siteContent/usePageContent";

import { FaFacebookF } from "react-icons/fa";
import { FaTwitter } from "react-icons/fa";
import { FaInstagram } from "react-icons/fa";
import { FaYoutube } from "react-icons/fa";

import "./Footer.scss";
const Footer = () => {
  const site = useSite();
  // Only the ones the college has a page on.
  const socials = [
    { name: "Facebook", href: safeHref(site.facebook), Icon: FaFacebookF },
    { name: "Twitter", href: safeHref(site.twitter), Icon: FaTwitter },
    { name: "Instagram", href: safeHref(site.instagram), Icon: FaInstagram },
    { name: "YouTube", href: safeHref(site.youtube), Icon: FaYoutube },
  ].filter((social) => social.href);

  return (
    <div className="footer">
      <h2 className="footer__title">{site.collegeName}</h2>
      <div className="container">
        <div className="footer__info">
          <div className="footer__address">
            {splitLines(site.address).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <div className="footer__contacts">
            <p>
              <strong>Phone: </strong><OfficePhone />
            </p>
            <p>
              <strong>Email: </strong><a href={contactHref(site.email)}>{site.email}</a>
            </p>
          </div>
        </div>
        <div className="footer__links">
          <h2 className="footer__links-title">Useful Links</h2>
          <ul className="footer__items">
            <li className="footer__item">
              <a href="/about">About Us</a>
            </li>
            <li className="footer__item">
              <a href="/admissions">Admissions</a>
            </li>
            <li className="footer__item">
              <a href="/programs">Our Courses</a>
            </li>
          </ul>
        </div>
        <div className="footer__dept">
          <h2 className="footer__dept-title">Departments</h2>
          <ul className="footer__items">
            {splitLines(site.departments).map((name) => (
              <li key={name} className="footer__item">
                <a href="/programs">{name}</a>
              </li>
            ))}
          </ul>
        </div>
        {socials.length > 0 && (
          <div className="footer__socials">
            <h2 className="footer__socials-title">Socials</h2>
            <ul className="footer__socials-items">
              {socials.map(({ name, href, Icon }) => (
                <li key={name} className="footer__socials-item">
                  <a href={href} target="_blank" rel="noopener" aria-label={name}>
                    <Icon />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="footer__copyright">
        <p>Copyright &copy; {new Date().getFullYear()}</p>
      </div>
      <ButtonTop />
    </div>
  );
};
export default Footer;
