// The courses the college offers now, with their fees. Both come from the portal: Academics →
// Programmes and Fees → Fee Structures, so they are typed only once.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { PublicCourse } from "../../api/types";
import OfficePhone from "../../components/OfficePhone";
import NavBar from "./../../components/navbar/NavBar";
import Footer from "./../../components/footer/Footer";
import ProgramCard from "../../components/card/ProgramCard";
import PageLoading from "../../siteContent/PageLoading";
import { Paragraphs } from "../../siteContent/RichText";
import { programsPage } from "../../siteContent/pages/programsPage";
import { usePageContent } from "../../siteContent/usePageContent";

import "./Programs.scss";

const Programs = () => {
  const c = usePageContent(programsPage);
  const [courses, setCourses] = useState<PublicCourse[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<{ courses: PublicCourse[] }>("/site/courses")
      .then((data) => setCourses(data.courses))
      .catch(() => setFailed(true));
  }, []);

  return (
    <>
      <NavBar />
      {!c || (!courses && !failed) ? (
        <PageLoading />
      ) : (
        <main className="container programs">
          {c.heading && <h2 className="programs__heading">{c.heading}</h2>}
          <Paragraphs text={c.intro} className="programs__text" />
          {!courses || courses.length === 0 ? (
            <p className="programs__text">
              {failed ? "The courses can't be shown right now." : "The list of courses is being updated."} Please call{" "}
              <OfficePhone /> to ask about them.
            </p>
          ) : (
            <div className="courseGrid">
              {courses.map((course) => (
                <ProgramCard key={course.id} course={course} noFees={c.noFees} />
              ))}
            </div>
          )}
          <Paragraphs text={c.feesNote} className="programs__text" />
        </main>
      )}
      <Footer />
    </>
  );
};
export default Programs;
