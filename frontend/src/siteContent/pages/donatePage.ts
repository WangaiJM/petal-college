import bannerImage from "../../assets/images/donation.jpg";
import image from "../../assets/images/volunteer.jpg";
import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Donate | Petal Ladies VTC, Naivasha",
  seoDescription:
    "Help a young woman in Naivasha stay in college. Every donation to Petal Ladies VTC, no matter the amount, gives her a chance to learn a skill and support herself.",

  bannerImage,
  bannerTitle: "",

  heading: "Give Her a Chance—Transform a Life Today",
  text: [
    "At Petal Ladies VTC, we see the dreams in their eyes, determined ladies who long for an education but face unimaginable hardships. Many come from families struggling to afford a meal, let alone school fees. Some have lost parents, others are fighting against traditions that don’t believe in educating women. Yet, despite it all, they hold on to hope.",
    "Every donation, no matter the amount, gives these ladies a chance to stay in school, to dream bigger, to believe in themselves.",
    "💖 Donate now. Change a life forever.",
    "For donations or partnerships, please reach out to us at +254 795 017 139 or +254 723 819 205 You can also email us via petalghschool@gmail.com. Your kindness today will shape a girl’s tomorrow. Thank you for believing in them.",
  ].join("\n\n"),
  image,
  imageAlt: "A volunteer with the students",
};

export const donatePage: SitePage<typeof defaults> = {
  id: "donate",
  title: "Donate",
  path: "/donate",
  description: "The appeal to donors and how to reach the college.",
  sections: [
    {
      title: "Banner",
      fields: [
        { key: "bannerImage", label: "Banner picture", type: "image" },
        { key: "bannerTitle", label: "Words on the banner (optional)", type: "text" },
      ],
    },
    {
      title: "The appeal",
      fields: [
        { key: "heading", label: "Heading", type: "text" },
        { key: "text", label: "Text", type: "paragraphs" },
        { key: "image", label: "Picture", type: "image" },
        { key: "imageAlt", label: "Picture description", type: "text" },
      ],
    },
    seoSection,
  ],
  defaults,
};
