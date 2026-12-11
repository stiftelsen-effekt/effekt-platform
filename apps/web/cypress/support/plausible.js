/**
 * Records the website's Plausible events in a test instead of sending them.
 *
 * Pass `recordPlausibleEvents` as cy.visit's onBeforeLoad. It pins `window.plausible` to a
 * recorder before any page script runs: next-plausible's init snippet keeps an existing
 * `window.plausible`, and the setter ignores the real Plausible script's own assignment where
 * tracking is enabled, so nothing reaches Plausible either way. The events are on
 * `window.__plausibleEvents` as `{ name, props, revenue }`.
 */
export const recordPlausibleEvents = (win) => {
  const events = [];
  const record = (name, options) => {
    events.push({ name, props: options?.props, revenue: options?.revenue });
  };
  Object.defineProperty(win, "plausible", {
    configurable: true,
    get: () => record,
    set: () => {},
  });
  win.__plausibleEvents = events;
};

/** True if `expected` appears in `actual` in the same order (other events may come between). */
const inOrder = (actual, expected) => {
  let next = 0;
  for (const name of actual) if (name === expected[next]) next++;
  return next === expected.length;
};

/**
 * Asserts (retrying, like any Cypress assertion) that the recorded events include `names` in
 * this order, and yields the recorded events.
 */
Cypress.Commands.add("plausibleEventsInOrder", (names) =>
  cy
    .window()
    .its("__plausibleEvents")
    .should((events) => {
      const actual = events.map((e) => e.name);
      expect(
        inOrder(actual, names),
        `Plausible events ${JSON.stringify(actual)} include ${JSON.stringify(names)} in order`,
      ).to.equal(true);
    }),
);
