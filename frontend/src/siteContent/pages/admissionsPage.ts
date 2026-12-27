import bannerImage from "../../assets/images/classroom.jpg";
import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Admissions | Petal Ladies VTC, Naivasha",
  seoDescription:
    "How to join Petal Ladies VTC: the January, May and September intakes, what each course level requires, the documents to bring and how to apply online.",

  bannerImage,
  bannerTitle: "",

  introHeading: "Welcome to Admissions",
  introText:
    "At Petal Ladies Vocational Training Center, we welcome applications from young women eager to gain practical skills and build a brighter future. Our programs are open to KCPE and KCSE graduates depending on the course level.",

  intakesHeading: "Available Intakes",
  intakes: "January Intake\nMay Intake\nSeptember Intake\nLate admissions may be considered based on availability",

  requirementsHeading: "Admission Requirements",
  requirements: [
    "**Artisan Courses:** KCPE Certificate, female, age 15+",
    "**Craft/Certificate Courses:** KCSE D plain and above",
    "**Diploma Courses:** KCSE C- and above or relevant craft certificate",
  ].join("\n"),

  applyHeading: "How to Apply",
  applySteps: [
    "Fill in the form online, or visit the college",
    "Add copies of your documents:",
    "Pay KES 500 non-refundable application fee",
    "Receive admission letter after verification",
  ].join("\n"),
  documents: "Copy of KCPE/KCSE certificate\nPassport-size photo\nCopy of birth certificate or ID",
  applyButton: "Apply online",

  feesHeading: "Course Fees",
  feesText: "Course-specific fees are listed on each program card. Payment plans are available. Lunch is offered at a subsidized rate.",

  contactHeading: "Contact Admissions",
  contactPhone: "+254 795 017139",
  contactEmail: "admissions@petalgirls.ac.ke",
  contactVisit: "Located at Mirera Airstrip, next to Petal Girls School, Naivasha",
};

export const admissionsPage: SitePage<typeof defaults> = {
  id: "admissions",
  title: "Admissions",
  path: "/admissions",
  description: "Intakes, requirements, how to apply and who to contact. The application form itself is opened under Trainees → Application Settings.",
  sections: [
    {
      title: "Banner",
      fields: [
        { key: "bannerImage", label: "Banner picture", type: "image" },
        { key: "bannerTitle", label: "Words on the banner (optional)", type: "text" },
      ],
    },
    {
      title: "Introduction",
      fields: [
        { key: "introHeading", label: "Heading", type: "text" },
        { key: "introText", label: "Text", type: "paragraphs" },
      ],
    },
    {
      title: "Intakes and requirements",
      fields: [
        { key: "intakesHeading", label: "Intakes heading", type: "text" },
        { key: "intakes", label: "Intakes", type: "lines" },
        { key: "requirementsHeading", label: "Requirements heading", type: "text" },
        { key: "requirements", label: "Requirements", type: "lines", help: "Put **two stars** around words to make them bold." },
      ],
    },
    {
      title: "How to apply",
      fields: [
        { key: "applyHeading", label: "Heading", type: "text" },
        { key: "applySteps", label: "Steps", type: "lines", help: "The documents are listed under the step that ends with a colon (:)." },
        { key: "documents", label: "Documents to add", type: "lines" },
        { key: "applyButton", label: "Words on the button", type: "text", help: "Leave empty to hide the button." },
      ],
    },
    {
      title: "Fees and contacts",
      fields: [
        { key: "feesHeading", label: "Fees heading", type: "text" },
        { key: "feesText", label: "Fees text", type: "paragraphs" },
        { key: "contactHeading", label: "Contact heading", type: "text" },
        { key: "contactPhone", label: "Phone", type: "text" },
        { key: "contactEmail", label: "Email", type: "text" },
        { key: "contactVisit", label: "Where to visit", type: "text" },
      ],
    },
    seoSection,
  ],
  defaults,
};
