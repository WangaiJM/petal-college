type Props = { years: number[]; year: number; onChange: (year: number) => void };

const YearPicker = ({ years, year, onChange }: Props) => (
  <div className="portal-toolbar">
    <select aria-label="Year" value={year} onChange={(e) => onChange(Number(e.target.value))}>
      {(years.includes(year) ? years : [year, ...years]).map((y) => <option key={y} value={y}>{y}</option>)}
    </select>
  </div>
);

export default YearPicker;
