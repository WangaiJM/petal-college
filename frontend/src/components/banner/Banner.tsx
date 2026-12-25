import "./Banner.scss";

type Props = {
  bannerTitle: string; // picks the background picture, e.g. "home" → .banner-home
  title?: string;
  message?: string;
};

const Banner = ({ bannerTitle, title, message }: Props) => {
  return (
    <div className={`banner banner-${bannerTitle}`}>
      <h2 className="banner__title">{title}</h2>
      <p className="banner__message">{message}</p>

      <a
        href="https://petalgirlsschool.ac.ke/"
        target="_blank"
        className="banner__button"
      >
        Visit Petal Girls Senior School
      </a>
    </div>
  );
};
export default Banner;
