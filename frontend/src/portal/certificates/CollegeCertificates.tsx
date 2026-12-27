// The college's own certificates for its short courses. (Those from CDACC are under CDACC.)
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import type { CollegeCertificatesData } from "../../api/types";
import { errorText } from "../../utils/errors";
import IssueCertificates from "./IssueCertificates";
import IssuedCertificates from "./IssuedCertificates";

const CollegeCertificates = () => {
  const [data, setData] = useState<CollegeCertificatesData | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // a new form after each change

  const load = useCallback(async () => setData(await api<CollegeCertificatesData>("/certificates")), []);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the certificates.")));
  }, [load]);

  const changed = (text: string) => {
    setMessage(text);
    setError("");
    load()
      .then(() => setVersion((v) => v + 1))
      .catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
  };

  return (
    <div>
      <div className="portal-heading"><h2>Short Course Certificates</h2></div>
      <p>The college's own certificates, for trainees who have completed a short course. Certificates from TVET CDACC are under CDACC → Certificates.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading certificates…</p>
      ) : (
        <>
          <IssueCertificates key={version} ready={data.ready} today={data.today} onDone={changed} />
          <IssuedCertificates certificates={data.issued} today={data.today} onDone={changed} />
        </>
      )}
    </div>
  );
};

export default CollegeCertificates;
