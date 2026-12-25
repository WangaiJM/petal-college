import { useEffect, useState } from "react";

import { FaLongArrowAltUp } from "react-icons/fa";

import "./ButtonTop.scss";

const ButtonTop = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const toggleVisibility = () => {
      setIsVisible(window.scrollY > 100);
    };

    window.addEventListener("scroll", toggleVisibility);
    return () => window.removeEventListener("scroll", toggleVisibility);
  }, []);

  const toTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div>
      {isVisible && (
        <button className="togglebtn" onClick={toTop}>
          <FaLongArrowAltUp />
        </button>
      )}
    </div>
  );
};
export default ButtonTop;
