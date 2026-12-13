import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export async function renderHeaders() {
  const root = new URL('../', import.meta.url);
  const template = await readFile(new URL('components/site-header.html', root), 'utf8');
  for (const page of ['index.html', 'about.html', 'advertise.html', 'article.html', 'contact.html']) {
    const home = page === 'index.html';
    const values = {
      HOME_URL: home ? '#top' : 'index.html#top',
      NEWS_URL: home ? '#news' : 'index.html#news',
      VIDEOS_URL: home ? '#featured' : 'index.html#featured',
      RADIO_URL: home ? '#radio' : 'index.html#radio',
      HOME_CURRENT: home ? 'aria-current="page"' : '',
      ABOUT_CURRENT: page === 'about.html' ? 'aria-current="page"' : '',
      CONTACT_CURRENT: page === 'contact.html' ? 'aria-current="page"' : '',
      ADVERTISE_CURRENT: page === 'advertise.html' ? 'aria-current="page"' : ''
    };
    const header = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!(key in values)) throw new Error(`Unknown header variable ${key}`);
      return values[key];
    });
    const path = new URL(page, root);
    const html = await readFile(path, 'utf8');
    const pattern = /<header class="site-header"[^>]*>[\s\S]*?<\/header>/g;
    if ([...html.matchAll(pattern)].length !== 1) throw new Error(`Expected one site header in ${page}`);
    await writeFile(path, html.replace(pattern, header));
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await renderHeaders();
