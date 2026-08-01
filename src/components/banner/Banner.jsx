import "./Banner.scss";

const Banner = ({ bannerTitle, title, message }) => {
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
