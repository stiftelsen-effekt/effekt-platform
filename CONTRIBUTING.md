# Contributing

## Access you need

Ask the team for these when you start. You create your own account, and then ask
for that account to be granted access:

- GitHub: write access to this repository, so you can push branches to it
- Asana: ticket tracking
- Slack channel: communication
- Sanity.io: Content management. E.g. if you want to test a new kind of
  component. Separate projects per country, managed separately.

## Pull requests and CI

Push a branch to this repository (not a fork) and open a pull request against
`main`. CI then runs in full: the API checks, the end-to-end tests and the Vercel
previews all need secrets, and GitHub doesn't give those to pull requests from
forks. A fork pull request also waits for someone to approve its CI runs.

If Vercel's checks say "Authorization required to deploy", your GitHub account
isn't in the team's Vercel account yet. Ask the team to add it; it isn't a
problem with your code.

## Running the website locally

Follow [Getting started](README.md#getting-started) in the README. Copy
`apps/web/.env.example` to `apps/web/.env.local`. It needs nothing secret and
points at the Norwegian `dev` content and a local API. Each country's values are
listed there, commented out. Restart `pnpm web:dev` after changing it.

What you submit locally is real if `NEXT_PUBLIC_EFFEKT_API` points at a live
API: donations, newsletter sign-ups, changes in Min Side. Use the local API.
Denmark has its own backend, so for Denmark use its dev API,
`dev-api.giveffektivt.dk`.

## Adding test content during development

The Sanity Studio runs as its own server next to the website:

```bash
cd apps/web && pnpm sanity   # Studio on localhost:3333/studio
```

Be sure to set `SANITY_STUDIO_API_DATASET` to dev so you don't edit the real
website that the public sees. Access is granted to `production` and `dev`
together, so this setting is what keeps you out of the live content. You are
redirected to sanity.io to log in. You will need to be granted access to the
project before it works.

In `dev` you can publish freely. In `production`, edits are drafts until you
publish, and publishing updates the live site within minutes.

The `dev` datasets are separate copies of the content per project/country.

The full-stack e2e tests read pages from the Norwegian `production` content, so
editing or deleting a page named "e2e-test-…" there can break them.
