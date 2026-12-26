import NavBar from "./../../components/navbar/NavBar";
import Banner from "./../../components/banner/Banner";
import Footer from "./../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { Inline, Paragraphs } from "../../siteContent/RichText";
import { contactHref, splitLines } from "../../siteContent/contentHelpers";
import { admissionsPage } from "../../siteContent/pages/admissionsPage";
import { usePageContent } from "../../siteContent/usePageContent";

import {
  MdCalendarToday,
  MdSchool,
  MdHowToReg,
  MdPayment,
  MdContactPhone,
} from "react-icons/md";
import { AiOutlineFileText } from "react-icons/ai";

import "./Admissions.scss";

const Items = ({ text }: { text: string }) => (
  <ul>
    {splitLines(text).map((line, index) => (
      <li key={index}>
        <Inline text={line} />
      </li>
    ))}
  </ul>
);

const Admissions = () => {
  const c = usePageContent(admissionsPage);

  return (
    <div>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          <Banner bannerTitle="admissions" image={c.bannerImage} title={c.bannerTitle} />
          <main className="admissions">
            <section className="admissions__section">
              <h2>{c.introHeading}</h2>
              <Paragraphs text={c.introText} />
            </section>

            <section className="admissions__section">
              <h3>
                <MdCalendarToday /> {c.intakesHeading}
              </h3>
              <Items text={c.intakes} />
            </section>

            <section className="admissions__section">
              <h3>
                <MdSchool /> {c.requirementsHeading}
              </h3>
              <Items text={c.requirements} />
            </section>

            <section className="admissions__section">
              <h3>
                <MdHowToReg /> {c.applyHeading}
              </h3>
              <ol>
                {splitLines(c.applySteps).map((step, index) => (
                  <li key={index}>
                    <Inline text={step} />
                    {step.endsWith(":") && <Items text={c.documents} />}
                  </li>
                ))}
              </ol>
              {c.applyButton && (
                <a href="/apply" className="admissions__apply">
                  {c.applyButton}
                </a>
              )}
            </section>

            <section className="admissions__section">
              <h3>
                <MdPayment /> {c.feesHeading}
              </h3>
              <Paragraphs text={c.feesText} />
            </section>

            <section className="admissions__section admissions__contact">
              <h3>
                <AiOutlineFileText /> {c.contactHeading}
              </h3>
              {c.contactPhone && (
                <p>
                  <MdContactPhone /> <strong>Phone:</strong> <a href={contactHref(c.contactPhone)}>{c.contactPhone}</a>
                </p>
              )}
              {c.contactEmail && (
                <p>
                  <AiOutlineFileText /> <strong>Email:</strong> <a href={contactHref(c.contactEmail)}>{c.contactEmail}</a>
                </p>
              )}
              {c.contactVisit && (
                <p>
                  <MdSchool /> <strong>Visit:</strong> {c.contactVisit}
                </p>
              )}
            </section>
          </main>
        </>
      )}
      <Footer />
    </div>
  );
};

export default Admissions;
