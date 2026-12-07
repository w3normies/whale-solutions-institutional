# Whales — reference-aligned build (v2)

Static one-page site built to the layout, copy, and design tokens of
https://little-new-whales.lovable.app/ (captured 29 Nov 2026).

## Run

No build step.

```bash
cd prototype/alt-reference
python3 -m http.server 8790
# http://127.0.0.1:8790/index.html
```

Opening `index.html` directly also works; fonts fall back to system faces if offline.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Markup and content |
| `styles.css` | Font faces, tokens, layout, components, responsive rules |
| `app.js` | Header state, mobile menu, diagram motion trigger, form validation |
| `assets/whales-logo.png` | Wordmark, 2x its rendered size |
| `assets/whales-logo-white.png` | Same wordmark in white, for the footer |
| `assets/whales-waterfront.webp` | Hero photo from the reference, 1774w — **stand-in, licence to confirm** |
| `assets/whales-waterfront-960.webp` | Same photo at 960w for narrow viewports |
| `assets/fonts/*.woff2` | Self-hosted Archivo, Newsreader, IBM Plex Mono (latin) |
| `assets/favicon.svg` | Favicon — the W mark traced from the wordmark, white on `#006ec5`, 32-unit viewBox |
| `assets/favicon-32.png` | Same icon rasterised for browsers without SVG favicons |
| `assets/apple-touch-icon.png` | 180px square icon for iOS home screen (no rounded corners; iOS masks them) |
| `robots.txt` | Crawl rules; disallows `/tests/` and `/screenshots/`, points at the sitemap |
| `sitemap.xml` | Single-URL sitemap for `https://whal.es/` |
| `tests/properties.mjs` | Property checks — see `tests/INVARIANTS.md` |

## Notes

- The inquiry form has no endpoint. Valid submits show a status saying nothing was sent and point to `partnership@whal.es`.
- No analytics, cookies, or third-party scripts. No third-party network requests at all: fonts are self-hosted.
- Facts and compliance copy follow `../PRD.md` §7.
- v1 (taste build) is frozen at `../_archive/taste-v1-2026-11-29/`.

### Diagram motion

The three service drawings carry one mark each, moving at about 35–39 viewBox
units a second so the three read as one system:

- **Foreign exchange** — a packet follows the agreed-rate arc and slides behind
  the rate bead at the apex, so value reads as passing through the agreed rate
  rather than over it.
- **Money transfer** — a packet follows the single instruction and dissolves on
  the arrow at the beneficiary.
- **Virtual currency** — the scope marker orbits the dashed leg in 14.4 s, three
  times the route cycle.

Only `transform` and `opacity` move. The loops start when the cards first reach
the viewport (`app.js` adds `.is-live`) and run once started, so nothing is
animating off screen. Without JavaScript, or with `prefers-reduced-motion`, the
drawings show their original static state — the same frames the suite asserts.

### Drawing captions

The drawings carry no caption labels: the four notes from the reference
(AGREED RATE, AGREED ROUTE, SINGLE INSTRUCTION, IN-SCOPE LEG) were removed on
29 Nov 2026, and the endpoint labels inside set A (CAD, USD, ORIGIN, BENEF., V)
are all that remain. A second, fully wordless geometry set was built and then
dropped by decision on 30 Nov 2026; it is not in the build.

## Tests

```bash
CHROME_PATH=/path/to/chrome node tests/properties.mjs http://127.0.0.1:8790/index.html
```

29 checks, no dependencies beyond Node 22+ and a Chrome binary. Each one
encodes a bug that was fixed or an invariant the page must hold; none of them
look at the source, only at what the browser actually rendered.

## Measured weight and speed

Moto G4 profile: 390×844, DPR 2, 1.6 Mbps, 150 ms latency, 4× CPU throttle,
cold cache, median of three runs.

| | before | after |
|---|---|---|
| Requests | 7 (+3 font hosts) | 9, all same-origin |
| Transfer | ~553 KB | 212 KB |
| FCP | 1020 ms | 852 ms |
| LCP | 3116 ms | 904 ms |
| CLS | 0.231 | 0.001 |

The `before` column is this build as first written. Page total counted as
431 KB measured plus 122 KB of Google Fonts, which were cross-origin and so
report a transfer size of 0 to Resource Timing.