// Keeps the browser tab title and what search engines read in step with the page being shown.
import { useEffect } from "react";
import { useLocation } from "react-router";
import { isPublicPage } from "../../protect";
import { SITE_URL, type SeoValues } from "../../siteContent/seo";
import { publicPages } from "../../siteContent/sitePages";
import type { SitePage } from "../../siteContent/siteContentTypes";
import { usePageContent } from "../../siteContent/usePageContent";

const COLLEGE = "Petal Ladies VTC";

// Sets a <meta> tag in the head, adding it if it is missing. An empty text removes it.
function setMeta(attribute: "name" | "property", key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!content) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

function setTags(title: string, description: string, url: string) {
  document.title = title;
  setMeta("name", "description", description);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", url);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.appendChild(link);
  }
  link.href = url;
}

// One page's tags.
const PublicPageSeo = ({ page, path }: { page: SitePage; path: string }) => {
  const content = usePageContent(page) as Partial<SeoValues> | null;
  const title = content?.seoTitle?.trim() || COLLEGE;
  const description = content?.seoDescription?.trim() ?? "";
  const loaded = content !== null;

  useEffect(() => {
    if (loaded) setTags(title, description, SITE_URL + path);
  }, [loaded, title, description, path]);

  return null;
};

const PageSeo = () => {
  const { pathname } = useLocation();
  const path = pathname.replace(/\/+$/, "").toLowerCase() || "/"; // the footer has links like /About
  // An album uses the Gallery's words, at its own address.
  const page = publicPages.find((p) => p.path === path) ?? publicPages.find((p) => p.id === "gallery" && path.startsWith("/gallery/"));
  const listed = isPublicPage(path) && path !== "/application"; // an applicant's own page is private too

  useEffect(() => {
    setMeta("name", "robots", listed ? "index, follow" : "noindex, nofollow");
    if (!page) document.title = path === "/apply" ? `Apply | ${COLLEGE}` : isPublicPage(path) ? COLLEGE : `Portal | ${COLLEGE}`;
  }, [listed, page, path]);

  return page ? <PublicPageSeo key={page.id} page={page} path={path} /> : null;
};

export default PageSeo;
