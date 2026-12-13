# SiteHoney articles and advertising

Live Tikpan TV articles come from SiteHoney Blog Writer, using website ID `site-be9d371d-2cb9-4c53-8869-a4708d7a76f1`. Add/edit a story in the portal under **Tikpan TV** and click **Publish article** or **Update live article**. Keep the portal open until the website publishing status says **Live**. Unpublishing or deleting a live story triggers another Pages deployment.

The public integration contract is https://app.sitehoney.co.uk/docs/blog-integration/v1.0.0/ . The pinned generator is in `sitehoney/build.mjs`; Tikpan's adapter is `sitehoney/publish.mjs`, with the article fragment, card and styles beside it. Do not create a competing Pages workflow or modify generated output manually.

The single `.github/workflows/sitehoney-pages.yml` workflow preserves the existing twice-hourly YouTube sync, and also runs on repository pushes and portal requests. It fetches only published SiteHoney posts, prepares the existing public site, generates complete HTML at `/blog/{slug}/`, updates the homepage news cards, and deploys `_site/`. Generated story files are never committed to the repository. A failed fetch/build preserves the previous live website.

All current portal articles appear under **News**, as requested. Other topic filters remain available but empty until category support is added to the portal. The 90 starter summaries have been removed from the live source catalogue; `articles.json` now keeps category definitions and an empty preview list. Do not put real draft articles in that source file. `articles-data.js` is the generated browser fallback; deployed copies contain the public portal catalogue, while the committed preview has no starter articles.

Canonical article HTML contains the full sanitised body, inline images, title, description, canonical URL and BlogPosting structured data. `/blog/` lists all stories and `/blog/sitemap.xml` lists their canonical URLs. Missing and successfully unpublished clean URLs return GitHub Pages HTTP 404. Old `article.html?slug=...` links redirect in the browser when the article still exists; the legacy shell itself is noindex.

For local preview, run `npm ci --prefix sitehoney`, `node sitehoney/publish.mjs`, then serve `_site/` over HTTP. This reads the public published feed; no Firebase administrator credential or GitHub App key belongs in this repository. The website's video sync still uses the existing Actions `YOUTUBE_API_KEY` secret. Advertising settings below continue to work on the new article pages.

## Configure an advertisement

The slots live in `ads.json`. A `null` placement shows a labeled Tikpan house advertisement linking to the Advertise page. Replace a placement with an image advertisement:

```json
{
  "enabled": true,
  "sponsor": "Brand name",
  "href": "https://example.com/campaign",
  "image": { "src": "assets/campaign-banner.webp", "alt": "Brand campaign message" },
  "startsAt": "2026-12-05T00:00:00Z",
  "endsAt": "2027-01-05T00:00:00Z"
}
```

Dates are optional. External destinations use HTTPS. Ads are images and links; third-party scripts are not evaluated. A broken creative falls back to the house advertisement. Every slot stays labeled Advertisement; external campaign links use `rel="sponsored noopener noreferrer"`.

## Connect Google AdSense

Responsive AdSense display units are supported separately from direct image campaigns. In `adsense.json`, set your publisher ID (`ca-pub-` followed by 16 digits) and add the ad-unit slot ID for each placement you want Google to fill. Leave a placement empty to keep its direct campaign or Tikpan house ad. The site loads Google's script only when a valid publisher ID and at least one slot ID are configured. Units use responsive sizing and full-width mobile behavior, without a fixed height.

Create responsive Display ad units in AdSense and copy each numeric slot ID from the generated code. Google must approve the site before it can serve production ads. Add the publisher's `ads.txt` record after Google provides the exact line for your account. AdSense setup and account/site approval are completed in your Google account.

The source configuration is bundled for local previews and copied into `_site/adsense.json` during the site build. Publisher IDs and slot IDs are public identifiers, not secrets.

Available placements:

| Page | Slot IDs |
| --- | --- |
| Home news section | `news-leaderboard`, `news-sidebar`, `news-inline` |
| Home elsewhere | `home-videos`, `home-footer` |
| About | `about-inline`, `about-footer` |
| Article | `article-leaderboard`, `article-sidebar`, `article-inline`, `article-footer` |

Direct image creatives scale to the available space. The campaign enquiry page prepares an email to `contactEmail` (currently `tikpantv@gmail.com`) and can download the brief as text. It does not send emails or store enquiries; the visitor reviews and sends the prepared draft using their email app.

## Shared navigation and verification

Edit `components/site-header.html` and `components/site-footer.html` for navigation changes. `scripts/prepare-pages.mjs` renders both into Home, About, Advertise and Article pages, preserving direct-file previews. To refresh only the header/footer, use `node scripts/render-header.mjs` and `node scripts/render-footer.mjs`.

```sh
npm ci --prefix sitehoney
node sitehoney/publish.mjs
node --test scripts/articles.test.mjs scripts/sync-youtube.test.mjs sitehoney/integration.test.mjs
python3 -m http.server 8765 --directory _site
```

The tests cover catalogue validation, draft/schedule exclusion, safe URLs, the public build, SiteHoney mapping, initial article HTML/metadata, inline-image sanitisation, homepage links and article removal. The browser should additionally be checked for category navigation/history, article links, mobile navigation, video opening, radio controls, and campaign brief download.
