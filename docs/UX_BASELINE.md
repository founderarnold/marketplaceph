# UX baseline findings (checked against the code, 7 Nov 2026)

Reported by the first site review, then checked in the repo. Several items were artifacts of the page-fetch tool, not real bugs.

| Reported issue | Result in code |
|---|---|
| Sponsored FLAME PH link doubles the domain | Not reproduced. `flame-ad-slot.tsx` uses an absolute `https://www.flameph.org/join`, `target=_blank`, `rel="sponsored noopener noreferrer"`. |
| "Sell" is plain text with no link | Not reproduced. It is the `SellMenu` button (dropdown). Needs JS, as do the other menus. |
| Email "Continue" button has no visible input | Not reproduced. The sign-in dialog is closed until opened; it has an email field. |
| Sign in and Create account lead to the same place | Confirmed for the `/login` page (no signup mode). The dialog already had both modes. Fixed in Step 2. |
| "Under construction" banner | It is a dismissible bar at the bottom of the page (not on the login screen). Left as is. |
| Header has too many items | Confirmed (about 12). Fixed in Step 4. |
| `/check` has two labels | Confirmed ("Check seller" vs "Check muna bago bayad"). Menus now use "Check seller"; the page title keeps the tagline. |
| Signed-in home is the same as the public home | Confirmed. Fixed in Step 5A (Business Home). |

Not yet done: Steps 3, 5 (public homepage tidy), 6 to 12 of `UX_IMPLEMENTATION_PROMPTS.md`.

Tooling note: `npm test`, `npm run build` and a full `npm run lint` could not be run in this environment (Windows-built `node_modules` lack the Linux test binding; lint timed out). `tsc --noEmit` passes, ESLint passes on the changed files, and en/fil message keys match (2304 each). Run `npm run lint`, `npm test` and `npm run build` on your own computer before merging.
