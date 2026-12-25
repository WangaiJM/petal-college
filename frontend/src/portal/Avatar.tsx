// A person's photo in a circle, or their initials when there is none (or it can't be loaded).
import { useState } from "react";
import { initialsOf } from "./initials";

type Props = {
  name: string;
  className: string; // sets the size and colours, e.g. "portal__avatar"
  photoUrl?: string;
};

const Avatar = ({ name, className, photoUrl }: Props) => {
  const [failedUrl, setFailedUrl] = useState("");
  if (photoUrl && photoUrl !== failedUrl) {
    return (
      <img className={`${className} avatar-photo`} src={photoUrl} alt="" loading="lazy" onError={() => setFailedUrl(photoUrl)} />
    );
  }
  return (
    <span className={className} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
};

export default Avatar;
