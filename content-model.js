/* Shared by the browser, build and future JSON publishing tools. No HTML is accepted. */
(() => {
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  function safeURL(value) {
    if (!isText(value) || /[\\\u0000-\u0020]/.test(value) || value.startsWith('//')) return '';
    if (/^https:\/\//i.test(value)) {
      try { const url = new URL(value); return url.username || url.password ? '' : url.href; } catch { return ''; }
    }
    return /^(?:\.?\.?\/)?[a-z0-9][a-z0-9_./%?=&#-]*$/i.test(value) && !value.includes(':') ? value : '';
  }
  function validateCatalogue(data) {
    if (data?.schemaVersion !== 1 || !Array.isArray(data.categories) || !Array.isArray(data.articles)) throw new Error('Expected a version 1 article catalogue');
    const categories = new Set();
    for (const category of data.categories) {
      if (!slugPattern.test(category.id) || !isText(category.label) || categories.has(category.id)) throw new Error('Invalid or duplicate category');
      categories.add(category.id);
    }
    const ids = new Set(), slugs = new Set();
    for (const article of data.articles) {
      if (!isText(article.id) || ids.has(article.id) || !slugPattern.test(article.slug) || slugs.has(article.slug)) throw new Error('Invalid or duplicate article ID/slug');
      ids.add(article.id); slugs.add(article.slug);
      if (!isText(article.title) || !isText(article.excerpt) || !isText(article.author)) throw new Error(`Missing article text: ${article.slug}`);
      if (!['draft', 'published'].includes(article.status) || !Number.isFinite(Date.parse(article.publishedAt))) throw new Error(`Invalid publishing state: ${article.slug}`);
      if (!Array.isArray(article.categories) || !article.categories.length || article.categories.some(id => !categories.has(id))) throw new Error(`Invalid categories: ${article.slug}`);
      if (article.image?.src && (!safeURL(article.image.src) || !isText(article.image.alt))) throw new Error(`Invalid image: ${article.slug}`);
      if (article.source && (!isText(article.source.name) || !/^https:\/\//i.test(article.source.url) || !safeURL(article.source.url))) throw new Error(`Invalid source: ${article.slug}`);
      if (article.url && article.url !== `/stories/${article.slug}/` && article.url !== `/blog/${article.slug}/`) throw new Error(`Invalid canonical article URL: ${article.slug}`);
      if (!Array.isArray(article.body) || !article.body.length) throw new Error(`Missing article body: ${article.slug}`);
      for (const block of article.body) {
        if (['paragraph', 'heading', 'quote'].includes(block.type) && isText(block.text)) continue;
        if (block.type === 'list' && Array.isArray(block.items) && block.items.length && block.items.every(isText)) continue;
        throw new Error(`Invalid body block: ${article.slug}`);
      }
    }
    return data;
  }
  function publishedArticles(data, now = Date.now()) {
    return data.articles.filter(article => article.status === 'published' && Date.parse(article.publishedAt) <= now)
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || a.slug.localeCompare(b.slug));
  }
  globalThis.TikpanContentModel = { safeURL, validateCatalogue, publishedArticles };
})();
