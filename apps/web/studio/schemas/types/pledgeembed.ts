import { Feather } from "react-feather";
import { defineField, defineType } from "sanity";
import { GWWC_EMBED_URL_PREFIX, isGwwcEmbedUrl } from "../../validators/gwwcEmbedUrl";

const title = "Pledge form (Giving What We Can)";

export default defineType({
  name: "pledgeembed",
  type: "object",
  title,
  icon: Feather,
  fields: [
    defineField({
      name: "embed_url",
      type: "url",
      title: "Embed URL",
      description: `The pledge form page Giving What We Can made for us, starting with ${GWWC_EMBED_URL_PREFIX}`,
      validation: (Rule) =>
        Rule.required().custom((url) =>
          !url || isGwwcEmbedUrl(url) ? true : `Must start with ${GWWC_EMBED_URL_PREFIX}`,
        ),
    }),
  ],
  preview: {
    select: { embed_url: "embed_url" },
    prepare: ({ embed_url }) => ({
      title,
      subtitle: embed_url,
    }),
  },
});
