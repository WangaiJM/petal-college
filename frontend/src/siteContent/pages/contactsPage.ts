import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Contacts | Petal Ladies VTC, Naivasha",
  seoDescription: "Call, email, visit or send a message to Petal Ladies Vocational Training Center in Naivasha, Kenya.",

  mapUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3527.1142323527056!2d36.43433177435821!3d-0.798117335286151!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x182925d70a2afc71%3A0xa189939d7b8b4ed8!2sPETAL%20GIRLS%20HIGH%20SCHOOL!5e1!3m2!1sen!2ske!4v1742299290072!5m2!1sen!2ske",

  formHeading: "Contact Us",
  formText: "For questions about courses, admissions or fees, send us a message.",

  infoHeading: "Get in Touch",
  details: "+254 768 455 739\npetalvtc@gmail.com\nNaivasha, Kenya",
};

export const contactsPage: SitePage<typeof defaults> = {
  id: "contacts",
  title: "Contacts",
  path: "/contacts",
  description: "The map, the words above the message form, and the contact details.",
  sections: [
    {
      title: "Map",
      fields: [
        {
          key: "mapUrl",
          label: "Google Maps address",
          type: "link",
          help: "In Google Maps: Share → Embed a map, and copy only the address inside src=\"…\". Other addresses are not shown.",
        },
      ],
    },
    {
      title: "Message form",
      fields: [
        { key: "formHeading", label: "Heading", type: "text" },
        { key: "formText", label: "Text", type: "paragraphs" },
      ],
    },
    {
      title: "Contact details",
      fields: [
        { key: "infoHeading", label: "Heading", type: "text" },
        { key: "details", label: "Phone numbers, emails and places", type: "lines", help: "Phone numbers and emails become links by themselves." },
      ],
    },
    seoSection,
  ],
  defaults,
};
