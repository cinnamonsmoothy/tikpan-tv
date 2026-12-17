# Tikpan TV URL structure

| Content | Canonical URL |
| --- | --- |
| Homepage / top stories | `/` |
| News | `/news/` |
| News categories | `/news/sports/`, `/news/business/`, `/news/politics/`, `/news/entertainment/`, `/news/africa/`, `/news/world/`, `/news/lifestyle/`, `/news/science-technology/` |
| Archive pagination | `/news/page/2/` or `/news/sports/page/2/` |
| Articles | `/stories/descriptive-article-slug/` |
| About | `/about/` |
| Advertise | `/advertise/` |
| Contact | `/contact/` |
| Search | `/search/?q=keyword` (noindex, follow) |
| Video and radio sections | `/#featured`, `/#radio` |

Article URLs are independent of their category so recategorising a story does not break its links. Existing article IDs have stable slug mappings in `sitehoney/url-slugs.json`. Current `sample-` prefixes are removed in the public URL only; portal records and IDs are preserved. Future articles default to the slug supplied by the portal. Use lowercase descriptive words separated by hyphens, and keep published slugs stable. Do not edit the registry's canonical slug without adding a redirect for the previous value.

Every populated archive is rendered as complete HTML with 12 stories per page and crawlable pagination. Empty categories remain available to readers but are noindex and omitted from the sitemap until populated. Portal content currently assigns all articles to News, as in the existing integration; this migration does not infer a category from a headline.

All indexable pages have self-referencing absolute canonical URLs. Article pages include NewsArticle and BreadcrumbList structured data. Category pages include CollectionPage and ItemList data. `/sitemap.xml` contains canonical pages only; `/robots.txt` declares it. Submit `https://tikpan.tv/sitemap.xml` in Google Search Console after migration. Search Console access is not part of this deployment.

GitHub Pages does not run server redirects. Old `.html` pages and `/blog/{slug}/` articles use immediate meta refresh plus canonical links. Old category and legacy article query URLs need a small migration script, because static HTML cannot vary by query string. `/url-redirects.json` provides exact mappings for future edge/server HTTP 301 rules. Unknown URLs return an actual 404 rather than redirecting to the homepage. Preserve legacy redirects for at least a year.

The pinned SiteHoney generator, feed, version digest, status marker path (`/blog/sitehoney-status.json`), image sanitisation and deployment trigger are preserved. The post-build architecture adapter creates clean public URLs without changing portal article records.

Build: `node sitehoney/publish.mjs`
Checks: `node --test scripts/sync-youtube.test.mjs scripts/articles.test.mjs sitehoney/integration.test.mjs`
