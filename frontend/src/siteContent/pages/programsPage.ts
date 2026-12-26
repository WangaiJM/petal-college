import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Courses and Fees | Petal Ladies VTC, Naivasha",
  seoDescription:
    "The courses offered at Petal Ladies VTC in Naivasha and what they cost: ICT, hairdressing and beauty therapy, tourism and hospitality, fashion design and computer packages.",

  heading: "Our Courses",
  intro: "",
  noFees: "Please call the college office for the fees.",
  feesNote: "",
};

export const programsPage: SitePage<typeof defaults> = {
  id: "programs",
  title: "Programs",
  path: "/programs",
  description:
    "The heading and notes around the course cards. The courses come from Academics → Programmes, and their fees from Fees → Fee Structures.",
  sections: [
    {
      title: "Top of the page",
      fields: [
        { key: "heading", label: "Heading", type: "text" },
        { key: "intro", label: "Introduction (optional)", type: "paragraphs" },
      ],
    },
    {
      title: "Fees",
      fields: [
        { key: "noFees", label: "Shown on a course with no fee structure", type: "text" },
        { key: "feesNote", label: "Note under the courses (optional)", type: "paragraphs" },
      ],
    },
    seoSection,
  ],
  defaults,
};
