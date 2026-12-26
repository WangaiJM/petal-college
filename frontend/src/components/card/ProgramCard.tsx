import type { PublicCourse } from "../../api/types";
import { mediaUrl } from "../../siteContent/contentHelpers";
import { useSite } from "../../siteContent/usePageContent";
import "./ProgramCard.scss";

type Props = {
  course: PublicCourse;
  noFees: string; // shown when the course has no fee structure yet
};

const kes = (amount: number) => `${amount.toLocaleString("en-KE")} KES`;

// The front shows the course, the back its fees. It turns over when pointed at, tapped, or
// reached with the Tab key.
const ProgramCard = ({ course, noFees }: Props) => {
  const { logo } = useSite();
  const { fees } = course;
  const facts = [course.level && `CDACC Level ${course.level}`, course.duration].filter(Boolean).join(" · ");

  return (
    <div className="courseCard" tabIndex={0}>
      <div className="courseCard__inner">
        <div className="courseCard__front">
          {course.picture && <img src={mediaUrl(course.picture)} alt="" className="courseCard__image" loading="lazy" />}
          <div className="courseCard__front-content">
            <h2 className="courseCard__front-title">{course.name}</h2>
            {facts && <p className="courseCard__facts">{facts}</p>}
            <p className="courseCard__front-description">{course.description}</p>
          </div>
          <span className="courseCard__flip-hint">Hover or tap to see fees →</span>
        </div>

        <div className="courseCard__back">
          <div className="courseCard__back-header">
            <img src={mediaUrl(logo)} alt="" className="courseCard__back-logo" />
            <h3 className="courseCard__back-title">{fees ? fees.title : "Course Fees"}</h3>
          </div>

          <div className="courseCard__back-body">
            {!fees && <p className="fee__none">{noFees}</p>}
            {fees?.lines.map((line) => (
              <div key={line.name} className="fee__item">
                <p className="fee__line">
                  <span className="fee__label">{line.name}</span>
                  <span className="fee__amount">{kes(line.amount)}</span>
                </p>
              </div>
            ))}
            {fees?.total !== undefined && (
              <div className="fee__item fee__item--highlight">
                <p className="fee__line">
                  <span className="fee__label">Total</span>
                  <span className="fee__amount">{kes(fees.total)}</span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProgramCard;
