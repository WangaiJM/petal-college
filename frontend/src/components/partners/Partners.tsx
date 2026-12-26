import { mediaUrl, splitLines } from "../../siteContent/contentHelpers";
import { useSite } from "../../siteContent/usePageContent";
import "./Partners.scss";

const Partners = () => {
  const site = useSite();
  const logos = site.partnerLogos.filter((partner) => partner.logo);
  const names = splitLines(site.partnerNames);
  if (logos.length === 0 && names.length === 0) return null;

  return (
    <section className="partners">
      <h2 className="partners__title">{site.partnersHeading}</h2>
      <div className="partners__grid">
        {logos.map((partner, index) => (
          <div className="partners__logo-box" key={index}>
            <img src={mediaUrl(partner.logo)} alt={partner.name} className="partners__logo" />
          </div>
        ))}
      </div>
      <div className="center">
        {names.map((name) => (
          <p key={name}>
            <strong>{name}</strong>
          </p>
        ))}
      </div>
    </section>
  );
};

export default Partners;
