'use strict';

const { execFile } = require('node:child_process');
const { mkdir, readdir, readFile, rename, rm, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { promisify } = require('node:util');
const { parse } = require('hexo-front-matter');
const { JSDOM } = require('jsdom');

const run = promisify(execFile);
const siteRoot = resolve(__dirname, '..');

async function github(endpoint, { html = false, allowMissing = false } = {}) {
  const accept = html ? 'application/vnd.github.html+json' : 'application/vnd.github+json';
  try {
    const { stdout } = await run('gh', ['api', '--hostname', 'github.com', '-H', `Accept: ${accept}`, endpoint], {
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
      maxBuffer: 8 * 1024 * 1024,
      timeout: 25000,
      windowsHide: true
    });
    return html ? stdout : JSON.parse(stdout);
  } catch (error) {
    if (allowMissing && error.stderr?.includes('(HTTP 404)')) return null;
    throw new Error(`${endpoint}: ${error.stderr?.trim() || error.message}`);
  }
}

function resolveUrl(value, fileUrl, rootUrl) {
  if (value.startsWith('www.')) return `https://${value}`;
  if (value.startsWith('/') && !value.startsWith('//')) return new URL(value.slice(1), rootUrl).href;
  return new URL(value, fileUrl).href;
}

function prepareReadme(html, file) {
  const article = JSDOM.fragment(html).querySelector('article.markdown-body');
  if (!article) throw new Error(`GitHub did not return a README article for ${file.html_url}`);

  const document = article.ownerDocument;
  const rootPath = '../'.repeat(file.path.split('/').length - 1) || './';
  const repoRoot = new URL(rootPath, file.html_url);
  const rawRoot = new URL(rootPath, file.download_url);

  // The product page already provides an h1. Move GitHub's permalink IDs onto the headings.
  for (const heading of article.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
    const level = Math.min(Number(heading.tagName[1]) + 1, 6);
    const replacement = document.createElement(`h${level}`);
    const permalink = heading.nextElementSibling;
    if (permalink?.matches('a.anchor[id]')) {
      replacement.id = permalink.id;
      permalink.remove();
    } else if (heading.id) {
      replacement.id = heading.id;
    }
    if (heading.dir) replacement.dir = heading.dir;
    replacement.append(...heading.childNodes);
    heading.replaceWith(replacement);
  }

  const ids = new Set();
  for (const element of article.querySelectorAll('[id]')) {
    ids.add(element.id);
    ids.add(encodeURIComponent(element.id));
  }
  for (const link of article.querySelectorAll('a[href]')) {
    const href = link.getAttribute('href');
    if (href.startsWith('#')) {
      const id = href.slice(1);
      if (ids.has(id)) continue;
      if (ids.has(`user-content-${id}`)) {
        link.setAttribute('href', `#user-content-${id}`);
        continue;
      }
    }
    link.setAttribute('href', resolveUrl(href, file.html_url, repoRoot));
  }
  for (const image of article.querySelectorAll('img[src]')) {
    image.setAttribute('src', resolveUrl(image.getAttribute('src'), file.download_url, rawRoot));
    image.setAttribute('loading', 'lazy');
  }

  // GitHub supplies sanitized HTML; display that markup without passing it through Hexo's Markdown or tag renderer.
  article.className = 'product-readme';
  article.removeAttribute('itemprop');
  article.setAttribute('aria-label', '项目 README');
  const credit = document.createElement('p');
  credit.className = 'product-readme-origin';
  const original = document.createElement('a');
  original.href = file.html_url;
  original.textContent = '在 GitHub 查看 README';
  credit.append(original);
  article.prepend(credit);
  return article.outerHTML;
}

async function getReadme({ repository, readme_path: readmePath }) {
  if (!/^[a-z\d][a-z\d-]*\/[\w.-]+$/i.test(repository)) {
    throw new Error(`Invalid GitHub repository: ${repository}`);
  }
  const repoEndpoint = `repos/${repository}`;
  const repo = await github(repoEndpoint);
  if (repo.visibility !== 'public') throw new Error(`${repository} is not public`);

  const endpoint = readmePath
    ? `${repoEndpoint}/contents/${readmePath.split('/').map(encodeURIComponent).join('/')}`
    : `${repoEndpoint}/readme`;
  const file = await github(endpoint, { allowMissing: !readmePath });
  if (!file) {
    console.log(`${repository}: no README; keeping the product introduction.`);
    return [repository, null];
  }
  const html = await github(endpoint, { html: true });
  return [repository, prepareReadme(html, file)];
}

async function sync() {
  const postsDir = join(siteRoot, 'source', '_posts');
  const files = (await readdir(postsDir)).filter(file => file.endsWith('.md')).sort();
  const posts = await Promise.all(files.map(async file => parse(await readFile(join(postsDir, file), 'utf8'))));
  const entries = await Promise.all(posts.filter(post => post.repository).map(getReadme));
  const readmes = entries.filter(([, html]) => html);

  const dataDir = join(siteRoot, 'source', '_data');
  const target = join(dataDir, 'product_readmes.json');
  const temporary = join(siteRoot, `.product-readmes-${process.pid}.tmp`);
  await mkdir(dataDir, { recursive: true });
  try {
    await writeFile(temporary, JSON.stringify(Object.fromEntries(readmes), null, 2) + '\n');
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log(`Synced ${readmes.length} of ${entries.length} product READMEs.`);
}

sync().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
