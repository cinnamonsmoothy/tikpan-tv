import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {escape} from './build.mjs';
const registry=JSON.parse(await readFile(new URL('./url-slugs.json',import.meta.url),'utf8'));
export const PAGE_SIZE=12;
export const categoryPath=id=>id==='home'?'/':id==='news'?'/news/':`/news/${id}/`;
export function articleRoute(post){
  const saved=registry.articles[post.id];
  const slug=saved?.slug||post.slug;
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))throw new Error('Invalid canonical slug: '+post.id);
  return {slug,path:`/stories/${slug}/`,aliases:[...new Set([post.slug,slug,...(saved?.aliases||[])])]};
}
const json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
const schema=value=>`<script type="application/ld+json">${json(value)}</script>`;
const breadcrumb=(origin,items)=>schema({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map(([name,path],i)=>({'@type':'ListItem',position:i+1,name,item:origin+path}))});
function metadata(html,{origin,path,title,description,noindex=false}){
  html=html.replace(/<title>[\s\S]*?<\/title>/g,'').replace(/<meta name="(?:description|robots)"[^>]*>/g,'').replace(/<link rel="canonical"[^>]*>/g,'').replace(/<meta property="og:(?:type|title|description|url)"[^>]*>/g,'');
  return html.replace('<head>',`<head><title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${origin}${path}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${origin}${path}">${noindex?'<meta name="robots" content="noindex,follow">':''}`);
}
export function redirectPage(origin,target){
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page moved | Tikpan TV</title><link rel="canonical" href="${escape(origin+target)}"><meta http-equiv="refresh" content="0;url=${escape(origin+target)}"></head><body><p>This page has moved. <a href="${escape(target)}">Continue to Tikpan TV</a>.</p></body></html>`;
}
export async function publishArchitecture({output,posts,catalogue,origin}){
  const aliases=new Map([['/about.html','/about/'],['/advertise.html','/advertise/'],['/contact.html','/contact/'],['/blog/','/news/']]);
  const destinations=new Set();
  for(const p of posts){const r=articleRoute(p);if(destinations.has(r.path))throw new Error('Canonical article slug collision: '+r.slug);destinations.add(r.path);for(const alias of r.aliases){aliases.set(`/blog/${alias}/`,r.path);if(alias!==r.slug)aliases.set(`/stories/${alias}/`,r.path);}}
  const rewrite=(html,current='/')=>html.replaceAll('newsroom.js?v=routes-32','newsroom.js?v=routes-33').replace(/\b(href|action)="([^"]*)"/g,(all,attr,value)=>{
    const decoded=value.replace(/&amp;/g,'&');if(!decoded||/^(?:mailto:|tel:|javascript:|data:)/i.test(decoded))return all;
    let u;try{u=new URL(decoded,origin+'/');}catch{return all;}if(u.origin!==origin)return all;
    let path=u.pathname;
    if((path==='/'||path==='/index.html')&&u.searchParams.has('category'))return `${attr}="${categoryPath(catalogue.categories.some(c=>c.id===u.searchParams.get('category'))?u.searchParams.get('category'):'home')}"`;
    if(attr==='action'&&(path==='/index.html'||path==='/'))return 'action="/search/"';
    if(path==='/index.html')path='/';
    if(decoded.startsWith('#')){if(['#featured','#radio'].includes(decoded))path='/';else if(decoded==='#top')path=current;else if(decoded==='#news')return `${attr}="/news/"`;else path=current;}
    path=aliases.get(path)||path;
    if(path==='/'&&u.hash==='#news')return `${attr}="/news/"`;
    return `${attr}="${escape(path+u.search+u.hash)}"`;
  }).replace(/(<link rel="canonical" href=")\//g,'$1'+origin+'/');
  const writePage=async(path,html)=>{const file=join(output,path.replace(/^\//,''),'index.html');await mkdir(join(file,'..'),{recursive:true});await writeFile(file,html);};
  const redirectMap=[];
  const saveRedirect=async(from,to)=>{if(from===to)return;const html=redirectPage(origin,to);if(from.endsWith('.html'))await writeFile(join(output,from.slice(1)),html);else await writePage(from,html);redirectMap.push({from,to});};
  let homepage=await readFile(join(output,'index.html'),'utf8');
  const shell=await readFile(join(output,'article.html'),'utf8');
  const mainPattern=/<main>[\s\S]*?<\/main>/;
  const navFor=active=>`<nav class="category-banner" aria-label="News categories"><div class="section-inner category-links" id="category-links">${[{id:'home',label:'Top stories'},...catalogue.categories].map(c=>`<a href="${categoryPath(c.id)}"${c.id===active?' aria-current="page"':''}>${escape(c.label)}</a>`).join('')}</div></nav>`;
  const categoryNav=navFor('home');
  if(!categoryNav||!mainPattern.test(shell))throw new Error('Missing news shell for URL architecture');
  const listingCard=(a,lead=false)=>`<article class="story-card${lead?' story-card--lead':''}"><a class="story-card-link" href="${a.url}"><div class="story-image">${a.image?.src?`<img class="story-photo" src="${escape(a.image.src)}" alt="${escape(a.image.alt)}" loading="lazy" decoding="async">`:`<span class="story-image-fallback"><img src="/assets/optimized/tikpan-logo.webp" alt="Tikpan TV"></span>`}</div><div class="story-card-copy"><div class="story-meta"><span>${escape(catalogue.categories.find(c=>c.id===a.categories[0])?.label||'News')}</span><time datetime="${escape(a.publishedAt)}">${new Date(a.publishedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}</time></div><h3>${escape(a.title)}</h3><p>${escape(a.excerpt)}</p></div></a></article>`;
  const sitemap=[{path:'/'}];
  // Clean static information pages; keep old .html bookmarks as immediate redirects.
  for(const name of ['about','advertise','contact']){
    let html=await readFile(join(output,name+'.html'),'utf8');const path=`/${name}/`;
    html=html.replace('<head>','<head><base href="/">');
    const title={about:'About Tikpan TV',advertise:'Advertise with Tikpan TV',contact:'Contact Tikpan TV'}[name];
    const desc=html.match(/<meta name="description" content="([^"]*)"/)?.[1]||title;
    html=metadata(html,{origin,path,title:title+' | Connecting Africa and the World',description:desc});
    html=rewrite(html,path).replace('</head>',breadcrumb(origin,[['Home','/'],[title,path]])+'</head>');
    await writePage(path,html);sitemap.push({path});await saveRedirect('/'+name+'.html',path);
  }
  // Crawlable category pages, including pagination, work without JavaScript.
  for(const c of catalogue.categories){
    const all=catalogue.articles.filter(a=>a.categories.includes(c.id)).sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)||a.slug.localeCompare(b.slug));
    const pages=Math.max(1,Math.ceil(all.length/PAGE_SIZE));
    for(let page=1;page<=pages;page++){
      const base=categoryPath(c.id),path=base+(page===1?'':`page/${page}/`),items=all.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE);
      const description=`${c.id==='news'?'News and reporting':c.label+' news and stories'} from Tikpan TV, connecting Africa and its communities around the world.`;
      const pager=pages>1?`<nav class="news-pagination" aria-label="News pages">${Array.from({length:pages},(_,i)=>`<a href="${base+(i===0?'':`page/${i+1}/`)}"${page===i+1?' aria-current="page"':''}>${i+1}</a>`).join('')}</nav>`:'';
      const cards=items.map((a,i)=>listingCard(a,i===0));
      const body=`<main id="main-content"><div class="news-category-region">${navFor(c.id)}<section class="newsroom" id="news" data-news-page="${page}"><div class="section-inner"><aside class="ad-slot ad-slot--wide" data-ad-slot="news-leaderboard" aria-label="Advertisement"></aside><nav class="article-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/news/">News</a>${c.id==='news'?'':`<span>/</span><span>${escape(c.label)}</span>`}</nav><div class="newsroom-heading"><h1 id="news-title">${escape(c.label)}${page>1?' — Page '+page:''}</h1><p id="news-description">${description}</p></div><div class="news-top" id="news-top">${cards[0]||'<p class="news-empty">New stories are on the way. Explore another category in the meantime.</p>'}${cards.length>1?'<div class="news-headlines">'+cards.slice(1,4).join('')+'</div>':''}</div><div class="news-card-grid" id="news-grid">${cards.slice(4).join('')}</div><div class="news-more"><button class="outline-button featured-load-button" id="news-load-more" type="button" hidden><span class="load-more-label">More stories</span></button></div>${pager}<aside class="ad-slot ad-slot--wide" data-ad-slot="news-inline" aria-label="Advertisement"></aside></div></section></div></main>`;
      let html=shell.replace(mainPattern,body).replace('<head>','<head><base href="/">');
      html=metadata(html,{origin,path,title:`${c.label}${c.id==='news'?'':' News'}${page>1?' — Page '+page:''} | Tikpan TV`,description,noindex:!all.length});
      html=rewrite(html,path).replace('</head>',breadcrumb(origin,[['Home','/'],['News','/news/'],...(c.id==='news'?[]:[[c.label,base]])])+schema({'@context':'https://schema.org','@type':'CollectionPage',url:origin+path,name:c.label,mainEntity:{'@type':'ItemList',itemListElement:items.map((a,i)=>({'@type':'ListItem',position:(page-1)*PAGE_SIZE+i+1,url:origin+a.url,name:a.title}))}})+'</head>');
      await writePage(path,html);if(all.length)sitemap.push({path});
    }
  }
  // Build SEO article pages using the unchanged portal generator, then migrate their public paths.
  for(const post of posts){const r=articleRoute(post);let html=await readFile(join(output,'blog',post.slug,'index.html'),'utf8');
    for(const alias of r.aliases)html=html.replaceAll(origin+`/blog/${alias}/`,origin+r.path);
    html=html.replace(/"@type":"BlogPosting"/g,'"@type":"NewsArticle"');
    const category=catalogue.articles.find(a=>a.id===post.id)?.categories[0]||'news';
    const label=catalogue.categories.find(c=>c.id===category)?.label||'News';
    html=html.replace(/<nav class="article-breadcrumb"[\s\S]*?<\/nav>/,`<nav class="article-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="${categoryPath(category)}">${escape(label)}</a><span>/</span><span aria-current="page">${escape(post.title)}</span></nav>`);
    html=rewrite(html,r.path).replace('</head>',breadcrumb(origin,[['Home','/'],[label,categoryPath(category)],[post.title,r.path]])+'</head>');
    await writePage(r.path,html);sitemap.push({path:r.path,lastmod:post.updatedAt});
  }
  for(const [from,to] of aliases)await saveRedirect(from,to);
  const searchPath='/search/';
  let searchHTML=await readFile(join(output,'news/index.html'),'utf8');
  searchHTML=metadata(searchHTML,{origin,path:searchPath,title:'Search stories | Tikpan TV',description:'Search Tikpan TV stories and reporting.',noindex:true});
  searchHTML=searchHTML.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,'');
  searchHTML=searchHTML.replace(/<nav class="news-pagination"[\s\S]*?<\/nav>/,'').replace('href="/news/#main-content"','href="/search/#main-content"');
  await writePage(searchPath,searchHTML);
  // Update every homepage link after injecting server-rendered portal cards.
  homepage=homepage.replace(/<nav class="category-banner"[\s\S]*?<\/nav>/,navFor('home'));
  homepage=rewrite(homepage,'/').replace('<head>','<head><base href="/"><script defer src="/legacy-urls.js"></script>');
  homepage=homepage.replace('</head>',schema({'@context':'https://schema.org','@type':'WebSite',name:'Tikpan TV',url:origin+'/',publisher:{'@type':'Organization',name:'Tikpan TV',url:origin+'/'}})+'</head>');
  await writeFile(join(output,'index.html'),homepage);
  const legacyArticles=Object.fromEntries(posts.flatMap(p=>articleRoute(p).aliases.map(s=>[s,articleRoute(p).path])));
  await writeFile(join(output,'legacy-urls.js'),`(()=>{const u=new URL(location.href),categories=${json(catalogue.categories.map(c=>c.id))},paths=${json(Object.fromEntries(catalogue.categories.map(c=>[c.id,categoryPath(c.id)])))},articles=${json(legacyArticles)};let target;if(u.pathname==='/article.html'){target=articles[u.searchParams.get('slug')]||'/news/';}else if(u.pathname==='/'||u.pathname==='/index.html'){if(u.searchParams.has('category'))target=paths[u.searchParams.get('category')]||'/';else if(u.searchParams.has('q'))target='/search/?q='+encodeURIComponent(u.searchParams.get('q'));else if(u.pathname==='/index.html')target='/'+u.search+u.hash;}if(target&&target!==u.pathname+u.search+u.hash)location.replace(target);})();`);
  await writeFile(join(output,'article.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Find your story | Tikpan TV</title><link rel="canonical" href="${origin}/news/"><script defer src="/legacy-urls.js"></script></head><body><p><a href="/news/">Browse Tikpan TV news</a></p></body></html>`);
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemap.map(x=>`<url><loc>${escape(origin+x.path)}</loc>${x.lastmod?`<lastmod>${escape(x.lastmod)}</lastmod>`:''}</url>`).join('')+'</urlset>\n';
  await writeFile(join(output,'sitemap.xml'),xml);await writeFile(join(output,'blog/sitemap.xml'),xml);
  await writeFile(join(output,'robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  await writeFile(join(output,'url-redirects.json'),json({version:1,redirects:redirectMap}));
  await writeFile(join(output,'404.html'),`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Tikpan TV</title><link rel="stylesheet" href="/styles.css"></head><body><main class="section-inner page-intro"><h1>This page isn’t available.</h1><p>Browse the latest stories or return to the homepage.</p><p><a href="/">Home</a> · <a href="/news/">News</a> · <a href="/contact/">Contact</a></p></main></body></html>`);
  return {sitemap,redirects:redirectMap};
}
