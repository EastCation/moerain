# 萌雨社产品目录

[main.moerain.cn](https://main.moerain.cn/) 的 Hexo 源码，使用 [Quadimension](https://github.com/EastCation/Hexo-Quadimension) 主题。产品信息整理自 [EastCation 的公开 GitHub 项目](https://github.com/EastCation?tab=repositories)，站点构建时不调用 GitHub API。

## 运行与维护

```sh
git clone --branch main --recurse-submodules https://github.com/EastCation/moerain.git
cd moerain
npm ci
npm run dev
```

使用 Node.js 20.19+。产品介绍位于 `source/_posts/`：在文章头部设置 `title`、`description`、`date` 和 `categories`，在正文放入公开的仓库、下载或文档链接。`featured: true` 标记首页精选，`cover` 可设置封面。每个 Markdown 文件的文件名用于生成产品详情链接。

`npm run build` 生成 `public/`。发布时将 `public/` 的生成结果（含 `.nojekyll`）更新到 `gh-pages` 分支根目录。
