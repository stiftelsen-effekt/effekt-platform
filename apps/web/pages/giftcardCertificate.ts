import { groq } from "next-sanity";
import { getClient } from "../lib/sanity.client";

const fetchCertificate = groq`
*[_type == "giftcardproduct" && slug.current == $slug && !(_id in path('drafts.**'))][0] {
  "url": certificate.asset->url
}
`;

/**
 * The certificate PDF of the gift card product with this slug (Giftcard_products.Slug in the
 * API) on Sanity's CDN: the template each gift card's certificate is filled in from
 * (pages/api/gavebevis/[code])
 */
export const getGiftcardCertificateTemplateUrl = async (slug: string): Promise<string | null> => {
  const data = await getClient().fetch<{ url?: string | null } | null>(fetchCertificate, { slug });
  return data?.url ?? null;
};
