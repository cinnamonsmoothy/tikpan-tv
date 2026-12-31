/* Newsroom interface. Article publishing stays in content-model.js / newsroom.js. */
(() => {
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  document.querySelectorAll('[data-today]').forEach(element => {
    element.textContent = new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
    element.dateTime = new Date().toISOString().slice(0,10);
  });
  document.querySelectorAll('[data-year]').forEach(element => { element.textContent = new Date().getFullYear(); });
  const menuToggle = $('.menu-toggle'), menu = $('#mobile-nav');
  const searchToggle = $('.search-toggle'), searchPanel = $('#site-search');
  const siteHeader = $('#site-header');
  const mobileHeaderQuery = matchMedia('(max-width:800px)');
  function showMobileHeader(visible) {
    siteHeader.classList.toggle('header-scroll-hidden',mobileHeaderQuery.matches && !visible);
    document.documentElement.classList.toggle('mobile-header-visible',mobileHeaderQuery.matches && visible);
  }
  let menuBackground = [];
  function setMenu(open) {
    if (!menu || !menuToggle) return;
    if (open === !menu.hidden) return;
    if (!open && menu.contains(document.activeElement)) menuToggle.focus();
    menu.hidden = !open;
    document.body.classList.toggle('mobile-menu-open',open);
    document.documentElement.classList.toggle('mobile-menu-open',open);
    if (open) {
      showMobileHeader(true);
      menuBackground = [...document.body.children].filter(element => !element.contains(menu) && !['SCRIPT','STYLE','LINK'].includes(element.tagName)).map(element => ({element,inert:element.inert}));
      menuBackground.forEach(({element}) => { element.inert = true; });
    } else {
      menuBackground.forEach(({element,inert}) => { element.inert = inert; });
      menuBackground = [];
    }
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  function setSearch(open) {
    searchPanel.hidden = !open; searchToggle.setAttribute('aria-expanded',String(open));
    if (open) { showMobileHeader(true);$('#story-search').focus(); }
  }
  menuToggle?.addEventListener('click',() => { const open = menu.hidden; setSearch(false); setMenu(open); });
  document.addEventListener('click',event => {
    if (menu && !menu.hidden && !event.target.closest('#site-header')) setMenu(false);
  });
  menu?.querySelectorAll('a').forEach(link => link.addEventListener('click',() => setMenu(false)));
  searchToggle.addEventListener('click',() => { const open = searchPanel.hidden; setMenu(false); setSearch(open); });
  document.addEventListener('keydown',event => {
    if (event.key === 'Tab' && menu && !menu.hidden) {
      const controls = [...$('#site-header').querySelectorAll('a,button,summary,input')].filter(element => element.getClientRects().length && !element.closest('[hidden]'));
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault();last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault();first.focus(); }
    }
    if (event.key !== 'Escape') return;
    if (!searchPanel.hidden) { setSearch(false); searchToggle.focus(); }
    if (menu && !menu.hidden) { setMenu(false); menuToggle.focus(); }
  });
  window.matchMedia('(min-width:801px)').addEventListener('change',event => { if(event.matches) setMenu(false); });
  // Use a small direction threshold so normal touch jitter never flickers the header.
  let headerScrollAnchor = Math.max(0,scrollY), headerScrollFrame = 0;
  function updateMobileHeader() {
    headerScrollFrame = 0;
    const position = Math.max(0,Math.min(scrollY,document.documentElement.scrollHeight-innerHeight));
    if (!mobileHeaderQuery.matches) { showMobileHeader(true);headerScrollAnchor = position;return; }
    if (!menu.hidden || !searchPanel.hidden || position < 24) {
      showMobileHeader(true);headerScrollAnchor = position;return;
    }
    const delta = position-headerScrollAnchor;
    if (Math.abs(delta) < 10) return;
    showMobileHeader(delta < 0);
    headerScrollAnchor = position;
  }
  window.addEventListener('scroll',() => {
    if (!headerScrollFrame) headerScrollFrame = requestAnimationFrame(updateMobileHeader);
  },{passive:true});
  new ResizeObserver(() => {
    if (menu.hidden) document.documentElement.style.setProperty('--mobile-header-height',siteHeader.offsetHeight+'px');
  }).observe(siteHeader);
  mobileHeaderQuery.addEventListener('change',() => { headerScrollAnchor = Math.max(0,scrollY);showMobileHeader(true); });
  siteHeader.addEventListener('focusin',() => showMobileHeader(true));
  showMobileHeader(true);
  // Reflect homepage section links and category browsing in the main navigation.
  function updateNavigation() {
    const links = [...document.querySelectorAll('.desktop-nav a, .mobile-nav a')];
    const section = location.hash || (location.search ? '#news' : '#top');
    links.forEach(link => {
      const url = new URL(link.href,location.href);
      const currentPage = url.pathname === location.pathname || !link.closest('.mobile-news-categories') && url.pathname === '/news/' && /^(?:\/news\/|\/stories\/)/.test(location.pathname) || /^\/(?:index\.html)?$/.test(url.pathname) && /^\/(?:index\.html)?$/.test(location.pathname);
      const isHome = /^\/(?:index\.html)?$/.test(location.pathname);
      const active = currentPage && (isHome ? (url.hash || '#top') === section : !url.hash || url.hash === location.hash);
      if (active) link.setAttribute('aria-current','page'); else link.removeAttribute('aria-current');
    });
  }
  updateNavigation();
  window.addEventListener('hashchange',updateNavigation);
  window.addEventListener('popstate',updateNavigation);
  $('#category-links')?.addEventListener('click',() => queueMicrotask(updateNavigation));
  const videos = Array.isArray(window.TIKPAN_VIDEO_CATALOG) ? window.TIKPAN_VIDEO_CATALOG : [];
  const dialog = $('#video-dialog'), wrap = $('#player-wrap'), close = $('#dialog-close');
  let lastTrigger;
  function openVideo(video,trigger) {
    lastTrigger = trigger;
    $('#dialog-title').textContent = video.title;
    $('#dialog-youtube').href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`;
    wrap.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?autoplay=1&rel=0" title="${escape(video.title)}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    dialog.showModal();document.body.classList.add('dialog-open');close.focus();
  }
  close.addEventListener('click',() => dialog.close());
  dialog.addEventListener('click',event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if(event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });
  dialog.addEventListener('close',() => { wrap.replaceChildren();document.body.classList.remove('dialog-open');lastTrigger?.focus({preventScroll:true}); });
  function videoCard(video) {
    const article = document.createElement('article');article.className = 'feature-card';
    article.innerHTML = `<button class="video-trigger" type="button" aria-label="Play ${escape(video.title)}"><div class="video-image"><img src="${escape(video.thumbnail)}" alt="" loading="lazy" decoding="async"><span class="video-play" aria-hidden="true">▶</span><span class="video-duration">${escape(video.duration)}</span></div></button><div class="video-info"><h3>${escape(video.title)}</h3></div>`;
    const button = article.querySelector('button');button.addEventListener('click',() => openVideo(video,button));return article;
  }
  const featured = $('#featured-grid'), more = $('#featured-more-grid'), load = $('#featured-load-button');
  let shown = Math.min(3,videos.length);
  if(featured) featured.replaceChildren(...videos.slice(0,shown).map(videoCard));
  if(load) {
    load.hidden = shown >= videos.length;
    load.addEventListener('click',() => { const next = videos.slice(shown,shown+6);more.append(...next.map(videoCard));shown += next.length;load.hidden = shown >= videos.length; });
  }
})();

// Original radio parallax and waves, with motion preferences respected.
(() => {
const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)');
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const radioArt = document.querySelector('.radio-art');
const radioPieces = radioArt ? [...radioArt.querySelectorAll('[data-parallax]')] : [];
if (radioArt && radioPieces.length) {
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0, frame = 0;
  const drawRadioParallax = () => {
    frame = 0;
    currentX += (targetX - currentX) * .18;
    currentY += (targetY - currentY) * .18;
    radioPieces.forEach(piece => {
      const depth = Number(piece.dataset.parallax);
      piece.style.transform = `perspective(650px) rotateX(${(-currentY * 16 * depth).toFixed(2)}deg) rotateY(${(currentX * 18 * depth).toFixed(2)}deg)`;
    });
    if (Math.abs(targetX - currentX) > .001 || Math.abs(targetY - currentY) > .001) {
      frame = requestAnimationFrame(drawRadioParallax);
    }
  };
  const scheduleRadioParallax = () => {
    if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(drawRadioParallax);
  };
  radioArt.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reducedMotion.matches) return;
    const rect = radioArt.getBoundingClientRect();
    targetX = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
    targetY = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
    scheduleRadioParallax();
  });
  radioArt.addEventListener('pointerleave', () => {
    targetX = targetY = 0;
    scheduleRadioParallax();
  });
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    targetX = targetY = currentX = currentY = 0;
    radioPieces.forEach(piece => piece.style.removeProperty('transform'));
  });
}



const video=document.querySelector('.radio-backdrop');
if(video){
 let visible=false;
 const sync=()=>{if(reducedMotion.matches||document.hidden||!visible){video.pause();return;} const source=video.querySelector('source');if(!source.src){source.src=source.dataset.src;video.load();}video.play().catch(()=>{});};
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{rootMargin:'100px'}).observe(video);
 document.addEventListener('visibilitychange',sync);reducedMotion.addEventListener('change',sync);
}
// Apply the original button treatments to static and dynamically rendered controls.
function styleButtons(){
 document.querySelectorAll('[data-open-radio]').forEach(button=>{
  if(button.classList.contains('radio-button'))return;
  const label=button.textContent.replace(/[▶↓↑→←↗]/g,'').trim();
  button.classList.remove('solid-button','globe-text-link');button.classList.add('radio-button');
  button.replaceChildren();
  ['navy','blue','cyan'].forEach(colour=>{const span=document.createElement('span');span.className='radio-button-color color-'+colour;span.setAttribute('aria-hidden','true');button.append(span);});
  const text=document.createElement('span');text.className='radio-button-label';text.textContent=label;button.append(text);
 });
 document.querySelectorAll('.solid-button:not(.cta-playback)').forEach(button=>{const text=button.textContent.replace(/[▶↓↑→←↗]/g,'').trim();button.classList.add('cta-playback');const label=document.createElement('span');label.className='cta-label';label.textContent=text;button.replaceChildren(label);});
 document.querySelectorAll('.featured-load-button [aria-hidden="true"]').forEach(span=>span.remove());
}
styleButtons();new MutationObserver(styleButtons).observe(document.body,{childList:true,subtree:true});
})();
