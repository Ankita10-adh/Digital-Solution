import { Helmet } from "react-helmet-async";
import { useSettings } from "../api/hooks";

export default function Seo({ title, description, image, type = "website" }) {
  const { data: s } = useSettings();
  const company = s?.company_name || "Digital Solutions";
  const fullTitle = title ? `${title} | ${company}` : `${company}${s?.tagline ? ` - ${s.tagline}` : ""}`;
  const desc = description || s?.meta_description || s?.tagline || "";
  return (
    <Helmet>
      <title>{fullTitle}</title>
      {desc && <meta name="description" content={desc} />}
      <meta property="og:title" content={fullTitle} />
      {desc && <meta property="og:description" content={desc} />}
      <meta property="og:type" content={type} />
      {image && <meta property="og:image" content={image} />}
    </Helmet>
  );
}
