/**
 * Loads @observablehq/plot on demand, for charts drawn in effects.
 *
 * Plot is ESM-only and large. Importing it at the top of a block made the block's chunk an async
 * module, so a block loaded with next/dynamic was not ready when the page hydrated: the client
 * rendered nothing where the server had rendered the block, and React failed hydration (#418).
 * The charts only draw in the browser anyway, so they load Plot here instead.
 */
type PlotModule = typeof import("@observablehq/plot");

let plot: Promise<PlotModule> | undefined;

export const loadPlot = (): Promise<PlotModule> => (plot ??= import("@observablehq/plot"));
