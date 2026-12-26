import NavBar from "./../../components/navbar/NavBar";
import Footer from "./../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { Paragraphs } from "../../siteContent/RichText";
import { contactHref, safeMapUrl, splitLines } from "../../siteContent/contentHelpers";
import { contactsPage } from "../../siteContent/pages/contactsPage";
import { usePageContent } from "../../siteContent/usePageContent";

import { FaPhoneAlt, FaEnvelope, FaMapMarkerAlt } from "react-icons/fa";

import ContactForm from "./ContactForm";
import "./Contacts.scss";

// A phone number, an email address or a place, each with its own icon.
const Detail = ({ text }: { text: string }) => {
  const href = contactHref(text);
  const Icon = href?.startsWith("tel:") ? FaPhoneAlt : href?.startsWith("mailto:") ? FaEnvelope : FaMapMarkerAlt;
  return (
    <div className="contact__info-item">
      <Icon /> {href ? <a href={href}>{text}</a> : <span>{text}</span>}
    </div>
  );
};

const Contacts = () => {
  const c = usePageContent(contactsPage);
  const mapUrl = c && safeMapUrl(c.mapUrl);

  return (
    <div>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          {mapUrl && (
            <div className="banner">
              <iframe
                src={mapUrl}
                width="100%"
                height="450"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Petal Ladies VTC Map"
              ></iframe>
            </div>
          )}
          <main>
            <div className="container">
              <section className="contact">
                <div className="contact__form">
                  <h2>{c.formHeading}</h2>
                  <Paragraphs text={c.formText} />
                  <ContactForm />
                </div>

                <div className="contact__info">
                  <h2>{c.infoHeading}</h2>
                  {splitLines(c.details).map((line) => (
                    <Detail key={line} text={line} />
                  ))}
                </div>
              </section>
            </div>
          </main>
        </>
      )}
      <Footer />
    </div>
  );
};
export default Contacts;
