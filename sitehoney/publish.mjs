import { readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build, fetchPosts, render, escape, validateConfig } from './build.mjs';
import { preparePages } from '../scripts/prepare-pages.mjs';
import '../content-model.js';
import {articleRoute,publishArchitecture} from './architecture.mjs';

const root=new URL('../',import.meta.url),packageDir=fileURLToPath(new URL('./',import.meta.url));
export function toCatalogue(posts,categories){
  if(posts.some(post=>post.status!=='published'))throw new Error('Only SiteHoney published articles can enter the public catalogue.');
  const catalogue={schemaVersion:1,categories,articles:posts.map(p=>({
    id:p.id,slug:articleRoute(p).slug,sourceSlug:p.slug,title:p.title,categories:['news'],status:'published',publishedAt:p.publishedAt,updatedAt:p.updatedAt,featured:false,author:p.author||'Tikpan TV',excerpt:p.excerpt||p.seoDescription||p.title,
    contentType:'article',url:articleRoute(p).path,
    // The catalogue powers cards only. Complete sanitised content is in canonical HTML pages.
    body:[{type:'paragraph',text:p.excerpt||p.title}],
    ...(p.cover?{image:{src:p.cover,alt:p.coverAlt||p.title}}:{}),
  }))};
  return globalThis.TikpanContentModel.validateCatalogue(catalogue);
}
const extraHead=`<base href="/"><link rel="stylesheet" href="{{cssUrl}}">`;
export async function prepareTemplates(){
  const path=new URL('./templates/',import.meta.url);await mkdir(path,{recursive:true});
  let shell=await readFile(new URL('article.html',root),'utf8');
  shell=shell.replace(/<title>[\s\S]*?<\/title>/,'').replace(/<meta name="(?:description|robots)"[^>]*>/g,'');
  shell=shell.replace('href="#main-content"','href="{{articleUrl}}#main-content"');
  const mount=/<div id="article-content"[^>]*>[\s\S]*?<\/div>/;
  if(!mount.test(shell))throw new Error('Tikpan article template is missing its article mount.');
  const body=await readFile(new URL('./article-body.html',import.meta.url),'utf8');
  const head=`<title>{{seoTitle}} | Tikpan TV</title><meta name="description" content="{{description}}"><link rel="canonical" href="{{canonical}}"><meta property="og:type" content="article"><meta property="og:title" content="{{seoTitle}}"><meta property="og:description" content="{{description}}"><meta property="og:url" content="{{canonical}}"><meta property="og:image" content="{{cover}}"><meta name="twitter:card" content="summary_large_image"><script type="application/ld+json">{{structuredData}}</script>`;
  const article=shell.replace('<head>','<head>'+extraHead+head).replace(mount,`<div id="article-content" data-sitehoney-rendered="{{articleUrl}}">${body}</div>`).replace('id="article-category-link">Stories','id="article-category-link">News');
  await writeFile(new URL('article.html',path),article);
  const listingHead='<title>News &amp; articles | Tikpan TV</title><meta name="description" content="{{blogDescription}}"><link rel="canonical" href="{{canonical}}"><meta property="og:type" content="website"><meta property="og:title" content="News &amp; articles | Tikpan TV"><meta property="og:description" content="{{blogDescription}}"><meta property="og:url" content="{{canonical}}">';
  const listingBody='<div id="blog-listing" class="sitehoney-listing"><header class="article-heading"><h1>News &amp; articles</h1><p class="article-standfirst">{{blogDescription}}</p></header><div class="news-card-grid">{{cards}}</div></div>';
  const listing=shell.replace('<head>','<head>'+extraHead+listingHead).replace(mount,listingBody).replace(/href="\{\{articleUrl\}\}#main-content"/,'href="{{blogUrl}}#main-content"');
  await writeFile(new URL('listing.html',path),listing);
  await cp(new URL('./card.html',import.meta.url),new URL('card.html',path));
  await cp(new URL('./blog.css',import.meta.url),new URL('blog.css',path));
  return fileURLToPath(path);
}
export function homeNews(html,posts,card,config){
  const cards=posts.slice(0,7).map(p=>render(card,{
    title:p.title,excerpt:p.excerpt||p.seoDescription||p.title,author:p.author||'Tikpan TV',articleUrl:`${config.origin}/blog/${p.slug}/`,publishedAt:p.publishedAt,date:new Date(p.publishedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),
    coverImage:p.cover?`<img class="story-photo" src="${escape(p.cover)}" alt="${escape(p.coverAlt||p.title)}" loading="lazy" decoding="async">`:'',
  }));
  const top=cards.length?cards[0].replace('class="story-card"','class="story-card story-card--lead"')+(cards.length>1?'<div class="news-headlines">'+cards.slice(1,4).map(c=>c.replace('class="story-card"','class="story-card story-card--compact"')).join('')+'</div>':''):'<p class="news-empty">New stories are on the way. Check back for the latest from Tikpan TV.</p>';
  const topPattern=/<div class="news-top" id="news-top"><\/div>/;
  if(!topPattern.test(html))throw new Error('Homepage news mount changed; update the SiteHoney adapter before deploying.');
  html=html.replace(topPattern,`<div class="news-top${cards.length===1?' news-top--single':''}" id="news-top">${top}</div>`).replace('<div class="news-card-grid" id="news-grid"></div>',`<div class="news-card-grid" id="news-grid">${cards.slice(4).join('')}</div>`);
  html=html.replace(/(<div class="news-more">[\s\S]*?<\/button><\/div>)/,'$1<div class="news-all-stories"><a href="/blog/">All news &amp; articles</a></div>');
  html=html.replace('<noscript><p>Enable JavaScript to browse the articles.</p></noscript>','<noscript><p><a href="/blog/">Read all news and articles</a></p></noscript>');
  return html.replace('<head>','<head><link rel="canonical" href="https://tikpan.tv/">');
}
export async function publishWebsite({posts}={}){
  const config=validateConfig(JSON.parse(await readFile(new URL('./sitehoney.json',import.meta.url),'utf8')));
  posts=posts||await fetchPosts(config);
  const source=JSON.parse(await readFile(new URL('articles.json',root),'utf8'));
  const catalogue=toCatalogue(posts,source.categories);
  await preparePages({catalogue});
  await prepareTemplates();
  const output=fileURLToPath(new URL('_site/',root));
  await build({config,posts,outDir:output,packageDir});
  const homepage=new URL('index.html',new URL('_site/',root));
  await writeFile(homepage,homeNews(await readFile(homepage,'utf8'),posts,await readFile(new URL('./card.html',import.meta.url),'utf8'),config));
  // Legacy query-string URLs are an entry point only, never an indexable article shell.
  const legacy=new URL('article.html',new URL('_site/',root));
  await writeFile(legacy,(await readFile(legacy,'utf8')).replace('<head>','<head><meta name="robots" content="noindex,follow"><link rel="canonical" href="https://tikpan.tv/blog/">'));
  await publishArchitecture({output,posts,catalogue,origin:config.origin});
  console.log(`Tikpan TV: ${posts.length} SiteHoney articles published as complete HTML; homepage and video catalogue preserved.`);
  return {posts,catalogue};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await publishWebsite();
