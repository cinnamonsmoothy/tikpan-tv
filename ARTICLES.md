# Articles and advertising

The site remains a buildless static website. The future writing portal only needs to produce `articles.json` in this format, or serve that public catalogue at the same URL. No frontend rewrite is needed.

## Add an article

Add a record to the `articles` array in `articles.json`. Categories are defined once in the `categories` array. Their IDs are: `news`, `sports`, `business`, `politics`, `entertainment`, `africa`, `world`, `lifestyle`, `science-technology`. Home shows all published categories.

```json
{
  "id": "a-new-story",
  "slug": "a-new-story",
  "title": "A new story from our community",
  "categories": ["news", "africa"],
  "status": "published",
  "publishedAt": "2026-12-03T12:00:00Z",
  "updatedAt": "2026-12-03T12:00:00Z",
  "featured": false,
  "author": "Reporter name",
  "excerpt": "A short description for the story cards and article introduction.",
  "image": {
    "src": "assets/my-story.webp",
    "alt": "Describe what the photograph shows",
    "credit": "Photo: Photographer name"
  },
  "contentType": "article",
  "body": [
    { "type": "paragraph", "text": "Your opening paragraph." },
    { "type": "heading", "text": "A section heading" },
    { "type": "paragraph", "text": "More of your reporting." },
    { "type": "quote", "text": "An attributed quote in your reporting." },
    { "type": "list", "items": ["First point", "Second point"] }
  ]
}
```

`id` and `slug` must be unique. Slugs use lowercase letters, numbers and hyphens. Articles may appear in several categories. `featured: true` puts a story before other stories in the Home view; all category views are newest first. Text is rendered as text, not HTML. `image` and `source` are optional. Without an image the site shows a branded category graphic.

Use `status: "draft"` for unpublished content. A published record with a future `publishedAt` is also hidden. `node scripts/prepare-pages.mjs` validates the catalogue, rebuilds the browser bundle, and publishes only visible records to `_site/articles.json`. Drafts and future stories are omitted from the public bundle and public JSON. The existing scheduled GitHub Pages workflow rebuilds the site twice an hour, so scheduled articles become visible on the next successful deployment. Do not publish the raw source folder if it contains private drafts; publish `_site/`.

On HTTP the browser requests fresh `articles.json` and falls back to `articles-data.js` if that request fails. Opening a page directly from disk uses `articles-data.js`; run `node scripts/prepare-articles.mjs` after changing JSON to refresh this fallback. The GitHub Pages build does this automatically. Article URLs use `article.html?slug=a-new-story`; category URLs use `index.html?category=business#news`.

The starter catalogue contains 90 short, rewritten summaries: ten in each of the nine topic categories. Home combines all categories. Records use `contentType: "article"` and `author: "Tikpan TV"`. Images use the original article's hosted image URL. Editorial references are kept outside the website repository and public build. This is a saved snapshot, not an automatic feed.

To replace an article, update its title, excerpt, body, dates, author and image. You can keep its ID and slug to preserve the URL, or add a new record and delete the starter. The category view initially shows seven stories; “More stories” reveals the remainder. Each topic currently has ten stories, so the first click reveals its final three.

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
node scripts/prepare-pages.mjs
node --test scripts/articles.test.mjs scripts/sync-youtube.test.mjs
python3 -m http.server 8765 --directory _site
```

The tests cover category coverage, unique articles, draft/schedule exclusion, invalid input, safe URLs, native article body blocks and the public build. The browser should additionally be checked for category navigation/history, article links, mobile navigation, video opening, radio controls, and campaign brief download.
