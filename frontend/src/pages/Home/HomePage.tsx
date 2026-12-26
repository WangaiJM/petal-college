import NavBar from "../../components/navbar/NavBar";
import Banner from "../../components/banner/Banner";
import WelcomeSection from "../../components/welcome/WelcomeSection";
import Card from "../../components/card/Card";
import NewsSection from "../../components/NewsSection/NewsSection";
import EventsSection from "../../components/EventsSection/EventsSection";
import Partners from "../../components/partners/Partners";
import Footer from "../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { mediaUrl } from "../../siteContent/contentHelpers";
import { homePage } from "../../siteContent/pages/homePage";
import { usePageContent } from "../../siteContent/usePageContent";

import "./HomePage.scss";

const HomePage = () => {
  const c = usePageContent(homePage);

  return (
    <>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          <Banner bannerTitle="home" image={c.bannerImage} title={c.bannerTitle} message={c.bannerText} />
          <WelcomeSection title={c.welcomeHeading} text={c.welcomeText} image={c.welcomeImage} imageAlt={c.welcomeImageAlt} />

          {c.courses.length > 0 && (
            <section className="courses">
              <div className="container">
                <h3 className="courses__subtitle">{c.coursesLabel}</h3>
                <h2 className="courses__title">{c.coursesHeading}</h2>
                <div className="courses__card-container">
                  {c.courses.map((course, index) => (
                    <Card key={index} title={course.title} description={course.text} image={mediaUrl(course.image)} img_alt="" />
                  ))}
                </div>
              </div>
            </section>
          )}

          <div className="container">
            <NewsSection />
            <EventsSection />
          </div>

          <Partners />
        </>
      )}
      <Footer />
    </>
  );
};
export default HomePage;
