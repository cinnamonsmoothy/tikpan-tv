import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {articleRoute} from './architecture.mjs';
const out=new URL('../_site/',import.meta.url);
const text=path=>readFile(new URL(path,out),'utf8');
const catalogue=JSON.parse(await text('articles.json'));
const routes=JSON.parse(await text('url-redirects.json'));
const origin='https://tikpan.tv';
const file=path=>path==='/'?'index.html':path.endsWith('/')?path.slice(1)+'index.html':path.slice(1);

test('canonical URLs are unique clean paths and agree across catalogue, metadata and article schema',async()=>{
 const paths=new Set();
 for(const a of catalogue.articles){
  assert.match(a.url,/^\/stories\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/);assert.ok(!a.url.includes('/sample-'));
  assert.ok(!paths.has(a.url));paths.add(a.url);
  const html=await text(file(a.url));
  const canonical=[...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];assert.equal(canonical.length,1);assert.equal(canonical[0][1],origin+a.url);
  const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
  assert.ok(schemas.some(s=>s['@type']==='NewsArticle'&&s.mainEntityOfPage===origin+a.url));assert.ok(schemas.some(s=>s['@type']==='BreadcrumbList'));
  assert.match(html,/data-sitehoney-rendered/);assert.match(html,/id="article-body"/);
 }
});
test('every legacy redirect is one hop to an existing canonical route',async()=>{
 const sources=new Set(routes.redirects.map(r=>r.from));
 for(const r of routes.redirects){assert.ok(!sources.has(r.to));await access(new URL(file(r.to),out));const html=await text(file(r.from));assert.ok(html.includes('content="0;url='+origin+r.to+'"'));}
 assert.ok(routes.redirects.some(r=>r.from.startsWith('/blog/sample-')&&r.to.startsWith('/stories/')));
});
test('site-wide sitemap contains only canonical indexable pages, and portal status remains at its existing path',async()=>{
 const xml=await text('sitemap.xml'),urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 assert.equal(new Set(urls).size,urls.length);assert.ok(urls.includes(origin+'/about/'));assert.ok(urls.includes(origin+'/news/'));
 for(const url of urls){assert.ok(url.startsWith(origin+'/'));assert.doesNotMatch(url,/sample-|\.html|\?|\/blog\//);const html=await text(file(url.slice(origin.length)));assert.doesNotMatch(html,/<meta name="robots" content="noindex/);}
 assert.match(await text('robots.txt'),/Sitemap: https:\/\/tikpan.tv\/sitemap.xml/);
 assert.equal(JSON.parse(await text('blog/sitehoney-status.json')).count,catalogue.articles.length);
 if(!catalogue.articles.some(a=>a.categories.includes('sports')))assert.match(await text('news/sports/index.html'),/noindex,follow/);
});
test('news pagination exposes every published article without JavaScript and uses distinct pages',async()=>{
 const pages=Math.ceil(catalogue.articles.length/12),found=new Set();
 for(let page=1;page<=pages;page++){
  const path=page===1?'news/index.html':`news/page/${page}/index.html`,html=await text(path);
  const content=html.match(/<div class="news-top"[\s\S]*?<div class="news-more">/)[0];
  const links=[...content.matchAll(/class="story-card-link" href="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(links.length<=12);for(const link of links){assert.ok(!found.has(link));found.add(link);}
 }
 assert.equal(found.size,catalogue.articles.length);
});
test('static page links stay on canonical routes and retain anchor destinations',async()=>{
 for(const path of ['index.html','about/index.html','advertise/index.html','contact/index.html','news/index.html']){
  const html=await text(path);assert.match(html,/<base href="\/">/);
  for(const [,href] of html.matchAll(/href="([^"]+)"/g)){
   if(!href.startsWith('/'))continue;
   const url=new URL(href.replaceAll('&amp;','&'),origin);await access(new URL(file(url.pathname),out));
   assert.ok(!/\/(?:about|advertise|contact|index)\.html/.test(url.pathname));
  }
 }
 assert.match(await text('search/index.html'),/noindex,follow/);
});
test('existing article IDs keep their registered route even when a portal slug is edited',()=>{
 const first=catalogue.articles[0];if(!first)return;assert.equal(articleRoute({id:first.id,slug:'a-new-editorial-slug'}).path,first.url);
});
