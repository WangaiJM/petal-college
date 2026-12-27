import bannerImage from "../../assets/images/fashion_design.jpg";
import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Gallery | Petal Ladies VTC, Naivasha",
  seoDescription: "Photos of trainees, classes and events at Petal Ladies Vocational Training Center in Naivasha, Kenya.",

  bannerImage,
  bannerTitle: "",
  heading: "Life at the College",
  intro: "",
};

export const galleryPage: SitePage<typeof defaults> = {
  id: "gallery",
  title: "Gallery",
  path: "/gallery",
  description: "The banner and heading. The albums and photos are under Website → Gallery.",
  sections: [
    {
      title: "Top of the page",
      fields: [
        { key: "bannerImage", label: "Banner picture", type: "image" },
        { key: "bannerTitle", label: "Words on the banner (optional)", type: "text" },
        { key: "heading", label: "Heading", type: "text" },
        { key: "intro", label: "Introduction (optional)", type: "paragraphs" },
      ],
    },
    seoSection,
  ],
  defaults,
};
