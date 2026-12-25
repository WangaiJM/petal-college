// A trainee's own CDACC registrations, official results and certificates, or those of a
// guardian's trainees.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { OfficialRecord } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import CertificateList from "./CertificateList";
import OfficialList from "./OfficialList";

type Mine = OfficialRecord & { traineeId: string; name: string; admissionNo: string; cdaccRegNo?: string };

const MyCdacc = () => {
  const { user } = useAuth();
  const isTrainee = user?.role === "trainee";
  const [trainees, setTrainees] = useState<Mine[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ trainees: Mine[] }>("/cdacc/mine")
      .then((data) => setTrainees(data.trainees))
      .catch((err) => setError(errorText(err, "Could not load the CDACC results.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>{isTrainee ? "My CDACC Results" : "CDACC Results"}</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !trainees ? (
        <p className="portal-muted">Loading CDACC results…</p>
      ) : trainees.length === 0 ? (
        <p className="portal-muted">
          {isTrainee
            ? "Your college record is not linked to this login yet. Please contact the college office."
            : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        <>
          {trainees.map((t) => (
            <section key={t.traineeId} className="portal-card">
              <h3>{t.name}</h3>
              <p className="portal-muted">{[t.admissionNo, t.cdaccRegNo && `CDACC registration no. ${t.cdaccRegNo}`].filter(Boolean).join(" · ")}</p>
              <OfficialList entries={t.entries} />
              {t.certificates.length > 0 && (
                <>
                  <h4 className="results-list__title">Certificates</h4>
                  <CertificateList certificates={t.certificates} />
                </>
              )}
            </section>
          ))}
          <p className="portal-muted">The college typed these in from what TVET CDACC sent. If something looks wrong, contact the college office.</p>
        </>
      )}
    </div>
  );
};

export default MyCdacc;
