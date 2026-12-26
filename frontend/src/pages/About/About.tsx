import NavBar from "../../components/navbar/NavBar";
import Banner from "../../components/banner/Banner";
import WelcomeSection from "../../components/welcome/WelcomeSection";
import Partners from "../../components/partners/Partners";
import Footer from "../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { Paragraphs } from "../../siteContent/RichText";
import { aboutPage } from "../../siteContent/pages/aboutPage";
import { usePageContent } from "../../siteContent/usePageContent";

import "./About.scss";

const About = () => {
  const c = usePageContent(aboutPage);

  return (
    <div>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          <Banner bannerTitle="about" image={c.bannerImage} title={c.bannerTitle} />
          <WelcomeSection title={c.introHeading} text={c.introText} image={c.introImage} imageAlt={c.introImageAlt} />
          <div className="container">
            <article className="mission">
              <div className="mission__card">
                <h2 className="mission__card-title">{c.missionHeading}</h2>
                <Paragraphs text={c.missionText} />
              </div>
              <div className="mission__card">
                <h2 className="mission__card-title">{c.visionHeading}</h2>
                <Paragraphs text={c.visionText} />
              </div>
            </article>
          </div>
          <Partners />
        </>
      )}
      <Footer />
    </div>
  );
};
export default About;
