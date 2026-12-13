# Tikpan TV SiteHoney adapter

Reference generator 1.1.0: https://app.sitehoney.co.uk/docs/blog-integration/v1.1.0/

`build.mjs` and its locked dependency are copied unchanged from the pinned release. `publish.mjs` reuses the existing filtered Tikpan site build, then uses the generator to add full article HTML, a listing, sitemap and build marker. It also supplies the homepage card catalogue from the same published feed. Templates are regenerated from the current shared Tikpan article shell on each build, so navigation/footer updates remain shared. Edit `article-body.html`, `card.html` and `blog.css` for article presentation. All posts use News for now.

Keep credentials out of this directory. The App runs the fixed Pages workflow from the server; no personal GitHub token is needed in this repository.

Inline image layouts preserve `data-image-align="full|left|right"`. Following text wraps beside side images; at 640px or less all images stack at full width. Cover images remain separate.
