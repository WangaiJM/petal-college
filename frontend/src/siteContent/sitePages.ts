// Every editable website page, in the order the portal lists them.
import { aboutPage } from "./pages/aboutPage";
import { admissionsPage } from "./pages/admissionsPage";
import { contactsPage } from "./pages/contactsPage";
import { donatePage } from "./pages/donatePage";
import { galleryPage } from "./pages/galleryPage";
import { homePage } from "./pages/homePage";
import { programsPage } from "./pages/programsPage";
import { sitePage } from "./pages/sitePage";
import type { SitePage } from "./siteContentTypes";

export const sitePages = [
  homePage,
  aboutPage,
  admissionsPage,
  programsPage,
  galleryPage,
  donatePage,
  contactsPage,
  sitePage,
] as unknown as SitePage[];

// The pages with their own address (everything except the header and footer).
export const publicPages = sitePages.filter((page) => page.path);
