# Invariants

What this page promises, and how each promise is checked. `tests/properties.mjs`
asserts these against the rendered DOM in Chrome; the file name of each check is
in quotes.

These are executable property checks, not machine-checked proofs. A proof would
need a model of the CSS layout engine, which nobody has. What the suite buys is
that each invariant is stated once, in one place, and fails loudly instead of
regressing quietly.

## Structural

| Invariant | How | Fails when |
|---|---|---|
| Exactly one `h1` and one `main` | "one h1 and one main landmark" | a second `h1` is pasted into a section |
| Every `id` is unique | "all element ids are unique" | two sections reuse `contact` |
| Every `a[href="#…"]` resolves | "every in-page anchor resolves" | a section is renamed but a nav link is not |
| Every control has a label | "every form control has a label" | a field is added without `for`/`id` |
| Every image has an `alt` | "every image has an alt attribute" | a decorative `img` ships without `alt=""` |
| Sections keep this order | "sections are in reference order" | a section is moved: `top,services,relations,flow,contact` |

## Content

| Invariant | How | Fails when |
|---|---|---|
| The footer carries the legal identity | "footer carries the legal identity" | name, BC number or registered office is dropped from the footer |
| FINTRAC number is published | "footer publishes the FINTRAC number" | the compliance line is edited away |
| Registration is never an endorsement | "footer never presents registration as an endorsement" | "authorized by FINTRAC" (or similar) creeps back in, or the disclaimer is deleted — FR-7.1 |
| No third-party requests | "no third-party resources" | a font, image or script is pointed at another host |
| External links are `noopener` | "external links are noopener" | a `target="_blank"` is added without `rel` |
| Required fields name their error | "required fields expose their error node" | a required input loses `aria-describedby` |

## Layout

| Invariant | How | Fails when |
|---|---|---|
| No horizontal overflow, 320–1440 | "no horizontal overflow at 320–1440" | a long word, wide table or fixed width escapes the wrap; the check inspects every element's right edge, not just `scrollWidth` |
| Desktop nav shows above 860 px | "desktop nav visible above 860px" | the `760` and `861` media queries drift apart |
| Logo stays sharp at 2x | "logo asset is at least 2x its rendered width" | the asset is replaced with one smaller than 216 px |

## Interaction

| Invariant | How | Fails when |
|---|---|---|
| Mobile menu opens, reports state | "mobile menu opens and reports state" | `aria-expanded` stops being updated |
| Escape closes the menu | "Escape closes the mobile menu" | the key handler is lost on refactor |
| Footer keeps its two columns | "footer keeps Resources and Legal columns" | the columns are flattened into one list |
| Footer CTA reaches the form | "footer CTA resolves to the inquiry form" | "Book a demo" points at an anchor that does not exist |
| Registry link opens safely | "registry link opens safely" | `rel` loses `noopener noreferrer` |
| Empty submit blocks, flags all five fields | "empty submit blocks and reports every field" | validation is bypassed by `novalidate`, or a field stops being checked |
| Empty submit focuses the first invalid field | "empty submit focuses the first invalid field" | focus handling is dropped |
| A valid submit never claims to send | "valid submit never claims a send" | someone adds a fake success message before the endpoint exists |
| A valid submit clears the form | "valid submit resets the form" | reset is removed |
| Honeypot submissions are silent | "honeypot is silently dropped" | the trap starts showing an error, teaching bots which field to skip |

## Motion

| Invariant | How | Fails when |
|---|---|---|
| Diagrams wait until the cards are reached | "diagrams wait until the cards are reached" | the loops run from page load, so they are half-finished (or already looping off screen) before anyone sees them |
| All three marks start at one pace | "all three marks start moving at one pace" | a duration drifts, so the orbit no longer keeps step with the route cycle, or a mark loses its animation |
| Reduced motion leaves the drawings at rest | "reduced motion leaves the drawings at rest" | the global `prefers-reduced-motion` block is dropped, leaving packets mid-flight for people who asked for still images |
| The four caption labels stay removed | "the four caption labels are gone" | AGREED RATE / AGREED ROUTE / SINGLE INSTRUCTION / IN-SCOPE LEG creep back into a drawing |

## Not covered

Named so nobody mistakes green for complete:

- **No JS.** The suite runs with scripting on. The `<noscript>` fallbacks are
  written but not asserted; a test would need scripting disabled at the browser
  level.
- **Other engines.** Chrome only. Safari and Firefox have not been run, on
  desktop or iOS; safe-area insets and `dvh` behaviour are untested.
- **Real devices.** All timings come from Chrome's throttling, which is an
  approximation of a mid-range phone on 4G.
- **The form endpoint.** There is none, so "valid submit" is checked to *not*
  send. When an endpoint is added, three checks above become wrong on purpose
  and must be replaced with delivery assertions.
- **Colour contrast.** Ratios were computed by hand for the eight text-on-surface
  pairs in use (lowest 4.74:1, `#006ec5` on `#f0f5f9`). Not in the suite because
  it needs to walk the computed styles of every text node; worth adding.
- **Copy.** Nothing here checks that the words match the reference. That is a
  design-review job, not a property.
- **Motion quality.** The suite checks that the loops start, keep their
  durations and stop under reduced motion. It cannot judge whether a packet
  looks like it is sliding along the drawn route rather than drifting beside it;
  that was checked by eye, paused frame by frame, at 1440 and 390.
- **Placeholder footer links.** The six Resources/Legal links point at `#`, which
  the anchor check treats as valid on purpose. Nothing will fail when they ship
  dead; they need real destinations (PRD §11.6).