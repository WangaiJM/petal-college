import NavBar from "../../components/navbar/NavBar";
import Banner from "../../components/banner/Banner";
import WelcomeSection from "../../components/welcome/WelcomeSection";
import Footer from "../../components/footer/Footer";
import PageLoading from "../../siteContent/PageLoading";
import { donatePage } from "../../siteContent/pages/donatePage";
import { usePageContent } from "../../siteContent/usePageContent";

import "./Donate.scss";

const Donate = () => {
  const c = usePageContent(donatePage);

  return (
    <>
      <NavBar />
      {!c ? (
        <PageLoading />
      ) : (
        <>
          <Banner bannerTitle="donate" image={c.bannerImage} title={c.bannerTitle} />
          <WelcomeSection title={c.heading} text={c.text} image={c.image} imageAlt={c.imageAlt} />
        </>
      )}
      <Footer />
    </>
  );
};
export default Donate;
