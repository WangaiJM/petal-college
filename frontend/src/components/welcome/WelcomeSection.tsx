import { mediaUrl } from "../../siteContent/contentHelpers";
import { Paragraphs } from "../../siteContent/RichText";
import "./WelcomeSection.scss";

type Props = {
  title: string;
  text: string; // a blank line starts a new paragraph
  image: string;
  imageAlt: string;
};

const WelcomeSection = ({ title, text, image, imageAlt }: Props) => {
  return (
    <div className="welcome">
      <div className="container">
        <div className="welcome__content">
          <h2 className="welcome__title">{title}</h2>
          <div className="welcome__message">
            <Paragraphs text={text} />
          </div>
        </div>
        {image && (
          <div className="welcome__image">
            <img src={mediaUrl(image)} alt={imageAlt} />
          </div>
        )}
      </div>
    </div>
  );
};
export default WelcomeSection;
