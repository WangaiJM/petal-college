// One trainee's released results, unit by unit, with every attempt.
import { Fragment } from "react";
import type { TraineeReport, UnitResults } from "../../api/types";
import { formatDate } from "../../utils/date";
import { moduleName } from "../programmes/programmeOptions";
import { markText, outcomeClass, outcomeName, reportUrl } from "./assessmentOptions";

type Props = { report: TraineeReport };

const ResultsList = ({ report }: Props) => {
  const groups: { title: string; units: UnitResults[] }[] = report.modules.map((_, i) => ({
    title: moduleName(report.modules, i + 1),
    units: report.units.filter((u) => u.unit.moduleNumber === i + 1),
  }));
  groups.push({ title: "Units from an earlier programme", units: report.otherUnits });

  if (report.units.length === 0 && report.otherUnits.length === 0) {
    return <p className="portal-muted">There are no units to show yet.</p>;
  }

  // Units of earlier modules she has not passed yet: they stay on her list as her cohort moves on.
  const carried = report.units.filter((u) => u.unit.moduleNumber < (report.currentModule ?? 1) && u.attempts.at(-1)?.result.outcome !== "competent");

  return (
    <>
      <p>
        Competent in <strong>{report.competentCount} of {report.units.length}</strong> units ·{" "}
        <a href={reportUrl(report.traineeId)} target="_blank" rel="noreferrer">Progress report (PDF)</a>
      </p>
      {carried.length > 0 && (
        <p className="portal-notice">Outstanding from earlier modules: {carried.map((u) => u.unit.name).join(", ")}</p>
      )}
      {groups.filter((g) => g.units.length > 0).map((group) => (
        <Fragment key={group.title}>
          <h4 className="results-list__title">{group.title}</h4>
          <ul className="results-list">
            {group.units.map(({ unit, attempts, waiting }) => (
              <li key={unit.id}>
                <div>
                  {unit.name}
                  <br />
                  <small className="portal-muted">{unit.code}</small>
                </div>
                <div>
                  {attempts.length === 0 && !waiting && <span className="portal-muted">No result yet</span>}
                  {attempts.map(({ number, result, comment, releasedAt }) => (
                    <div key={number} className="results-list__attempt">
                      <span className={outcomeClass(result.outcome)}>{outcomeName(result.outcome)}</span>{" "}
                      <strong>{result.overall}%</strong>
                      {result.grade && ` · ${result.grade}`}
                      {attempts.length > 1 && ` · Attempt ${number}`}
                      <br />
                      <small className="portal-muted">
                        {result.items.map((i) => `${i.name} ${i.absent ? "absent" : `${markText(i)}/${i.outOf}`}`).join(" · ")} · {formatDate(releasedAt)}
                        {result.reasons.length > 0 && <><br />{result.reasons.join(". ")}</>}
                        {comment && <><br />“{comment}”</>}
                      </small>
                    </div>
                  ))}
                  {waiting && <small className="portal-muted">Marks entered, not released yet</small>}
                </div>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </>
  );
};

export default ResultsList;
