import { useEffect } from "react";
import { useLocation } from "react-router";

import AuthProvider from "./auth/AuthProvider";
import AppRoutes from "./routes/AppRoutes";
import { isPublicPage } from "./protect";

const App = () => {
  const { pathname } = useLocation();

  // Text can be selected in the portal but not on the public pages (see index.scss).
  useEffect(() => {
    document.body.classList.toggle("public-page", isPublicPage(pathname));
  }, [pathname]);

  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
};
export default App;
