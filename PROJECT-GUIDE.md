# 项目架构与增改说明

> 给下一个新 session 的秧秧：先读这份，再读 `README.md`、`docs/TECH.md`、`docs/content-fact-sheet.md`。
> 当前线上：<https://qzkasoma-luo.github.io>（英文 `/`、简体中文 `/zh/`、日文 `/ja/`、韩文 `/ko/`）。

## 0. 五分钟接手

1. 进项目：`cd ~/projects/qz-homepage`
2. 读 `README.md` 的 “Run it / Languages / Quality checks”
3. 读 `docs/content-fact-sheet.md`，确认哪些内容能写、哪些不能写
4. 改完跑：`npm run check && npm run build && npm run i18n:offline`
5. 本地预览 + QA（见第 7 节）
6. 获得哥哥本次同意后再 `git push origin main`

不要建 goal，不要自动续行；大任务拆小步，每步汇报。

## 1. 一句话架构

Astro 7 静态站 → `npm run build` 生成英文 `dist/` → `scripts/i18n-build.mjs` 用 DeepSeek 翻译并写入 `/zh/`、`/ja/`、`/ko/` 静态副本 → GitHub Actions 跑离线翻译缓存 → 上传 `dist/` 到 GitHub Pages。

```
src/content/*.md  ──┐
src/data/site.yaml ─┼─> astro build ─> dist/ (English)
src/pages/*.astro  ─┘                      │
                                           ├─> scripts/i18n-build.mjs
                                           │      ├─ DeepSeek (only missing strings)
                                           │      ├─ src/i18n/cache/{zh,ja}.json
                                           │      ├─ dist/zh/**, dist/ja/**, dist/ko/**
                                           │      ├─ localized RSS
                                           │      └─ sitemap append
                                           └─> GitHub Pages
```

## 2. 目录

```
src/
  components/        Header / Footer / Opening / LocaleScroll / LangSwitch
                     Hero（首屏）/ Sky（数字与太阳）/ Pass（工牌）/ Poster / Dial（导航转盘）/ Icon
  scene/             首屏 3D 模型：terrain + parts（建模）、shaders + renderer（WebGL2，无第三方库）、
                     stage（镜头与动画）、layout（构图）、mount（交互）、worker
  posters/           项目海报，构建时生成 SVG；没有专属海报的项目按名字自动生成
  content/
    pages/           about.md（首页 About 正文）
    projects/        cuda-knn.md, changeover-dashboard.md, rag-demo.md, iot-iout-validation.md
    research/        ieee-access-iout-ddos.md, dp-hierarchical-counts.md
    experience/      research-assistant-solids.md, teaching-assistant-seng321.md, flex.md, nicholson.md
    blog/            4 篇 2023 课程笔记
  data/site.yaml     姓名、标题、描述、tagline、focus、社交链接、简历路径
  i18n/cache/        zh.json / ja.json（已提交，CI 离线构建用）
  layouts/BaseLayout.astro
  lib/content.ts     isPublic / byOrder / BLOG_CATEGORIES
  pages/             index、projects、research、blog、feed、rss.xml、404
  styles/global.css  设计 token、导航、按钮、通用排版
scripts/
  i18n-build.mjs     构建时翻译 + 本地化路由 + RSS + sitemap
  qa-browsers.mjs    三浏览器首页截图
  three-browser-pages.mjs  三浏览器关键页检查
  test-intro.mjs     开场动画行为
  test-locale-scroll.mjs  语言切换保留位置
  test-blog.mjs      博客筛选 / 搜索
  check-links.mjs    死链
  scan-private.mjs   隐私扫描
  axe.mjs            WCAG A/AA
  record-intro.mjs   录开场视频
  render-scene.mjs   由 3D 模型导出首屏静帧和等高线图（npm run scene）
  render-og.mjs      由首页导出分享卡片 og.png（npm run og）
  subset-fonts.mjs   中日韩标题字体裁剪（npm run fonts / fonts:check）
public/
  Qingze_Luo_Resume.pdf
  avatar-pig.jpg / favicon.ico / favicon.png / apple-touch-icon.png
  fonts/             self-hosted WOFF2 + OFL.txt
  scene/             render-scene.mjs 的产物，已提交，CI 不需要浏览器
  og.png             render-og.mjs 的产物
```

旧 Hexo 站的 HTML/CSS/JS 文件（`index.html`、`style/`、`js/`、`about/`、`WkExperience/` 等）只作参考和备份，**不是新站构建输入**；旧站图片已在 2026-11-16 从当前分支删除，仍可从本地 `legacy-site-2023` tag 找回。不要混进 `src/`。

## 3. 内容模型

| Collection | 用途 | 关键字段 |
| --- | --- | --- |
| `site` | 全站元数据 | `name`, `title`, `description`, `tagline`, `focus`, `socials`, `resume` |
| `pages` | About 正文 | `title`, `description`, `draft`, `verified` |
| `projects` | 项目 | `title`, `summary`, `year`, `kind`, `status`, `tags`, `links`, `deployed`, `internal`, `featured`, `order`, `draft`, `verified` |
| `research` | 论文 | `title`, `summary`, `year`, `authors`, `venue`, `status`, `tags`, `links`, `featured`, `order` |
| `experience` | 经历 | `role`, `org`, `location`, `start`, `end`, `current`, `bullets`, `order` |
| `blog` | 文章 | `title`, `description`, `date`, `tags`, `category`, `draft` |

发布规则在 `src/lib/content.ts`：

- `draft: true` 或 `verified: false` 的条目**不会进生产构建**；
- 本地要看草稿：`INCLUDE_DRAFTS=1 npm run build`；
- 公开内容必须核对简历或哥哥的直接确认，不能编造数字/日期/作者顺序/部署状态。

blog 的 `category` 三选一：`life`（个人生活分享）、`course`（课程笔记）、`project`（项目开发心得）；博客列表按它筛选。

当前公开内容：4 段经历、IEEE Access 论文、CUDA KNN（group）、Flextronics 看板（independent / not deployed）、pigy Android（in progress）、RAG demo（in progress）、4 篇课程笔记 + 1 篇项目复盘 + 1 篇生活随笔。
仍是草稿：DP 论文、IoUT 项目（IoUT 已并入 SOLIDS Lab 经历）。

## 4. 设计系统：野外终端（2026-12）

参考 [YHMX](https://github.com/Yhmx6/YHMX) 的设计语言：纸白 / 石墨 / 信号黄、超宽黑体、等高线、网点、
测绘标记、切角按钮、白模 3D。只借语言，**画面全部重画**：YHMX 的场景图、海报、标志是 CC BY-NC 或身份标识，
不要拷进来。

- **颜色**（`src/styles/global.css` 的 `:root` 与 `html[data-theme="dark"]`）：
  纸 `#f5f5f3`、墨 `#171819`、信号黄 `#ffef00`、深色底 `#14181c`。黄色只给可点的、当前的、要注意的东西；
  黄底上的字永远用 `--on-signal`。`.night` 可以在浅色页里放一块深色区域。
- **字体**：Anybody（标题、导航、按钮，用宽度轴 100–150%）、Public Sans（正文）、Martian Mono（日期、坐标）、
  `QZ Hei SC/JP/KR`（中日韩标题，Noto Sans 裁剪到实际用字）。全部 self-hosted，许可见 `public/fonts/OFL.txt`。
- **首屏**：`Hero.astro`。先显示静帧（`public/scene/hero-*.avif`），宽屏且有显卡时再换成同一秒的实时画面，接缝看不出来。
  手机、省流量、减弱动效、没有显卡的机器保持静帧，点站点才加载 3D。海岸 + 水下传感网络对应 IEEE Access 论文和 SOLIDS Lab 的工作。
- **站点**：全景 / 岸上实验室 / 水下载具 / 传感网络。镜头在 `scene/stage.ts` 的 `STATIONS`，文案和链接在 `Hero.astro` 的 `stops`。
- **深浅两套画法**：浅色是白模，深色是夜间海图。切主题时 3D 会在同一帧里换过去。
- **导航转盘**：`Dial.astro`，只能从标题栏按钮打开；打开后 1–6 或方向键选择，Esc 关闭。
- 首页样式在 `src/pages/index.astro` 和各组件的 scoped `<style>`；通用样式在 `global.css`。
- 猪猪头像：`public/avatar-pig.jpg`；Header 和工牌（`Pass.astro`）共用；favicon 是同一张图生成的 `.ico/.png` 与 `apple-touch-icon.png`。

## 5. 开场动画 / 语言切换

### 开场动画

文件：`src/components/Opening.astro`

- 1.78 秒，QL 线稿 + 信号黄圆盘 + 刻度环 + 扫描线，结尾整张纸向右抽走。
- 首屏 3D 会等开场结束再启动，不和动画抢主线程。
- **每次刷新/直接进入会播放**；站内链接跳转不会重播（点击时写 `sessionStorage["qz-intro-skip-next"]`，目标页消费一次）。
- 点击/按键跳过；`prefers-reduced-motion` 直接跳过。
- `?intro=off` 只给 QA 截图用，正常用户不需要。
- 不要重新引入“localStorage 看过了就永远不播”，哥哥要的是刷新会播。
- 录视频：`BASE_URL=http://127.0.0.1:4322/ node scripts/record-intro.mjs`，再用 ffmpeg 转 H.264 720p；Telegram 发送上限 20MB（按要求控制在 20MB 内）。

### 语言切换

- `LangSwitch.astro` 渲染两组开关：`Header.astro` 的 `nav.lang-switch`（桌面）和移动菜单里的 `.menu-langs`（`as="div"`），链接带 `data-locale="en|zh|ja"`、`lang`、`hreflang`，`data-i18n-skip` 防止被翻译。
- 语言项显示 **English / 中文 / 日本語 / 한국어 + 矩形国旗**：文字是各语言本名，故意不做翻译（四语页面都长一样）；旗子是 `BaseLayout.astro` 里的内联 `<symbol>`（`#flag-ca` / `#flag-cn` / `#flag-jp` / `#flag-kr`），统一 3:2 小旗，不请求外部资源。改旗子只改那几个 symbol。
- 带文字后开关变宽，导航在 **≤1160px** 收进汉堡菜单（三个语言时是 1120）。别再改回 1120，否则 1121–1160px 会横向溢出。
- 1161px 以上按宽度逐级放东西：≤1290 简历只留图标，≤1350 不显示转盘按钮，≤1420 不显示副标题；≤359px 标题栏不放简历（菜单里有）。改导航文字后四种语言都要量一遍。
- 源码里的 `href` 是占位（`/`、`/zh/`、`/ja/`、`/ko/`）；**构建后的 `i18n-build.mjs` 会把它们改写成当前页面对应语言**，例如 `/projects/` → `/zh/projects/`。
- 不要手工创建 `src/pages/zh/`、`src/pages/ja/`、`src/pages/ko/`；四语页面由构建脚本生成。
- 新增一个页面时，只要它走 `BaseLayout`（Header 在），脚本会自动生成 `/zh/`、`/ja/`、`/ko/` 版本并接好切换链接。
- **切换语言会保留当前阅读位置**：四语是四份静态文档，点切换是整页导航，浏览器默认回到顶部；`components/LocaleScroll.astro`（放在 `BaseLayout` 的 `<head>`）在点击时把「视口顶部所在带 id 的元素 + 偏移」写进 `sessionStorage`，目标页在 `DOMContentLoaded` 恢复；恢复期间 `<html class="locale-restoring">` 隐藏 body，避免先闪一下顶部（规则在 `global.css`）。字体/图片加载完会在读者未滚动时再校正一次。
- 如果目标页没有对应的 id 锚点，就退回复原原始 `scrollY`。不要改成“切换语言回顶部”，也不要手工在语言链接上加 `scrollTo(0, …)`。
- **不要给 `<header>` 加 id**：它贴在视口顶部，会被当成“正在读的那一节”，切语言就跳回顶部。
- 回归测试：`BASE_URL=http://127.0.0.1:4322/ npm run test:locale`（桌面 + 移动折叠菜单，9 项）。

## 6. 四语翻译系统（重点）

### 原理

英文 HTML 是源文。`scripts/i18n-build.mjs` 在 `astro build` 之后：

1. 读取 `dist/**/*.html`（排除 `zh/`、`ja/`、`ko/`）；
2. 用 Cheerio 提取可见文本块、`alt/title/aria-label`、`<title>`、meta description / og / twitter；
3. 只把**缓存里没有的字符串**发给 DeepSeek（`deepseek-chat`），带术语表和语气要求；
4. 把译文写入 `src/i18n/cache/zh.json` / `ja.json` / `ko.json`；
5. 生成 `dist/zh/**`、`dist/ja/**`、`dist/ko/**`；
6. 改写站内链接（PDF/图片等资源不前缀），保留当前页语言切换，补 canonical / hreflang / og:locale；
7. 生成 `/zh/rss.xml`、`/ja/rss.xml`、`/ko/rss.xml`；
8. 把 zh/ja/ko URL 追加到 `dist/sitemap-0.xml`。

### 常用命令

```bash
# 本地：翻译新增/改动内容（需要 DeepSeek key）
npm run i18n

# CI / 离线：只读缓存重建四语页面（不需要 key）
npm run i18n:offline

# 只试一个语言/一个页面（调试）
node scripts/i18n-build.mjs --locale=zh --limit=3
```

本地 key 来源：`DEEPSEEK_API_KEY` 环境变量，或 `~/.dsh/.credentials.yaml` 里的 `refs.DEEPSEEK_API_KEY`。**不要把 key 写进仓库或页面。**

### 缓存与成本

- 缓存是 `src/i18n/cache/zh.json` + `ja.json` + `ko.json`，每份约 385 条；
- 缓存 key 是英文 HTML 字符串（含 Astro scoped 属性）。如果大改 CSS 导致 `data-astro-cid-*` 变化，可能触发一批重译；跑 `npm run i18n` 即可，成本很小；
- 不要为了省缓存去提交四份翻译 Markdown；现在这套只多三个 JSON，仓库 pack 仍约 24.5MB。

### 术语

`scripts/i18n-build.mjs` 顶部有：

- `GLOSSARY`：保留英文的专有名词（University of Victoria、IEEE Access、CUDA、co-op 等）；
- `SYSTEM_PROMPTS`：中文/日文/韩文语气；
- `TERM_OVERRIDES`：输出后统一替换（例如 `IT audit` → `IT 审计` / `IT 監査` / `IT 감사`、`Independent` → `独立项目`）。

发现固定译法不对：改 `TERM_OVERRIDES`，跑 `npm run i18n:offline` 重新生成，不用重翻全站。

### CI

`.github/workflows/deploy.yml`：

```
npm ci → npm run check → npm run build → npm run i18n:offline → upload dist → deploy
```

CI 不传 `DEEPSEEK_API_KEY`。如果新增英文内容没跑过本地 `npm run i18n`，`i18n:offline` 会失败并告诉缺哪些字符串；本地补翻、提交 cache 即可。

## 7. 常见增改 recipe

### 改个人信息 / 首页文案

1. 改 `src/data/site.yaml`（title/description/tagline/focus/resume/socials）；
2. 改 `src/content/pages/about.md`（首页 About 正文）；
3. `npm run build && npm run i18n`；
4. 看 `/zh/`、`/ja/`、`/ko/` 首页，提交 cache。

### 加一个项目

1. 在 `src/content/projects/` 新建 `<slug>.md`；
2. 字段按 `src/content.config.ts`；`kind` 用 `group` / `independent` / `research` / `coursework` / `project`；只有内部工具才写 `internal: true`，详情页会显示 Internal prototype 提示；
3. 真实才写 `verified: true`、`draft: false`；不确定就留草稿；
4. `order` 控制顺序；首页会显示所有公开项目，`featured` 目前只是保留字段；
5. `npm run build && npm run i18n`，检查英文/中文/日文/韩文项目页和首页卡片；
6. 海报会按项目名自动生成。想要专属海报：在 `src/posters/` 写一个函数，登记到 `posters/index.ts` 的 `own`。海报上的数字只能用项目正文里有的。

### 加一篇论文

1. `src/content/research/<slug>.md`；
2. `authors` 按简历顺序；`venue`、`year`、`status`、`links.doi` 必须真实；
3. `npm run build && npm run i18n`。

### 加一段经历

1. `src/content/experience/<slug>.md`；
2. `start` / `end` / `current` 要和简历一致；`order` 倒序；
3. 跑 build + i18n。

### 加一篇 blog

1. `src/content/blog/<slug>.md`；
2. `date`、`description`、`tags`，并设 `category`：`life`（个人生活分享）/ `course`（课程笔记）/ `project`（项目开发心得）；
3. 发布设 `draft: false`；
4. build + i18n；RSS 会自动包含；
5. `npm run fonts:check`：中日韩标题有新字时会列出来，跑 `npm run fonts` 补进字体并提交。忘了跑也只是那个字换成系统字体。

### 给 blog 加图片

1. 图片放 `public/images/blog/<slug>/`，文件名用英文小写、不要空格；
2. Markdown 里用（需要图注时包一层 figure）：
   ```html
   <figure class="post-figure">
     <img src="/images/blog/<slug>/yangyang.jpg" alt="秧秧" loading="lazy" />
     <figcaption>秧秧 · 4.0 前</figcaption>
   </figure>
   ```
3. 图片路径不做语言前缀（`localizePageLinks` 只改 `a[href]`，不改 `img[src]`）；`alt` 和 `figcaption` 会被翻译；
4. `npm run check:links` 会顺带检查 `img[src]` 是否存在。

### 博客筛选 / 搜索

- `/blog/` 顶部有分类筛选（All / Life / Course notes / Project notes）和搜索框，纯客户端脚本，没引入前端框架。
- 卡片带 `data-category`，按钮带 `data-blog-filter`；脚本按渲染后的 `textContent` 匹配，所以中文页搜中文、日文页搜日文（翻译后的标题/摘要/标签都能搜到）。
- 新增/修改分类：改 `src/lib/content.ts` 的 `BLOG_CATEGORIES` 和 `content.config.ts` 的 enum，再往 `src/i18n/cache/{zh,ja,ko}.json` 补新 label 的翻译（`npm run i18n:offline` 会报缺）。
- 回归测试：`BASE_URL=http://127.0.0.1:4322/ npm run test:blog`（24 项）。

### 换头像 / favicon

1. 原图放 `public/avatar-pig.jpg`；
2. 生成 `public/favicon.png`（192）、`public/favicon.ico`（64）、`public/apple-touch-icon.png`（180）；
3. `BaseLayout.astro` 的 icon link 已指向这些文件；
4. Header 和 About Profile 都引用 `/avatar-pig.jpg`，不需要改四语文案。

### 改样式

- 全站 token / 导航 / 按钮：`src/styles/global.css`
- 首页专属：`src/pages/index.astro` 的 scoped `<style>`
- 内页：对应 page 的 scoped `<style>`
- 改完 `npm run build && npm run i18n:offline`。scoped hash 跟文件路径走，只改 CSS 不会 cache miss；改标记结构、挪组件文件才会，届时跑 `npm run i18n`。

### 改首屏 3D

1. 建模在 `src/scene/parts/`，地形在 `terrain.ts`，镜头在 `stage.ts`，画法在 `shaders.ts`；
2. `npm run scene` 重新导出静帧（静帧和实时画面必须是同一个模型，否则切换时会跳）；
3. `npm run build && npm run i18n:offline`，起本地服务后 `npm run og` 更新分享卡片；
4. 着色器里的贴图采样要保持 `precision highp sampler2D`：手机默认低精度，深度图会在平面上画出假线；
5. 最后一步输出是预乘透明度的颜色，`rgb` 不能大于 `alpha`，否则 Safari 会把光束画成蓝块。改完用 WebKit 看一眼“传感网络”站点和深色首屏。

### 加新页面

1. 在 `src/pages/` 建 `.astro`，用 `BaseLayout`；
2. 在 `Header.astro` / `Footer.astro` 或页面里加链接；
3. `npm run build` → 脚本会自动生成 `/zh/`、`/ja/`、`/ko/` 版本、hreflang 和 sitemap；
4. `npm run i18n` 补新文案。

### 改 RSS / Feed 页

- RSS 源：`src/pages/rss.xml.ts`（Astro 生成英文）；
- 本地化 RSS 由 `i18n-build.mjs` 的 `translateRss()` 生成；
- Feed 说明页：`src/pages/feed.astro`；改完 build + i18n。

## 8. QA（发布前必跑）

```bash
cd ~/projects/qz-homepage
npm run check
npm run build
npm run i18n:offline
npm run fonts:check
python3 -m http.server 4322 -d dist   # 另一个终端
BASE_URL=http://127.0.0.1:4322/ npm run test:intro
BASE_URL=http://127.0.0.1:4322/ npm run test:locale
BASE_URL=http://127.0.0.1:4322/ npm run test:blog
BASE_URL=http://127.0.0.1:4322/ npm run qa:browsers
npm run qa:pages
BASE_URL=http://127.0.0.1:4322/ npm run check:links
npm run check:private
BASE_URL=http://127.0.0.1:4322/ node scripts/axe.mjs
```

当前基线（2026-12-19，换新风格后）：

- `npm run check`：0 errors / 0 warnings / 0 hints
- 溢出：12 个页面 × 4 语言 × 6 种宽度（320–1440px），0 处；三浏览器另查 5 个页面 × 4 语言 × 13 种宽度（320–1920px），连同标题栏重叠共 780 项，0 处
- `qa:pages`：28 个页面 × 2 视口 × 3 浏览器，全过
- axe：58 个页面/主题组合 clean
- private：0 处；fonts:check：缺 0 字
- intro：8/8；locale scroll：9/9；blog filter/search：24/24
- links：169 条，0 失败（LinkedIn 999 是反爬）
- Chromium / Firefox / WebKit（本机，有显卡）：3D、主题、转盘、手机点站点都正常
- Lighthouse（服务器开 gzip，同 GitHub Pages）：四语首页手机 96–98/100/100/100（机器忙时会偶尔掉到 89，多测几次），桌面 100/100/100/100；不开压缩手机 93。桌面在有显卡、会加载实时 3D 的 Mac 上测得
- 结果文件：`docs/media/qa/lighthouse.json`、`docs/media/qa/three-browser-pages.json`、`docs/media/qa/report.json`

Lighthouse 需要单独跑，命令示例：

```bash
CHROME_PATH="$(node -e "console.log(require('playwright').chromium.executablePath())")" \
./node_modules/.bin/lighthouse http://127.0.0.1:4322/zh/ \
  --output=json --output-path=/tmp/lh-zh.json \
  --only-categories=performance,accessibility,best-practices,seo \
  --form-factor=mobile --screenEmulation.mobile \
  --chrome-flags="--headless=new --no-sandbox" --quiet
```

## 9. 部署 / push

- 分支：`main` 就是线上；`rebuild-2026` 是历史重建分支。
- remote：`git@github-qz-homepage:QZKasoma-Luo/QZKasoma-Luo.github.io.git`（deploy key）。
- Pages Source：**GitHub Actions**（2026-11-15 已切）；旧的 `pages build and deployment` 不应再触发。若又出现 Jekyll 红叉，先检查 Pages Source，**不要加 `.nojekyll`**（会发布 repo 根目录旧站，覆盖新站）。
- `dist/` 在 `.gitignore`；不要提交。
- push 前必须获得哥哥本次同意；不要 `git push --force`。
- 部署后验证：`/`、`/zh/`、`/ja/`、`/ko/`、`/zh/rss.xml`、`/ja/rss.xml`、`/ko/rss.xml`、语言切换是否保留当前页。

## 10. 坑 / 不要做

- ❌ 不要手工创建 `src/pages/zh/`、`src/pages/ja/`、`src/pages/ko/`；那是脚本生成的。
- ❌ 不要手改 `dist/`；每次 build 会覆盖。
- ❌ 不要把 `DEEPSEEK_API_KEY` 写进代码、commit、客户端。
- ❌ 不要接入 Google Translate / Google Analytics / 第三方追踪。
- ❌ 不要为了翻译再复制三份 Markdown；缓存已经解决。
- ❌ 不要在未核对简历/哥哥确认时把 `verified` 改成 `true`。
- ❌ 不要删旧站文件/大图；先问哥哥。
- ❌ 不要把 `?intro=off` 当成正常入口；它只给 QA。
- ❌ 不要拷 YHMX 的图、海报、标志；风格可以参考，画面自己画。
- ❌ 不要加会让 repo 变大的原始大图/视频；先压缩（图片 WebP/JPEG，视频 H.264 720p/20MB 内）。

## 11. 仍待确认

- CUDA 小组人数、哥哥的个人分工；
- DP 论文作者顺序、venue、状态；
- RAG demo 的检索内容、技术栈、是否有公开 repo/eval；
- 旧站大图是否清理（需哥哥同意）。

其余（设计 A、简历、LinkedIn、动画参考、blog 迁移、Pages、四语）都已定。
