// An applicant's own page, opened with the private link she got: documents, news and her letter.
// The key is after the # in the address, which browsers never send to a server.
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router";
import NavBar from "../../components/navbar/NavBar";
import Footer from "../../components/footer/Footer";
import { api } from "../../api/client";
import type { MyApplicationData } from "../../api/types";
import { COLLEGE_PHONE, COLLEGE_PHONE_LINK } from "../../utils/college";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import DocumentUploads from "./DocumentUploads";
import { applicantStatus, downloadLetter, keyHeader, missingKinds, uploadDocument } from "./applicationOptions";
import "./Apply.scss";

const MyApplication = () => {
  const { hash, state } = useLocation() as { hash: string; state: { justSent?: boolean } | null };
  const key = hash.slice(1);
  const [data, setData] = useState<MyApplicationData | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => setData(await api<MyApplicationData>("/applications/mine", { headers: keyHeader(key) })), [key]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Your application could not be opened.")));
  }, [load]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      window.prompt("Copy this link:", window.location.href);
    }
  };

  const missing = data ? missingKinds(data.documents) : [];
  return (
    <div>
      <NavBar />
      <main className="apply">
        {!data ? (
          <>
            <h2>Your application</h2>
            {error ? (
              <p className="apply__error" role="alert">{error} Phone: <a href={COLLEGE_PHONE_LINK}>{COLLEGE_PHONE}</a></p>
            ) : (
              <p>Loading your application…</p>
            )}
          </>
        ) : (
          <>
            <h2>Application {data.number}</h2>
            {state?.justSent && <p className="apply__success" role="status">Thank you, {data.name}. Your application was sent.</p>}
            <p className="apply__note">
              Keep this page's link: it is the only way back here. {data.hasEmail && "We also emailed it to you. "}Only share it with people you trust.{" "}
              <button type="button" className="apply__link" onClick={copyLink}>{copied ? "Link copied" : "Copy the link"}</button>
            </p>

            <section className="apply__card">
              <h3>{applicantStatus[data.status]}</h3>
              <p>{data.name} · {data.programme} · {data.intake} intake · Sent {formatDate(data.sentAt)}</p>
              {data.message && <p className="apply__message"><strong>From the college:</strong> {data.message}</p>}
              {data.status === "admitted" && (
                <>
                  <p>Your admission number is <strong>{data.admissionNo}</strong>.{data.reportOn && <> Please report to the college on <strong>{formatDate(data.reportOn)}</strong>.</>}</p>
                  <button type="button" className="apply__button" onClick={() => downloadLetter(key, data.number).catch((err) => setError(errorText(err, "The letter could not be opened.")))}>
                    Download your admission letter
                  </button>
                  {error && <p className="apply__error" role="alert">{error}</p>}
                </>
              )}
            </section>

            {(data.fee || (data.feeAmount > 0 && data.canUpload)) && (
              <section className="apply__card">
                <h3>Application fee</h3>
                {data.fee ? (
                  <p>KES {data.fee.amount.toLocaleString("en-KE")} received on {formatDate(data.fee.date)}, receipt {data.fee.receiptNo}. Thank you.</p>
                ) : (
                  <p>KES {data.feeAmount.toLocaleString("en-KE")}, not paid yet. {data.howToPay}</p>
                )}
              </section>
            )}

            <section className="apply__card">
              <h3>Your documents</h3>
              {data.canUpload && (
                <p>{missing.length > 0 ? "Add a clear photo or a PDF of each. You can come back later, or bring copies to the college." : "We have everything we need for now."}</p>
              )}
              <DocumentUploads
                documents={data.documents}
                canUpload={data.canUpload}
                canRemove={data.canUpload}
                showName={(document) => document.name}
                upload={(kind, file) => uploadDocument("/applications/mine/documents", kind, file, keyHeader(key))}
                remove={async (id) => { await api(`/applications/mine/documents/${id}`, { method: "DELETE", headers: keyHeader(key) }); }}
                onChange={load}
              />
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default MyApplication;
