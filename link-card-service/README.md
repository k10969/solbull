# Link Card Generator

A small self-contained service that generates rich link preview cards
(similar in concept to link-card.online) from any public URL, by fetching
the page and parsing its OGP / Twitter Card / standard meta tags.

## Features

- `GET /api/card?url=<url>` — fetches the target page and returns JSON:
  `{ url, title, description, image, favicon, siteName }`
- Simple web UI (`/`) to preview a card and copy ready-to-use embed HTML
- In-memory response caching (10 minutes) to avoid re-fetching the same URL
- SSRF protections: only `http`/`https` allowed, DNS-resolved addresses are
  checked against private/loopback/link-local ranges before fetching,
  requests are size- and time-limited

## Run locally

```bash
npm install
npm start
```

Then open http://localhost:3000.

## Notes

This is an original implementation of the "URL → link preview card"
concept and does not reuse any code, design, or branding from any
existing commercial service.
