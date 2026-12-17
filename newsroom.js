(() => {
  const model = window.TikpanContentModel;
  let catalogue = model.validateCatalogue(window.TIKPAN_CONTENT);
  let advertising = window.TIKPAN_ADS;
  let adsense = window.TIKPAN_ADSENSE;
  let category = 'home', shown = 7, search = '';
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const dateLabel = date => new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}).format(new Date(date));
  const label = id => catalogue.categories.find(item => item.id === id)?.label || 'Stories';
  const categoryURL = id => `index.html${id === 'home' ? '' : `?category=${encodeURIComponent(id)}`}#news`;
  const articleURL = article => article.url || `article.html?slug=${encodeURIComponent(article.slug)}`;
  const publicArticles = () => model.publishedArticles(catalogue);

  function picture(article, eager = false) {
    const src = model.safeURL(article.image?.src);
    const fallback = `<span class="story-image-fallback" aria-hidden="true"><img src="assets/optimized/tikpan-logo.webp" alt=""><span>${escape(label(article.categories[0]))}</span></span>`;
    return `<div class="story-image">${fallback}${src ? `<img class="story-photo" src="${escape(src)}" alt="${escape(article.image.alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">` : ''}</div>`;
  }
  function bindImages(root) {
    root.querySelectorAll('.story-photo').forEach(image => {
      const hide = () => { image.hidden = true; };
      image.addEventListener('error', hide, {once:true});
      if (image.complete && !image.naturalWidth) hide();
    });
  }
  function metadata(article) {
    const displayCategory = category !== 'home' && article.categories.includes(category) ? category : article.categories[0];
    return `<div class="story-meta"><span>${escape(label(displayCategory))}</span><time datetime="${escape(article.publishedAt)}">${dateLabel(article.publishedAt)}</time></div>`;
  }
  function card(article, variant = '') {
    const item = document.createElement('article');
    item.className = `story-card ${variant}`;
    item.innerHTML = `<a class="story-card-link" href="${articleURL(article)}">${picture(article, variant === 'story-card--lead')}<div class="story-card-copy">${metadata(article)}<h3>${escape(article.title)}</h3>${variant === 'story-card--compact' ? '' : `<p>${escape(article.excerpt)}</p>`}</div></a>`;
    return item;
  }
  function renderCategories() {
    const links = $('#category-links');
    if (!links) return;
    links.innerHTML = [{id:'home',label:'Top stories'}, ...catalogue.categories].map(item => `<a href="${categoryURL(item.id)}" data-news-category="${item.id}"${item.id === category ? ' aria-current="page"' : ''}>${escape(item.label)}</a>`).join('');
  }
  function readCategory() {
    const params = new URLSearchParams(location.search);
    search = (params.get('q') || '').trim().slice(0, 200);
    const requested = params.get('category') || 'home';
    category = catalogue.categories.some(item => item.id === requested) ? requested : 'home';
  }
  function renderNews() {
    const top = $('#news-top'), grid = $('#news-grid');
    if (!top || !grid) return;
    renderCategories();
    $('#news-title').textContent = search ? 'Search results' : category === 'home' ? 'Top stories' : label(category);
    if ($('#story-search')) $('#story-search').value = search;
    $('#news-description').textContent = search ? `Stories matching “${search}”` : category === 'home' ? 'A closer look at Africa. A wider view of the world.' : `The latest in ${label(category).toLowerCase()}. An African perspective.`;
    const articles = publicArticles().filter(article => (category === 'home' || article.categories.includes(category)) && (!search || `${article.title} ${article.excerpt} ${article.body.map(block => block.text || block.items?.join(' ') || '').join(' ')}`.toLocaleLowerCase().includes(search.toLocaleLowerCase())));
    if (category === 'home') articles.sort((a,b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    const visible = articles.slice(0, shown);
    top.replaceChildren(); grid.replaceChildren();
    if (visible.length) {
      top.append(card(visible[0], 'story-card--lead'));
      const stack = document.createElement('div');
      stack.className = 'news-headlines';
      visible.slice(1,4).forEach(article => stack.append(card(article, 'story-card--compact')));
      if (stack.children.length) top.append(stack);
      top.classList.toggle('news-top--single', !stack.children.length);
      visible.slice(4).forEach(article => grid.append(card(article)));
    } else {
      const empty = document.createElement('p');
      empty.className = 'news-empty';
      empty.textContent = search ? 'No stories match your search. Try a different word or browse a category.' : 'New stories are on the way. Explore another category in the meantime.';
      top.append(empty);
    }
    $('#news-load-more').hidden = shown >= articles.length;
    $('.feed-label').hidden = !grid.children.length;
    document.querySelectorAll('#continent, .topic-section').forEach(section => { section.hidden = category !== 'home' || Boolean(search); });
    bindImages($('#news'));
  }

  function renderArticle() {
    const mount = $('#article-content');
    if (!mount) return;
    if (mount.hasAttribute('data-sitehoney-rendered')) {
      // The complete canonical article is already in HTML. Enhance without replacing it.
      const article = publicArticles().find(item => articleURL(item) === location.pathname);
      $('#copy-article')?.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(location.href); $('#share-status').textContent = 'Link copied.'; }
        catch { $('#share-status').textContent = 'Copy the link from your browser’s address bar.'; }
      }, {once:true});
      const relatedGrid = $('#related-grid');
      if (article && relatedGrid) {
        relatedGrid.replaceChildren(...publicArticles().filter(item => item.id !== article.id).slice(0,3).map(item => card(item)));
        $('#related-stories').hidden = !relatedGrid.children.length;
        bindImages(relatedGrid);
      }
      bindImages(mount);
      return;
    }
    const article = publicArticles().find(item => item.slug === new URLSearchParams(location.search).get('slug'));
    if (article?.url) { location.replace(article.url); return; }
    if (!article) {
      document.title = 'Story not found — Tikpan TV';
      mount.innerHTML = '<div class="article-not-found"><h1 class="editorial-title">This story isn’t available.</h1><p>It may have moved or is yet to be published.</p><a class="solid-button" href="index.html#news">Explore the latest stories</a></div>';
      $('#related-stories').hidden = true;
      return;
    }
    document.title = `${article.title} — Tikpan TV`;
    document.querySelector('meta[name="description"]').content = article.excerpt;
    const categoryLink = $('#article-category-link');
    categoryLink.textContent = label(article.categories[0]);
    categoryLink.href = categoryURL(article.categories[0]);
    const readTime = Math.max(1, Math.ceil(article.body.map(block => block.text || block.items?.join(' ') || '').join(' ').split(/\s+/).length / 220));
    const sourceURL = model.safeURL(article.source?.url);
    mount.innerHTML = `<article><header class="article-heading"><div class="article-categories">${article.categories.map(id => `<a href="${categoryURL(id)}">${escape(label(id))}</a>`).join('')}</div><h1>${escape(article.title)}</h1><p class="article-standfirst">${escape(article.excerpt)}</p><div class="article-byline"><span>${escape(article.author)}</span><time datetime="${escape(article.publishedAt)}">${dateLabel(article.publishedAt)}</time><span>${readTime} min read</span></div></header><div class="article-layout"><div class="article-main"><figure class="article-figure">${picture(article,true)}${article.image?.credit ? `<figcaption>${escape(article.image.credit)}</figcaption>` : ''}</figure>${article.contentType === 'digest' && sourceURL ? `<div class="article-source-note">A short digest of reporting by <a href="${escape(sourceURL)}" target="_blank" rel="noopener noreferrer">${escape(article.source.name)}</a>${article.source.author ? ` · Original reporting: ${escape(article.source.author)}` : ''}.</div>` : ''}<div class="article-body" id="article-body"></div>${sourceURL ? `<div class="article-original"><p>For the complete original report</p><a class="globe-text-link" href="${escape(sourceURL)}" target="_blank" rel="noopener noreferrer">Read on ${escape(article.source.name)}</a></div>` : ''}<div class="article-share"><button class="outline-button" type="button" id="copy-article">Copy story link</button><a href="mailto:?subject=${encodeURIComponent(article.title)}&body=${encodeURIComponent(location.href)}">Share by email</a><span id="share-status" role="status"></span></div></div><aside class="article-sidebar"><div class="article-sidebar-note"><p class="news-kicker">Stories without borders</p><h2>Watch.<br>Listen.<br><em>Stay connected.</em></h2><a href="index.html#featured">Watch Tikpan TV videos</a><a href="index.html#radio">Discover Tikpan Radio</a></div></aside></div><div class="ad-slot ad-slot--wide" data-ad-slot="article-sidebar" aria-label="Advertisement"></div></article>`;
    const body = $('#article-body');
    article.body.forEach((block, index) => {
      const element = document.createElement(({paragraph:'p',heading:'h2',quote:'blockquote',list:'ul'})[block.type]);
      if (block.type === 'list') block.items.forEach(text => { const item = document.createElement('li'); item.textContent = text; element.append(item); });
      else element.textContent = block.text;
      body.append(element);
      if (index === Math.min(2, article.body.length - 1)) {
        const slot = document.createElement('aside');
        slot.className = 'ad-slot ad-slot--wide ad-slot--in-story';
        slot.dataset.adSlot = 'article-inline';
        slot.setAttribute('aria-label','Advertisement');
        mount.querySelector('.article-layout').append(slot);
      }
    });
    $('#copy-article').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.href); $('#share-status').textContent = 'Link copied.'; }
      catch { $('#share-status').textContent = 'Copy the link from your browser’s address bar.'; }
    });
    const related = publicArticles().filter(item => item.id !== article.id);
    related.sort((a,b) => Number(b.categories.some(id => article.categories.includes(id))) - Number(a.categories.some(id => article.categories.includes(id))));
    const relatedGrid = $('#related-grid');
    relatedGrid.replaceChildren(...related.slice(0,3).map(item => card(item)));
    $('#related-stories').hidden = !relatedGrid.children.length;
    bindImages(mount); bindImages(relatedGrid);
  }

  function renderAds() {
    document.querySelectorAll('[data-ad-slot]').forEach(slot => {
      const googleSlot = adsense?.placements?.[slot.dataset.adSlot];
      if (adsense?.publisherId && googleSlot) {
        slot.classList.remove('ad-slot--filled');
        slot.innerHTML = `<span class="ad-label">Advertisement</span><ins class="adsbygoogle" style="display:block" data-ad-client="${escape(adsense.publisherId)}" data-ad-slot="${escape(googleSlot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
        return;
      }
      const ad = advertising?.placements?.[slot.dataset.adSlot];
      const active = ad?.enabled && (!ad.startsAt || Date.parse(ad.startsAt) <= Date.now()) && (!ad.endsAt || Date.parse(ad.endsAt) > Date.now());
      const image = active && model.safeURL(ad.image?.src), href = active && model.safeURL(ad.href);
      slot.classList.toggle('ad-slot--filled', Boolean(image && href));
      if (image && href) {
        slot.innerHTML = `<span class="ad-label">Advertisement · ${escape(ad.sponsor)}</span><a href="${escape(href)}" target="_blank" rel="sponsored noopener noreferrer"><img src="${escape(image)}" alt="${escape(ad.image.alt)}" loading="lazy" decoding="async"></a>`;
        slot.querySelector('img').addEventListener('error', () => { slot.classList.remove('ad-slot--filled'); renderHouseAd(slot); }, {once:true});
      } else renderHouseAd(slot);
    });
    loadConfiguredAdSense();
  }
  function loadConfiguredAdSense() {
    const units = [...document.querySelectorAll('.adsbygoogle:not([data-tikpan-ad-requested])')];
    if (!adsense?.publisherId || !units.length) return;
    const script = document.querySelector('script[data-tikpan-adsense]');
    const requestUnits = () => units.forEach(unit => {
      if (unit.dataset.tikpanAdRequested) return;
      unit.dataset.tikpanAdRequested = 'true';
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
      catch (error) { console.warn('AdSense unit could not be initialized.', error); }
    });
    if (script) {
      if (script.dataset.loaded === 'true') requestUnits();
      return;
    }
    const loader = document.createElement('script');
    loader.async = true;
    loader.crossOrigin = 'anonymous';
    loader.dataset.tikpanAdsense = 'true';
    loader.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsense.publisherId)}`;
    loader.onload = () => { loader.dataset.loaded = 'true'; loadConfiguredAdSense(); };
    document.head.append(loader);
  }
  function renderHouseAd(slot) {
    slot.innerHTML = '<span class="ad-label">Advertisement</span><a class="house-ad" href="advertise.html"><span class="house-ad-copy"><strong>Your brand. A wider connection.</strong><span>Advertise with Tikpan TV</span></span><span class="house-ad-cta">Explore placements</span></a>';
  }

  function setupCampaign() {
    const form = $('#campaign-form');
    if (!form) return;
    const email = advertising?.contactEmail || 'tikpantv@gmail.com';
    const contact = $('.advertise-email');
    contact.textContent = email; contact.href = `mailto:${email}`;
    document.querySelectorAll('[data-campaign-format]').forEach(link => link.addEventListener('click', () => { $('#campaign-format').value = link.dataset.campaignFormat; }));
    const brief = () => {
      const data = new FormData(form);
      return `Tikpan TV advertising enquiry\n\nName: ${data.get('name')}\nEmail: ${data.get('email')}\nBrand: ${data.get('brand')}\nFormat: ${data.get('format')}\nPreferred start: ${data.get('startDate') || 'Flexible'}\n\nCampaign details:\n${data.get('message')}`;
    };
    form.addEventListener('submit', event => {
      event.preventDefault();
      location.href = `mailto:${email}?subject=${encodeURIComponent(`Advertising enquiry — ${new FormData(form).get('brand')}`)}&body=${encodeURIComponent(brief())}`;
      $('#campaign-status').textContent = 'Your email draft is ready to open. If your email app doesn’t open, download the brief and send it to '+email+'.';
    });
    $('#campaign-download').addEventListener('click', () => {
      if (!form.reportValidity()) return;
      const url = URL.createObjectURL(new Blob([brief()], {type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a'); link.href = url; link.download = 'tikpan-tv-campaign-brief.txt'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('#campaign-status').textContent = `Brief downloaded. Email it to ${email} when you’re ready.`;
    });
  }

  function renderDesks() {
    const articles = publicArticles();
    const latest = $('#latest-headlines');
    if (latest) {
      latest.innerHTML = articles.slice(0,4).map(article => `<a class="latest-item" href="${articleURL(article)}">${picture(article)}<div class="latest-copy"><h3>${escape(article.title)}</h3><time datetime="${escape(article.publishedAt)}">${escape(label(article.categories[0]))} · ${dateLabel(article.publishedAt)}</time></div></a>`).join('');
    }
    if (latest) bindImages(latest);
    const continent = $('#continent-grid');
    if (continent) {
      continent.replaceChildren(...articles.filter(article => article.categories.includes('africa')).slice(0,3).map(article => card(article)));
      $('#continent').hidden = !continent.children.length || category !== 'home' || Boolean(search);
      bindImages(continent);
    }
    const topics = $('#topic-grid');
    if (topics) {
      topics.replaceChildren();
      ['business','politics','sports','entertainment'].forEach(id => {
        const stories = articles.filter(article => article.categories.includes(id)).slice(0,3);
        if (!stories.length) return;
        const desk = document.createElement('section');
        desk.className = 'topic-desk';
        const heading = document.createElement('div'); heading.className = 'topic-desk-heading';
        heading.innerHTML = `<h3><a href="${categoryURL(id)}">${escape(label(id))}</a></h3>`;
        desk.append(heading, card(stories[0], 'topic-lead'));
        stories.slice(1).forEach(article => {
          const link = document.createElement('a'); link.href = articleURL(article); link.className = 'topic-text';
          link.innerHTML = `${picture(article)}<div class="topic-text-copy"><div class="story-meta"><span>${escape(label(id))}</span></div><h4>${escape(article.title)}</h4></div>`;
          desk.append(link);
        });
        topics.append(desk);
      });
      bindImages(topics);
      $('.topic-section').hidden = !topics.children.length || category !== 'home' || Boolean(search);
    }
  }
  function render() { renderNews(); renderArticle(); renderDesks(); renderAds(); }
  readCategory(); render(); setupCampaign();
  $('#category-links')?.addEventListener('click', event => {
    const link = event.target.closest('[data-news-category]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    category = link.dataset.newsCategory; search = ''; shown = 7;
    history.pushState(null,'',categoryURL(category)); renderNews();
    // Keep the selected category visible in the horizontal mobile banner.
    $('#category-links [aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    $('#news-title').tabIndex = -1;
    $('#news-title').focus({preventScroll:true});
  });
  $('#news-load-more')?.addEventListener('click', () => { shown += 6; renderNews(); });
  window.addEventListener('popstate', () => { readCategory(); shown = 7; renderNews(); });
  // HTTP previews use fresh JSON; file:// previews use the generated local bundle.
  if (/^https?:$/.test(location.protocol)) {
    Promise.allSettled([
      fetch('articles.json', {cache:'no-cache'}).then(response => { if (!response.ok) throw new Error('Articles unavailable'); return response.json(); }).then(model.validateCatalogue),
      fetch('ads.json', {cache:'no-cache'}).then(response => { if (!response.ok) throw new Error('Ads unavailable'); return response.json(); }),
      fetch('adsense.json', {cache:'no-cache'}).then(response => { if (!response.ok) throw new Error('AdSense unavailable'); return response.json(); })
    ]).then(([articles, ads, googleAds]) => {
      if (articles.status === 'fulfilled') catalogue = articles.value;
      if (ads.status === 'fulfilled' && ads.value.schemaVersion === 1) advertising = ads.value;
      if (googleAds.status === 'fulfilled' && googleAds.value.schemaVersion === 1) adsense = googleAds.value;
      readCategory(); render();
    }).catch(() => { /* Keep the bundled catalogue if a content service is unavailable. */ });
  }
})();
