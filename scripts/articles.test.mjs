import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import '../content-model.js';

const { validateCatalogue, publishedArticles, safeURL } = globalThis.TikpanContentModel;
const saved = JSON.parse(await readFile(new URL('../articles.json', import.meta.url), 'utf8'));
const fresh = () => ({...structuredClone(saved), articles: [0,1].map(i=>({id:'test-'+i,slug:'test-'+i,title:'Test story '+i,categories:['news'],status:'published',publishedAt:'2026-12-01T10:00:00Z',updatedAt:'2026-12-01T10:00:00Z',featured:false,author:'Tikpan TV',excerpt:'A test article summary',contentType:'article',body:[{type:'paragraph',text:'Original test story content.'}],image:{src:'assets/optimized/tikpan-logo.webp',alt:'Tikpan TV'}}))});

test('source retains category definitions but publishes no starter articles', () => {
  validateCatalogue(saved);
  assert.equal(saved.articles.length, 0);
  assert.equal(saved.categories.length, 9);
  assert.ok(saved.categories.some(category => category.id === 'news'));
});
test('drafts and future-dated stories are excluded and public stories sort newest first', () => {
  const data = fresh();
  data.articles[0].status = 'draft';
  data.articles[1].publishedAt = '2099-01-01T00:00:00Z';
  const visible = publishedArticles(data, Date.parse('2026-12-04T00:00:00Z'));
  assert.ok(!visible.some(article => article.id === data.articles[0].id || article.id === data.articles[1].id));
  assert.ok(visible.every((article, index) => index === 0 || Date.parse(visible[index - 1].publishedAt) >= Date.parse(article.publishedAt)));
});
test('duplicate slugs, unknown categories and invalid dates fail validation', () => {
  for (const mutate of [
    data => { data.articles[1].slug = data.articles[0].slug; },
    data => { data.articles[0].categories = ['unknown']; },
    data => { data.articles[0].publishedAt = 'not a date'; }
  ]) {
    const data = fresh(); mutate(data);
    assert.throws(() => validateCatalogue(data));
  }
});
test('raw HTML blocks and active URL protocols cannot enter the renderer', () => {
  const data = fresh(); data.articles[0].body = [{type:'html',text:'<script>alert(1)</script>'}];
  assert.throws(() => validateCatalogue(data));
  for (const url of ['javascript:alert(1)','data:text/html,test','//tracker.example/ad','https://user:password@example.com/ad','https:\\example.com','https://example.com/\nscript']) assert.equal(safeURL(url),'',url);
  for (const url of ['assets/photo.webp','https://example.com/photo.jpg','advertise.html']) assert.ok(safeURL(url));
});
test('native article headings, quotes and lists are valid JSON blocks without an external source', () => {
  const data = fresh();
  delete data.articles[0].source;
  data.articles[0].contentType = 'article';
  data.articles[0].body = [{type:'heading',text:'A new perspective'},{type:'paragraph',text:'Original reporting.'},{type:'quote',text:'A voice from the community.'},{type:'list',items:['First point','Second point']}];
  assert.doesNotThrow(() => validateCatalogue(data));
});
test('prepared website contains the public bundle, four pages and no draft stories', async () => {
  const publicData = JSON.parse(await readFile(new URL('../_site/articles.json', import.meta.url), 'utf8'));
  validateCatalogue(publicData);
  assert.ok(publicData.articles.every(article => article.status === 'published' && Date.parse(article.publishedAt) <= Date.now()));
  for (const page of ['index.html','about/index.html','advertise/index.html','contact/index.html']) {
    const html = await readFile(new URL(`../_site/${page}`, import.meta.url), 'utf8');
    assert.ok(html.includes('articles-data.js'));
    assert.ok(html.includes('href="/advertise/"'));
    assert.ok(!html.includes('{{'));
  }
});
