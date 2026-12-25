import { useEffect } from "react";
import { useLocation } from "react-router";

import AppRoutes from "./routes/AppRoutes";
import { isPublicPage } from "./protect";

const App = () => {
  const { pathname } = useLocation();

  // Text can be selected in the portal but not on the public pages (see index.scss).
  useEffect(() => {
    document.body.classList.toggle("public-page", isPublicPage(pathname));
  }, [pathname]);

  return (
    <div>
      <AppRoutes />
    </div>
  );
};
export default App;
