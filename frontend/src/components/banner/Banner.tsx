import { mediaUrl, safeHref } from "../../siteContent/contentHelpers";
import { useSite } from "../../siteContent/usePageContent";
import "./Banner.scss";

type Props = {
  bannerTitle: string; // the page's own picture in Banner.scss, e.g. "home" → .banner-home
  image: string; // a picture uploaded in the portal is shown instead
  title?: string;
  message?: string;
};

const Banner = ({ bannerTitle, image, title, message }: Props) => {
  const site = useSite();
  const uploaded = image.startsWith("media:") ? { backgroundImage: `url("${mediaUrl(image)}")` } : undefined;
  const link = safeHref(site.schoolLink);

  return (
    <div className={`banner banner-${bannerTitle}`} style={uploaded}>
      <h2 className="banner__title">{title}</h2>
      <p className="banner__message">{message}</p>

      {site.schoolButton && link && (
        <a href={link} target="_blank" rel="noopener" className="banner__button">
          {site.schoolButton}
        </a>
      )}
    </div>
  );
};
export default Banner;
