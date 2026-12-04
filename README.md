# baylorbower.com

One cord, seven things to pick up, one steel jack, and every road out of the page leads to Mockingbird Software. A static site: no framework, no tracking of its own, no server.

```
npm install
npm run dev        # work on it at http://localhost:5180
npm run build      # writes dist/ and runs the checks in tools/postbuild.mjs
npm run preview    # serves dist/ at http://localhost:5181
```

## Where things are

| What | Where |
|---|---|
| All the words on the main page, including what the toys hand over | `index.html` |
| The plain facts page | `about.html` |
| Colors, type, layout | `src/styles/site.css` (`about.css` for the facts page) |
| One file per section | `src/chapters/*.ts` (hero, ranch, made, startups, cooking, mockingbird, contact) |
| The cord, the jack, the frame loop, the sounds | `src/engine/` |
| Sound button | `src/ui/` |
| What the pull-string box hands over | the list in `#made` in `index.html` |
| Career beads | the list in `#startups` in `index.html` (`data-bead` is the bead, `data-h` its resting height) |
| Recipes on the fork | the list in `#cooking` in `index.html` |
| The name lettering | `src/engine/script.ts` |
| Version two (ten sections, travel photos, comet, puzzle) | `archive-v2/` (not published) |

The toys read their lists from the page, so every word they show is in the HTML a search engine or AI assistant gets, and the lists show on their own when there is no WebGL or no script.

## Links to Mockingbird

Every link to mockingbirdsoftware.dev carries the same tags, so the Mockingbird site can tell what this page sends it:
`utm_source=baylorbower.com&utm_medium=referral&utm_campaign=personal_site&utm_content=<where>`, where `<where>` is
`nav`, `hero`, `made_quackquote`, `made_3fencing`, `made_atex`, `startups`, `mockingbird`, `mockingbird_book`, `contact_book`, `contact_write` (and `about_*` on the facts page).
The Mockingbird site keeps them with any message sent from its contact page, passes them to Calendly from its booking page, and Google Analytics reports them.

Every build points them at mockingbirdsoftware.dev, the private preview (`node tools/artifact.mjs`) included.

`node tools/test-copy.mjs` (after a build) prepares a copy of the site for a hidden test host: every response says `noindex` and its robots.txt disallows everything, so it stays out of search.

The build stops if a page contains an em dash, an en dash, "DFW", a plain email address or a phone number, or if any linked file is missing.

## Rebuilding the art

```
node tools/toys/render.mjs --spp 1000  # path traces every object on the local GPU into art/toys
node tools/toys/pack.mjs               # shrinks them into public/toys
node tools/icons.mjs                   # favicon and touch icons
node tools/grain.mjs                   # the grain over the sky
node tools/fonts.mjs                   # subsets the two open-source fonts
node tools/og.mjs                      # share image, shot from the built page (then build again)
```

`public/mockingbird-mark.svg` is Mockingbird's own mark, copied from the Mockingbird site. It only ever sits on the cream button, never recolored.

## Tests

```
npm run test        # everything below
node scripts/qa/ssr.mjs                           # every word a visitor can read is in the HTML response
node scripts/qa/startup.mjs                       # scrolling while the page starts up raises no script errors
node scripts/qa/play.mjs [--mobile] [--reduced]   # plays with every object, expects 7 of 7
node scripts/qa/keys.mjs                          # the same, keyboard only, sound on
node scripts/qa/axe.mjs                           # accessibility, all pages, two widths
node scripts/qa/contrast.mjs                      # text against the gradient, five widths
node scripts/qa/lh.mjs                            # Lighthouse, phone and desktop
node scripts/qa/perf.mjs [--mobile --cpu 4]       # frame times while scrolling, frames drawn while idle
```

They drive the copy of Microsoft Edge that is already installed on Windows.

## Fonts

Fraunces and Inter (the same two the old page used), both under the SIL Open Font License, self-hosted and subset.
