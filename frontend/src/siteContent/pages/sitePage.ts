// Shared by every public page: the header, the footer, and the partners on Home and About.
import armsLogo from "../../assets/images/arms.png";
import gdgLogo from "../../assets/images/gdg_logo.png";
import logoImage from "../../assets/images/logo.jpg";
import seniorSchoolLogo from "../../assets/images/petal_logo.jpg";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  collegeName: "Petal Ladies Vocational Training Center",
  logo: logoImage,

  phone: "+254 768 455 739",
  email: "petalvtc@gmail.com",
  address: "P.O Box 659 - 20117\nNaivasha, Kenya",
  departments: "ICT\nBusiness\nTechnical",

  facebook: "",
  twitter: "",
  instagram: "",
  youtube: "",

  schoolButton: "Visit Petal Girls Senior School",
  schoolLink: "https://petalgirlsschool.ac.ke/",

  partnersHeading: "Our Partners",
  partnerLogos: [
    { logo: seniorSchoolLogo, name: "Petal Girls Senior School" },
    { logo: gdgLogo, name: "GDG" },
    { logo: armsLogo, name: "ARMS" },
  ],
  partnerNames: "Barbara Dougan Foundation\nBarry Topple Family",
};

export const sitePage: SitePage<typeof defaults> = {
  id: "site",
  title: "Header, Footer & Partners",
  description: "The college's name and logo, contact details, social media links and partners, shown on every page.",
  sections: [
    {
      title: "Header",
      fields: [
        { key: "collegeName", label: "College name", type: "text" },
        { key: "logo", label: "Logo", type: "image", help: "A square JPG or PNG works best." },
      ],
    },
    {
      title: "Contact details",
      fields: [
        {
          key: "phone",
          label: "Phone number",
          type: "text",
          help: "Shown at the bottom of every page, and wherever a visitor or applicant is asked to call.",
        },
        { key: "email", label: "Email address", type: "text" },
        { key: "address", label: "Postal address", type: "lines" },
        { key: "departments", label: "Departments", type: "lines" },
      ],
    },
    {
      title: "Social media",
      fields: [
        { key: "facebook", label: "Facebook page", type: "link", help: "Leave a link empty to hide its icon." },
        { key: "twitter", label: "Twitter (X) page", type: "link" },
        { key: "instagram", label: "Instagram page", type: "link" },
        { key: "youtube", label: "YouTube channel", type: "link" },
      ],
    },
    {
      title: "Button on the banners",
      fields: [
        { key: "schoolButton", label: "Words on the button", type: "text", help: "Leave empty to hide the button." },
        { key: "schoolLink", label: "Where it leads", type: "link" },
      ],
    },
    {
      title: "Partners (on Home and About Us)",
      fields: [
        { key: "partnersHeading", label: "Heading", type: "text" },
        {
          key: "partnerLogos",
          label: "Partners with a logo",
          type: "list",
          itemLabel: "Partner",
          itemFields: [
            { key: "logo", label: "Logo", type: "image" },
            { key: "name", label: "Name", type: "text" },
          ],
        },
        { key: "partnerNames", label: "Other partners, by name", type: "lines" },
      ],
    },
  ],
  defaults,
};
