// What search engines and link previews are told about each public page. Every page has two
// editable fields, `seoTitle` and `seoDescription`; components/PageSeo puts them in the page's head.

// The website's public address, for links in search engines and link previews.
export const SITE_URL = "https://petalladiesvtc.ac.ke";

// The editor section added to every public page.
export const seoSection = {
  title: "Search engines (Google)",
  fields: [
    {
      key: "seoTitle" as const,
      label: "Search title",
      type: "text" as const,
      help: "Shown as the link in Google and on the browser tab. Best under 60 characters, with the college's name.",
    },
    {
      key: "seoDescription" as const,
      label: "Search description",
      type: "text" as const,
      help: "The line of text under the link in Google. Best 120 to 160 characters.",
    },
  ],
};

export type SeoValues = { seoTitle: string; seoDescription: string };
