import "./Card.scss";

type Props = {
  image?: string;
  img_alt?: string;
  title: string;
  description: string;
};

const Card = ({ image, img_alt, title, description }: Props) => {
  return (
    <div className="card">
      {image && <img src={image} alt={img_alt} className="card__image" />}

      <div className="card__content">
        <h2 className="card__title">{title}</h2>
        <p className="card__description">{description}</p>
      </div>
    </div>
  );
};
export default Card;
