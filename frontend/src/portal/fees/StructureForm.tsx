// Sets what one programme and year of study pays in one or more terms.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { FeeItem } from "../../api/types";
import { errorText } from "../../utils/errors";
import FeeItemsEditor from "./FeeItemsEditor";
import { terms, toEdits, toItems } from "./feeOptions";

type Props = {
  programmeId: string;
  programmeName: string;
  year: number;
  yearOfStudy: number;
  term: number; // the one that was opened
  items: FeeItem[];
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const StructureForm = ({ programmeId, programmeName, year, yearOfStudy, term, items, onSaved, onCancel }: Props) => {
  const [edits, setEdits] = useState(items.length > 0 ? toEdits(items) : [{ name: "Tuition", amount: "" }, { name: "Lunch", amount: "" }]);
  const [picked, setPicked] = useState([term]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggle = (t: number) => setPicked(picked.includes(t) ? picked.filter((p) => p !== t) : [...picked, t]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (edits.length === 0 && !window.confirm("There are no items, so the fees for these terms will be removed. Go on?")) return;
    setSaving(true);
    setError("");
    try {
      const body = { programmeId, year, yearOfStudy, terms: picked, items: toItems(edits) };
      onSaved((await api<{ message: string }>("/fees/structures", { method: "PUT", body })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the fees."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{programmeName}, year {yearOfStudy}</h3>
      <FeeItemsEditor items={edits} onChange={setEdits} />
      <fieldset className="fee-terms portal-form__note">
        <legend>Save for {year}</legend>
        {terms.map((t) => (
          <label key={t}><input type="checkbox" checked={picked.includes(t)} onChange={() => toggle(t)} /> Term {t}</label>
        ))}
      </fieldset>
      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving || picked.length === 0}>{saving ? "Saving…" : "Save fees"}</button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default StructureForm;
