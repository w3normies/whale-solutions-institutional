# WHALE Solutions — institutional page prototype

Static HTML/CSS prototype of a WHALE Solutions institutional page: cross-border
settlement for regulated counterparties. No build step, no framework, no external
dependencies.

## View it

Open `index.html` directly, or serve the folder so the module scripts load over
HTTP:

```sh
python3 -m http.server 8000
# http://127.0.0.1:8000/index.html
```

Screenshots of each section at 1440×900 are in `screenshots/`.

## Contents

- `index.html` — the page, with its design tokens and page-specific rules in two inline `<style>` blocks
- `assets/` — stylesheet, scripts, UI fragments and motion the page loads
- `favicon.svg`

## What is real and what is not

- Company, jurisdiction and regulator details are from WHALE SOLUTIONS LIMITED's own public material.
- Counterparty names, amounts and times in the interface illustrations are fictional examples.
- `partnership@whal.example` is a placeholder address, not a live mailbox.
