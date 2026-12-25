// A person's initials in a circle. Photos are added with trainee records (Phase 3).
type Props = {
  name: string;
  className: string; // sets the size and colours, e.g. "portal__avatar"
};

const Avatar = ({ name, className }: Props) => {
  const words = name.split(/\s+/).filter(Boolean);
  const initials = words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span className={className} aria-hidden="true">
      {initials}
    </span>
  );
};

export default Avatar;
