# Tikpan TV SiteHoney adapter

Reference generator 1.1.0: https://app.sitehoney.co.uk/docs/blog-integration/v1.1.0/

`build.mjs` and its locked dependency are copied unchanged from the pinned release. `publish.mjs` reuses the existing filtered Tikpan site build, then uses the generator to add full article HTML, a listing, sitemap and build marker. It also supplies the homepage card catalogue from the same published feed. Templates are regenerated from the current shared Tikpan article shell on each build, so navigation/footer updates remain shared. Edit `article-body.html`, `card.html` and `blog.css` for article presentation. All posts use News for now.

Keep credentials out of this directory. The App runs the fixed Pages workflow from the server; no personal GitHub token is needed in this repository.

Inline image layouts preserve `data-image-align="full|left|right"`. Following text wraps beside side images; at 640px or less all images stack at full width. Cover images remain separate.

## Public URL architecture

The pinned SiteHoney generator and `/blog/sitehoney-status.json` handshake are unchanged. `architecture.mjs` runs after the generator to publish articles at `/stories/{slug}/`, news and category archives at `/news/` and `/news/{category}/`, and information pages at `/about/`, `/advertise/` and `/contact/`. Category archives use twelve stories per page and crawlable pagination. Empty categories and the `/search/` results page are noindex, follow.

`url-slugs.json` records stable article paths by SiteHoney article ID. The initial migration removes `sample-` from the 90 existing public slugs. Keep each canonical slug stable; append known prior slugs to its `aliases` when needed. New article IDs default to the portal slug. Duplicate canonical slugs stop the build rather than overwrite another story. Portal IDs, stored article content, publication state and the status marker digest remain unchanged.

Old `/blog/{slug}/` and `.html` paths serve immediate meta refresh redirects with canonical destinations on GitHub Pages. Old query URLs are handled by a generated migration script because static hosting cannot vary HTML by query string. `/index.html` shares the homepage file, so the script normalises it to `/`. Unknown paths remain real 404s. The generated `url-redirects.json` records exact path mappings for a future server/edge migration to HTTP 301 redirects; do not describe the current static responses as HTTP 301.

`/sitemap.xml` lists only canonical indexable pages. `/robots.txt` references it. `/blog/sitemap.xml` remains available with the same canonical URLs for legacy consumers. The portal may still open its `/blog/` URL, which redirects directly to the new story.
