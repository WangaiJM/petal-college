// Active trainees in each programme, as bars. Names and numbers are written out, so nothing is hidden.
type Programme = { name: string; count: number };
type Props = { programmes: Programme[] };

const MOST = 7; // more than this and the smallest are added together

const TraineesByProgramme = ({ programmes }: Props) => {
  const rest = programmes.slice(MOST);
  const rows = rest.length > 1 ? [...programmes.slice(0, MOST), { name: `${rest.length} others`, count: rest.reduce((sum, p) => sum + p.count, 0) }] : programmes;
  const highest = Math.max(...rows.map((p) => p.count), 1);
  return (
    <section className="dash-card">
      <div className="dash-card__head">
        <h3>Trainees by programme</h3>
      </div>
      {rows.length === 0 ? (
        <p className="portal-muted">There are no active trainees yet.</p>
      ) : (
        <ul className="bars">
          {rows.map(({ name, count }) => (
            <li key={name}>
              <span className="bars__name">{name}</span>
              <span className="bars__plot">
                <span className="bars__bar" style={{ width: `${(count / highest) * 100}%` }} />
                <span className="bars__value">{count}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default TraineesByProgramme;
