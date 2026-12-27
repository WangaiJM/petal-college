import bannerImage from "../../assets/images/classroom.jpg";
import welcomeImage from "../../assets/images/admin_block.jpg";
import fashionImage from "../../assets/images/fashion_design.jpg";
import tourismImage from "../../assets/images/girls.jpg";
import ictImage from "../../assets/images/ICT.jpg";
import { seoSection } from "../seo";
import type { SitePage } from "../siteContentTypes";

const defaults = {
  seoTitle: "Petal Ladies VTC | Ladies-only college in Naivasha",
  seoDescription:
    "Petal Ladies Vocational Training Center in Naivasha, Kenya: a safe, ladies-only college teaching practical, market-ready skills in ICT, hospitality, fashion and beauty.",

  bannerImage,
  bannerTitle: "Nurturing Futures By God's Grace",
  bannerText: "",

  welcomeHeading: "Welcome to Petal Ladies Vocational Training Center",
  welcomeText: [
    "At Petal Ladies Vocational Training Center, we believe in the power of education to transform lives. As a ladies-only institution attached to Petal Girls School, we are committed to providing a safe, supportive, and inspiring environment where young women can gain practical skills, confidence, and independence.",
    "Our programs are designed to equip students with hands-on training in marketable fields, preparing them not only for employment but also for entrepreneurship and community leadership. We take pride in nurturing well-rounded individuals who are passionate, skilled, and ready to make a positive impact in the world.",
    "Whether you are a prospective student, a parent, or a partner, we invite you to explore and discover how we’re shaping the future—one lady at a time.",
    "Karibu sana.",
  ].join("\n\n"),
  welcomeImage,
  welcomeImageAlt: "The college's administration block",

  coursesLabel: "Courses",
  coursesHeading: "Popular Courses",
  courses: [
    {
      title: "ICT",
      text: "Equip yourself with essential digital skills for the modern workplace. Our ICT course covers computer applications, programming, and digital literacy—empowering you to thrive in today's tech-driven world.",
      image: ictImage,
    },
    {
      title: "Tourism and Hospitality",
      text: "Discover exciting opportunities in Kenya’s vibrant hospitality and tourism industry. This course equips you with customer service skills, front office operations, food and beverage service, and travel management essentials—preparing you for a dynamic and rewarding career.",
      image: tourismImage,
    },
    {
      title: "Fashion and Design",
      text: "Unleash your creativity and bring ideas to life through fabric and style. Our Fashion and Design course trains you in garment construction, pattern drafting, tailoring, and fashion illustration—empowering you to create, innovate, and lead in the fashion industry.",
      image: fashionImage,
    },
  ],
};

export const homePage: SitePage<typeof defaults> = {
  id: "home",
  title: "Home",
  path: "/",
  description: "The banner, the welcome message and the popular courses. News and events come from Announcements and the Calendar.",
  sections: [
    {
      title: "Banner",
      fields: [
        { key: "bannerImage", label: "Banner picture", type: "image" },
        { key: "bannerTitle", label: "Words on the banner", type: "text" },
        { key: "bannerText", label: "Smaller line under them (optional)", type: "text" },
      ],
    },
    {
      title: "Welcome",
      fields: [
        { key: "welcomeHeading", label: "Heading", type: "text" },
        { key: "welcomeText", label: "Text", type: "paragraphs" },
        { key: "welcomeImage", label: "Picture", type: "image" },
        { key: "welcomeImageAlt", label: "Picture description", type: "text", help: "Read out to visitors who can't see the picture." },
      ],
    },
    {
      title: "Popular courses",
      fields: [
        { key: "coursesLabel", label: "Small heading", type: "text" },
        { key: "coursesHeading", label: "Heading", type: "text" },
        {
          key: "courses",
          label: "Courses",
          type: "list",
          itemLabel: "Course",
          itemFields: [
            { key: "title", label: "Title", type: "text" },
            { key: "text", label: "Text", type: "paragraphs" },
            { key: "image", label: "Picture", type: "image" },
          ],
        },
      ],
    },
    seoSection,
  ],
  defaults,
};
