import { defineArrayMember, defineField, defineType } from "sanity";
import { MessageSquare } from "react-feather";

export const TESTIMONIAL_CAROUSEL_MAX_TAGS = 3;

/**
 * A carousel of testimonial cards. Each card has a main quote, a longer description, the
 * name of the person or family quoted, up to three tags and an optional link. Lives
 * alongside the older `testimonials` block, which is unchanged.
 */
export default defineType({
  name: "testimonialcarousel",
  type: "object",
  title: "Testimonial carousel",
  icon: MessageSquare,
  fields: [
    defineField({
      name: "testimonials",
      title: "Testimonials",
      type: "array",
      validation: (rule) => rule.required().min(1),
      of: [
        defineArrayMember({
          name: "testimonialcard",
          title: "Testimonial",
          type: "object",
          icon: MessageSquare,
          fields: [
            defineField({
              name: "quote",
              title: "Main quote",
              description: "The short, large quote at the top of the card",
              type: "text",
              rows: 3,
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "description",
              title: "Description",
              description: "The longer text under the main quote",
              type: "text",
              rows: 5,
            }),
            defineField({
              name: "name",
              title: "Name",
              description: "Who is quoted, e.g. “Familien Storfamilie”",
              type: "string",
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: "tags",
              title: "Tags",
              description: `Up to ${TESTIMONIAL_CAROUSEL_MAX_TAGS}, e.g. “Saksområde veiledning” or “Oppstart av fond”`,
              type: "array",
              of: [{ type: "string" }],
              options: { layout: "tags" },
              validation: (rule) =>
                rule
                  .max(TESTIMONIAL_CAROUSEL_MAX_TAGS)
                  .error(`Add at most ${TESTIMONIAL_CAROUSEL_MAX_TAGS} tags`),
            }),
            defineField({
              name: "links",
              title: "Link",
              description:
                "Optional. With a link, the name links to it on mobile and “Read more” shows on desktop",
              type: "array",
              of: [{ type: "link" }, { type: "navitem" }],
              validation: (rule) => rule.max(1).error("Add at most one link"),
            }),
          ],
          preview: {
            select: { title: "name", subtitle: "quote" },
          },
        }),
      ],
    }),
    defineField({
      name: "read_more_label",
      title: "“Read more” text",
      description: "Optional. Defaults to “Les mer”, “Läs mer” or “Læs mere” for the site",
      type: "string",
    }),
  ],
  preview: {
    select: {
      name0: "testimonials.0.name",
      name1: "testimonials.1.name",
      name2: "testimonials.2.name",
      name3: "testimonials.3.name",
    },
    prepare: ({ name0, name1, name2, name3 }) => {
      const names = [name0, name1, name2].filter(Boolean);
      return {
        title: "Testimonial carousel",
        subtitle: names.join(", ") + (name3 ? ", …" : ""),
      };
    },
  },
});
