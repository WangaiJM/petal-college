// Picks a staff member.
import type { Trainer } from "../../api/types";

type Props = {
  trainers: Trainer[];
  value: string;
  currentName?: string; // who is set now, shown even if their account has since been switched off
  label?: string; // for screen readers, when there is no visible label
  disabled?: boolean;
  onChange: (trainerId: string) => void;
};

const TrainerSelect = ({ trainers, value, currentName, label, disabled, onChange }: Props) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} disabled={disabled}>
    <option value="">Nobody yet</option>
    {value && !trainers.some((t) => t.id === value) && <option value={value}>{currentName}</option>}
    {trainers.map((t) => (
      <option key={t.id} value={t.id}>
        {t.name}
        {t.position ? ` · ${t.position}` : ""}
      </option>
    ))}
  </select>
);

export default TrainerSelect;
