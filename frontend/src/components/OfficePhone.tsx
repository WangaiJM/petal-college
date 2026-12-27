// The college's phone number as a link to call it, for places that ask a visitor to phone.
// It is changed in the portal, under Website → Pages → Header, Footer & Partners.
import { contactHref } from "../siteContent/contentHelpers";
import { useSite } from "../siteContent/usePageContent";

const OfficePhone = () => {
  const { phone } = useSite();
  return <a href={contactHref(phone)}>{phone}</a>;
};

export default OfficePhone;
