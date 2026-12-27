import bannerImage from "../../assets/images/admin_block.jpg";
import introImage from "../../assets/images/logo.jpg";
import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "About Us | Petal Ladies VTC, Naivasha",
  seoDescription:
    "Petal Ladies VTC trains young women through hands-on, competency-based courses in Naivasha, Kenya. Read about our approach, our mission and our vision.",

  bannerImage,
  bannerTitle: "A Center of Excellence",

  introHeading: "Petal Ladies VTC",
  introText: [
    "Petal ladies Vocational Training Center (PLVTC) is a ladies-only institution dedicated to equipping young women with practical, market-ready skills through the TVET (Technical and Vocational Education and Training) system. We have fully embraced the Competency-Based Education and Training (CBET) approach to ensure our trainees are empowered with hands-on experience, critical thinking, and 21st-century workplace skills.",
    "Our CBET model ensures that every learner is assessed through real-world tasks, supported in their individual learning journey, and prepared for both employment and entrepreneurship. We believe in learning by doing—nurturing creativity, resilience, and independence in every trainee.",
    "With modern facilities and a dedicated team of trainers, we aim to develop competent, confident, and value-driven graduates who are ready to contribute meaningfully to their families, communities, and the economy.",
  ].join("\n\n"),
  introImage,
  introImageAlt: "The college's logo",

  missionHeading: "Mission",
  missionText:
    "To nurture young women through quality, well-rounded education in a safe and supportive setting, equipping them to lead with integrity and contribute meaningfully to their families and communities.",
  visionHeading: "Vision",
  visionText: "To be a centre of excellence in educating and empowering women in need through transformative, holistic learning.",
};

export const aboutPage: SitePage<typeof defaults> = {
  id: "about",
  title: "About Us",
  path: "/about",
  description: "Who the college is, its mission and its vision.",
  sections: [
    {
      title: "Banner",
      fields: [
        { key: "bannerImage", label: "Banner picture", type: "image" },
        { key: "bannerTitle", label: "Words on the banner", type: "text" },
      ],
    },
    {
      title: "About the college",
      fields: [
        { key: "introHeading", label: "Heading", type: "text" },
        { key: "introText", label: "Text", type: "paragraphs" },
        { key: "introImage", label: "Picture", type: "image" },
        { key: "introImageAlt", label: "Picture description", type: "text" },
      ],
    },
    {
      title: "Mission and vision",
      fields: [
        { key: "missionHeading", label: "Mission heading", type: "text" },
        { key: "missionText", label: "Mission", type: "paragraphs" },
        { key: "visionHeading", label: "Vision heading", type: "text" },
        { key: "visionText", label: "Vision", type: "paragraphs" },
      ],
    },
    seoSection,
  ],
  defaults,
};
