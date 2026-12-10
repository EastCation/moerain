'use strict';

hexo.extend.filter.register('template_locals', locals => {
  const { page, site } = locals;
  if (!page.repository) return locals;

  const readme = site.data.product_readmes?.[page.repository];
  if (readme) {
    locals.page = { ...page, content: `${page.content}\n${readme}` };
  }
  return locals;
});

hexo.extend.injector.register('head_end', `<link rel="stylesheet" href="${hexo.config.root}product-readmes.css">`, 'post');
