import "./WelcomeSection.scss";

type Props = {
  title: string;
  message: string[]; // one entry per paragraph
  image: string;
  img_alt: string;
};

const WelcomeSection = ({ title, message, image, img_alt }: Props) => {
  return (
    <div className="welcome">
      <div className="container">
        <div className="welcome__content">
          <h2 className="welcome__title">{title}</h2>
          <div className="welcome__message">
            {message.map((para, index) => (
              <p key={index}>{para}</p>
            ))}
          </div>
        </div>
        <div className="welcome__image">
          <img src={image} alt={img_alt} />
        </div>
      </div>
    </div>
  );
};
export default WelcomeSection;
