# Tikpan TV site

The current site uses a white and blue newsroom design. Public pages, category archives and articles now use clean directory URLs. See [SEO.md](SEO.md) for the URL map, redirects, sitemap and migration details, and [sitehoney/README.md](sitehoney/README.md) for portal compatibility. The production build is `node sitehoney/publish.mjs`.

## Earlier implementation notes

The homepage now includes Tikpan Journal between the globe intro and Featured Stories, with ten category links, SiteHoney-managed stories and advertising slots. The menu links to Home, Videos, Tikpan Radio, Advertise, About and the YouTube channel. See [ARTICLES.md](ARTICLES.md) for the article format, advertising configuration and SiteHoney publishing integration. The shared header is `components/site-header.html`; `node scripts/prepare-pages.mjs` prepares all four pages for hosting and excludes draft articles from the published files.

Open `index.html` directly to view the site. The globe texture and geography are packaged as a regular local script so the interactive hero also works from a `file://` page. You can still serve the folder over HTTP when developing or publishing it.

The hero uses a sphere projection in `globe-software.js` that maps the Earth image onto a rotating globe. WebGL renders the texture on the graphics card when available, with a lower resolution canvas fallback. The globe turns slowly on its own; drag it or use the arrow keys to spin it, with no automatic return after interaction. Africa's gold overlay follows Natural Earth country geometry, and small signals continually travel from Ghana to four destinations. Scrolling turns Africa toward the viewer, enlarges the sphere until it fills the viewport, fades to black, and reveals the featured-stories title. Animation pauses when the hero is out of view and respects reduced motion preferences. The former hero video files remain in `assets/` as source material but are no longer loaded by the page.

On desktop, once Africa finishes turning toward the viewer (34% of the hero journey), the renderer captures the globe, rim and signals into one transparent bitmap. The remaining zoom uses only a CSS transform, with no continuing WebGL or software sphere rendering. Scrolling back above that point restores the live globe. The bitmap survives resizing without rerendering. Mobile keeps its existing image-only approach, and the About coverage globe keeps its interactive renderer.

The pages use compressed WebP variants in `assets/optimized/`, responsive building images, and separate logo sizes for the header and radio controls. Original image sources remain unchanged. Regenerate variants from the repository root with `powershell -File scripts/optimize-images.ps1` (requires ImageMagick). Fonts and their Unicode subsets are hosted in `assets/fonts/` with their OFL licenses, removing the external Google Fonts stylesheet request; `node scripts/vendor-fonts.mjs` refreshes them manually.

`node scripts/prepare-globe.mjs` builds the direct-file-compatible map bundle from the original Earth JPEG and country data. It retains all African geometry used by the renderer, omitting unused clouds, other continents and country metadata. The About globe initializes within 300 pixels of the viewport. Menu art loads on opening, while radio backdrops and closing-section imagery load near the viewport. Decorative videos and repeating star/radio-art animations pause off screen or in a hidden tab; live radio playback remains independent. The software globe reuses its pixel buffer rather than allocating one every frame.

Both logo PNGs in `assets/` have transparent backgrounds and retain their supplied resolution. The initial brand loading screen runs for 1.4 seconds and no longer waits for video buffering.

The homepage featured section and the About page use the shared `video-catalog.js` catalogue. The homepage keeps its newest-first order and Load More behavior. The About page (`about.html`) ends with Popular Stories after the closing section, ranking the catalogue by numeric `viewCount` and showing the top three in the same featured layout. Updating the catalogue updates that ranking. View counts are from the saved catalogue snapshot, not live YouTube statistics. Clicking a thumbnail opens the shared YouTube player.

Tikpan Radio opens the bottom-right player on both pages, with play/pause, volume, connection status and a Zeno listening link. Closing the panel keeps audio playing. Pause closes the connection; Play starts a fresh live stream. Switching between the separate Home and About documents restarts the player.

Opening `index.html` directly requires no localhost server: the player tries the public HTTPS Zeno stream. Internet access is required, and direct playback depends on Zeno accepting the browser connection (the old site documented failures with direct playback). If blocked, use the Zeno link or the hosted relay.

For relay playback without running anything locally, set `data-radio-relay="api/radio"` on `#radio-widget` in both HTML pages and deploy the `tikpan-tv` folder as a Cloudflare Pages project, with no build command and `.` as the output directory. Include `functions/api/radio.js`, which provides the same `/api/radio` streaming relay as the old site. No admin storage, secrets or local Python server are needed for radio. Static-only hosting will not run this endpoint; it needs a compatible streaming backend. A deployed relay and audible playback still need verification on the target host/browser.

Globe dependencies and maps are stored locally: the Earth texture from the Three.js examples and Natural Earth country boundaries (public domain). `assets/globe/globe-data.js` contains the texture and country data for direct-file use. The previous Three.js files remain in `assets/vendor/` but are not loaded by the page.


## GitHub Pages and automatic YouTube sync

The repository root should contain `index.html`, `scripts/` and `.github/`. Set **Settings ? Pages ? Source** to **GitHub Actions**. Add the Google Cloud YouTube key as the repository Actions secret `YOUTUBE_API_KEY` (never in source files).

`.github/workflows/sitehoney-pages.yml` syncs the channel at minutes 17 and 47 each hour, on pushes to `main`/`master`, or manually from Actions. Use `main` or `master` as the default branch. It retrieves all uploads with pagination, refreshes titles, YouTube-hosted thumbnails, durations and view counts, then deploys a static catalogue with the site. The existing cards, Load More and Popular Stories use this generated catalogue without frontend changes. Videos themselves still play through YouTube embeds.

The deployment submits the artifact ID returned by `upload-pages-artifact` directly to GitHub's Pages deployment API, with the workflow's OIDC token and existing Pages environment. It polls for success and cancels on timeout. This avoids the artifact-discovery failure that blocked the standard deployment action even though the uploaded artifact was available through GitHub's API.

API calls happen during deployment only; visitor traffic uses no YouTube Data API quota. Each sync costs roughly two requests per 50 uploads (the first verified sync returned 110 public videos using six requests, approximately 288 units per day at 48 refreshes). A failure stops deployment, leaving the last successful published site online. Generated catalogues live in the deployment artifact; the repository snapshot stays available for direct-file previews. Run `node scripts/sync-youtube.mjs` with `YOUTUBE_API_KEY` supplied through the environment to update that snapshot locally.

The build publishes public root assets plus `assets/`. It excludes the old website, local configuration folders, credentials, workflow scripts and Cloudflare functions. Radio now uses direct Zeno playback by default on static hosting. GitHub Pages cannot run `/api/radio`; a separately hosted relay is needed if direct Zeno playback fails. Set `data-radio-relay` on `#radio-widget` in both HTML files to opt into that relay.

GitHub scheduled runs can be delayed, and public-repository schedules may be disabled after 60 days without repository activity. Check the Actions tab if updates stop. See https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule.

Validation: `node --test scripts/sync-youtube.test.mjs`.


The shared footer source is `components/site-footer.html`. Edit it once and run `node scripts/render-footer.mjs` to update both local pages. The Pages build also renders it automatically before packaging. The generated HTML remains usable when opened directly, with no runtime fetch or local server. Footer credit is centred on desktop and mobile; the About footer inherits the surrounding stories background. The home hero uses a shorter scroll journey (820svh desktop, 620svh mobile).


On screens up to 700px, the home hero uses `assets/globe/earth-mobile.webp`, exported from the original renderer with Africa facing forward. `hero-globe.js` loads the map bundle and animated globe only on desktop. Mobile scroll zoom scales and recentres that image using a compositor transform, keeping the approach into Africa without 3D rendering. Mobile uses fewer static stars and a compact hero layout above the full-width radio dock. Desktop keeps the interactive globe; it pauses when resized down to mobile.

The radio uses a lazily created Web Audio gain control to change volume on mobile browsers that ignore media-element volume. The stream is requested anonymously with CORS; Zeno's live stream was checked to return `Access-Control-Allow-Origin: *`. The audio context starts only after a Play gesture. Volume is preserved across pause/reconnect. If Web Audio is unavailable and native volume is locked, the panel directs the listener to the phone's volume buttons.


Mobile radio playback now fetches the live MP3 stream, decodes it with the pinned `mpg123-decoder` 1.0.2 worker and plays PCM buffers through the gain control. It does not use an HTML media-element source, avoiding browsers that play live media outside the Web Audio graph. Decoding loads only on Play, queues about three seconds of audio and stops the fetch, worker and scheduled buffers on Pause. Desktop retains native media playback through Web Audio. Decoder source, integrity and license notices are in `assets/radio/`.


## SiteHoney Blog Writer

Tikpan TV is connected to SiteHoney using the public [integration guide](https://app.sitehoney.co.uk/docs/blog-integration/v1.0.0/). See [ARTICLES.md](ARTICLES.md) for publishing and local preview. All new portal articles appear under News, with clean `/blog/{slug}/` URLs and complete SEO HTML. The existing YouTube-sync workflow remains the only Pages deployment path; it now also accepts SiteHoney publication requests. Placeholder articles are excluded. Generated article output is never committed.
