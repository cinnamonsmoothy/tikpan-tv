import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build, clean } from './build.mjs';
import { prepareTemplates, toCatalogue, homeNews } from './publish.mjs';

const config=JSON.parse(await readFile(new URL('./sitehoney.json',import.meta.url),'utf8'));
const source=JSON.parse(await readFile(new URL('../articles.json',import.meta.url),'utf8'));
export const fixture={id:'integration-verification',slug:'integration-verification',title:'A story from Ghana & beyond',excerpt:'Independent voices and useful perspectives',html:'<p>Full original story content from SiteHoney.</p><h2>A useful perspective</h2><img src="https://placehold.co/800x400.png" alt="An accessible chart"><script>alert(1)</script><a href="javascript:alert(1)">Unsafe link</a>',cover:'https://placehold.co/1200x720.png',coverAlt:'Tikpan article cover',seoTitle:'A story from Ghana & beyond',seoDescription:'A proper description for search and sharing',author:'Tikpan TV',status:'published',version:1,publishedAt:'2026-12-01T10:00:00Z',updatedAt:'2026-12-02T10:00:00Z'};

test('only portal publications populate the existing news model, under News',()=>{
  assert.equal(source.articles.length,0);
  const catalogue=toCatalogue([fixture],source.categories);
  assert.deepEqual(catalogue.articles[0].categories,['news']);
  assert.equal(catalogue.articles[0].url,'/stories/integration-verification/');
  assert.equal(catalogue.articles[0].author,'Tikpan TV');
  assert.throws(()=>toCatalogue([{...fixture,status:'draft'}],source.categories),/Only SiteHoney published/);
  assert.deepEqual(toCatalogue([],source.categories).articles,[]);
});

test('canonical article HTML contains the complete body, metadata, native layout and sanitised inline images',async()=>{
  await prepareTemplates();
  const outDir=await mkdtemp(join(tmpdir(),'tikpan-sitehoney-'));
  try{
    await writeFile(join(outDir,'index.html'),'Existing Tikpan homepage');
    await build({config,posts:[structuredClone(fixture)],outDir,packageDir:resolve('sitehoney')});
    const html=await readFile(join(outDir,'blog/integration-verification/index.html'),'utf8');
    assert.match(html,/<h1>A story from Ghana &amp; beyond<\/h1>/);assert.match(html,/Full original story content/);
    assert.match(html,/rel="canonical" href="https:\/\/tikpan.tv\/blog\/integration-verification\/"/);
    assert.match(html,/<base href="\/">/);assert.match(html,/data-sitehoney-rendered/);assert.match(html,/data-ad-slot="article-sidebar"/);assert.match(html,/site-header/);assert.match(html,/site-footer/);
    assert.match(html,/alt="An accessible chart"/);assert.doesNotMatch(html,/alert\(1\)|javascript:|Loading story|name="robots" content="noindex/);
    const schema=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);assert.equal(schema.headline,fixture.title);assert.equal(schema.mainEntityOfPage,'https://tikpan.tv/blog/integration-verification/');
    const listing=await readFile(join(outDir,'blog/index.html'),'utf8');
    assert.match(listing,/href="https:\/\/tikpan.tv\/blog\/integration-verification\/"/);
    assert.match(listing,/id="blog-listing"/);assert.doesNotMatch(listing,/id="article-content"/);
    assert.match(await readFile(join(outDir,'blog/sitemap.xml'),'utf8'),/integration-verification/);
    assert.equal(await readFile(join(outDir,'index.html'),'utf8'),'Existing Tikpan homepage');
    await build({config,posts:[],outDir,packageDir:resolve('sitehoney')});
    await assert.rejects(readFile(join(outDir,'blog/integration-verification/index.html')),{code:'ENOENT'});
    assert.doesNotMatch(await readFile(join(outDir,'blog/sitemap.xml'),'utf8'),/integration-verification/);
  }finally{await rm(outDir,{recursive:true,force:true});}
});

test('homepage exposes crawlable story links while preserving video and radio sections',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const card=await readFile(new URL('./card.html',import.meta.url),'utf8');
  const result=homeNews(html,[fixture],card,config);
  assert.match(result,/href="https:\/\/tikpan.tv\/blog\/integration-verification\/"/);assert.doesNotMatch(result,/news-all-stories|All news &amp; articles/);
  for(const id of ['featured','radio','news']){assert.ok(html.includes('id="'+id+'"'));assert.ok(result.includes('id="'+id+'"'));}
  assert.match(result,/story-card--lead/);assert.doesNotMatch(result,/sample-/);
  assert.match(homeNews(html,[],card,config),/New stories are on the way/);
});


test('image layouts survive sanitisation without allowing injected CSS or attributes',()=>{
  for(const layout of ['left','right','full']){
    const html=clean('<img src="https://example.com/image.png" alt="Photo" data-image-align="'+layout+'" style="position:fixed" onerror="alert(1)">');
    assert.ok(html.includes('data-image-align="'+layout+'"'));assert.doesNotMatch(html,/style=|onerror|alert/);
  }
  assert.match(clean('<img src="https://example.com/x.png" data-image-align="evil">'),/data-image-align="full"/);
});

// The production build must preserve clean routes and legacy article destinations.
import './architecture.test.mjs';
