/** Where Giving What We Can hosts the pledge form pages made for partners to embed. */
export const GWWC_EMBED_URL_PREFIX = "https://www.givingwhatwecan.org/pledge/flow/";

/** Whether `url` is one of GWWC's embeddable pledge form pages. */
export const isGwwcEmbedUrl = (url: string | undefined | null): url is string =>
  !!url && url.startsWith(GWWC_EMBED_URL_PREFIX);
