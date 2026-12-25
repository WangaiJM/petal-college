// The page where someone applies to join the college.
import { useEffect, useState } from "react";
import NavBar from "../../components/navbar/NavBar";
import Footer from "../../components/footer/Footer";
import { api } from "../../api/client";
import type { ApplicationFormData } from "../../api/types";
import { COLLEGE_PHONE, COLLEGE_PHONE_LINK } from "../../utils/college";
import ApplyForm from "./ApplyForm";
import "./Apply.scss";

const Apply = () => {
  const [form, setForm] = useState<ApplicationFormData | null>(null);
  const [failed, setFailed] = useState("");

  useEffect(() => {
    api<ApplicationFormData>("/applications/form")
      .then(setForm)
      .catch((err) => setFailed(err instanceof Error ? err.message : "The form could not be loaded."));
  }, []);

  const call = <>Please call <a href={COLLEGE_PHONE_LINK}>{COLLEGE_PHONE}</a> or visit the college.</>;
  return (
    <div>
      <NavBar />
      <main className="apply">
        <h2>Apply to join</h2>
        {failed ? (
          <p className="apply__error" role="alert">{failed} {call}</p>
        ) : !form ? (
          <p>Loading the form…</p>
        ) : !form.open || form.programmes.length === 0 ? (
          <p>Online applications are closed right now. {call}</p>
        ) : (
          <>
            <p>
              Petal Ladies VTC is a college for women. Fill in the form below; you add copies of your documents on the next page.
              {form.feeAmount > 0 && ` There is an application fee of KES ${form.feeAmount.toLocaleString("en-KE")}, which is not refunded.`}
            </p>
            <ApplyForm form={form} />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Apply;
