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
                     Explore（首页的“探索”版块）
  opening/pacific.ts 开场的太平洋点阵地图和航线，构建时由地球的陆地点算出
  scene/             首屏 3D 模型：terrain + parts（建模）、shaders + renderer（WebGL2，无第三方库）、
                     stage（镜头与动画）、layout（构图）、mount（交互）、worker
  explore/           十一个动态页面：pages.ts（清单）、kit/（共用画笔、渲染器、播放器）、每页一个文件夹、
                     Stage.astro / Rail.astro（舞台和缩略图栏）、explore.css / view.css、
                     record.ts / Entry.astro / Record.astro（简历六条，机库和其他各页共用）、
                     hei.css（npm run fonts 生成的，别手改）
  posters/           项目海报，构建时生成 SVG；没有专属海报的项目按名字自动生成
  music/player.ts    倒计时音乐的播放（按键在 Header.astro）
  content/
    pages/           about.md（首页 About 正文）
    projects/        cuda-knn.md, changeover-dashboard.md, rag-demo.md, iot-iout-validation.md
    research/        ieee-access-iout-ddos.md, dp-hierarchical-counts.md
    experience/      research-assistant-solids.md, teaching-assistant-seng321.md, flex.md, nicholson.md
    blog/            4 篇 2023 课程笔记
  data/site.yaml     姓名、标题、描述、tagline、focus、社交链接、简历路径
  data/resume.yaml   简历里的学位、技能、证书（经历、项目、论文在 content/）
  i18n/cache/        zh.json / ja.json（已提交，CI 离线构建用）
  layouts/BaseLayout.astro
  lib/content.ts     isPublic / byOrder / BLOG_CATEGORIES
  pages/             index、explore、projects、research、blog、feed、rss.xml、404
  styles/global.css  设计 token、导航、按钮、通用排版
scripts/
  i18n-build.mjs     构建时翻译 + 本地化路由 + RSS + sitemap
  qa-browsers.mjs    三浏览器首页截图
  three-browser-pages.mjs  三浏览器关键页检查
  test-intro.mjs     开场动画：时长、跳过、不误点、刷新重播（npm run test:intro，三个浏览器）
  test-locale-scroll.mjs  语言切换保留位置
  test-blog.mjs      博客筛选 / 搜索
  test-explore.mjs   十一个探索页面：动起来、手机、减弱动效、关掉脚本、主要操作（npm run test:explore）
  test-music.mjs     倒计时音乐：对准时钟、接缝、记住选择、后台安静（npm run test:music，测试时不出声）
  check-links.mjs    死链
  scan-private.mjs   隐私扫描
  axe.mjs            WCAG A/AA
  record-intro.mjs   录开场视频
  render-scene.mjs   由 3D 模型导出首屏静帧、珠海配图和等高线图（npm run scene）
  render-explore.mjs 由探索页面的模型导出静帧和缩略图（npm run explore [-- 页面]）
  explore-dots.mjs   把每页的模型变成 /explore/ 上的点（npm run explore:dots [-- 页面]）
  explore-data.mjs   把公开地图数据裁成小文件（npm run explore:data）
  render-og.mjs      由首页导出分享卡片 og.png（npm run og）
  subset-fonts.mjs   中日韩标题字体裁剪（npm run fonts / fonts:check）
  render-music.mjs   由 scripts/music/ 的乐谱合成倒计时音乐（npm run music，要 ffmpeg）
  music/             乐谱 score.mjs、音色 voices.mjs、混音 desk.mjs、合成器 dsp.mjs
public/
  Qingze_Luo_Resume.pdf
  avatar-pig.jpg / favicon.ico / favicon.png / apple-touch-icon.png
  fonts/             self-hosted WOFF2 + OFL.txt
  scene/             render-scene.mjs 的产物，已提交，CI 不需要浏览器
  explore/           render-explore.mjs、explore-dots.mjs、explore-data.mjs 的产物，同样已提交
  music/             render-music.mjs 的产物 countdown.mp3，已提交
  og.png             render-og.mjs 的产物
```

旧 Hexo 站的 HTML/CSS/JS 文件（`index.html`、`style/`、`js/`、`about/`、`WkExperience/` 等）只作参考和备份，**不是新站构建输入**；旧站图片已在 2026-11-16 从当前分支删除，仍可从本地 `legacy-site-2023` tag 找回。不要混进 `src/`。

## 3. 内容模型

| Collection | 用途 | 关键字段 |
| --- | --- | --- |
| `site` | 全站元数据 | `name`, `title`, `description`, `tagline`, `focus`, `socials`, `resume` |
| `resume` | 简历里的学位、技能、证书 | `education`, `skills`, `certificates` |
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
  只有探索页面用到的字另放在 `hei-*-explore.woff2`，由 `src/explore/hei.css` 在那几页加载，首页不用跟着下载。
- **首屏**：`Hero.astro`。先显示静帧（`public/scene/hero-*.avif`），宽屏且有显卡时再换成同一秒的实时画面，接缝看不出来。
  手机、省流量、减弱动效、没有显卡的机器保持静帧，点站点才加载 3D。海岸 + 水下传感网络对应 IEEE Access 论文和 SOLIDS Lab 的工作。
- **对岸是珠海**（`scene/parts/zhuhai.ts`），对应 2023 年在 Flextronics 的工作：大桥的风帆塔、日月贝（大剧院）、渔女、情侣路。
  全部自己建模，仓库里没有照片或别人的模型；大小按好看摆，不是真实比例。
- **站点**：全景 / 岸上实验室 / 水下载具 / 传感网络 / 珠海。镜头在 `scene/stage.ts` 的 `STATIONS`，文案和链接在 `Hero.astro` 的 `stops`。
  到珠海时，背景大数字从 48 翻成 22，名字下面的地点换成 `ZHUHAI, CHINA · 22.3°N`，太阳升到大贝壳后面。
- **经历配图**：`src/pages/index.astro` 的 `places` 把图和经历条目对上，现在只有 Flextronics 有；点图会回到首屏并飞到珠海。
- **深浅两套画法**：浅色是白模，深色是夜间海图。切主题时 3D 会在同一帧里换过去。
- **导航转盘**：`Dial.astro`，只能从标题栏按钮打开；打开后 1–7 或方向键选择，Esc 关闭。
- **探索页面**：见 4.1。
- 首页样式在 `src/pages/index.astro` 和各组件的 scoped `<style>`；通用样式在 `global.css`。
- 猪猪头像：`public/avatar-pig.jpg`；Header 和工牌（`Pass.astro`）共用；favicon 是同一张图生成的 `.ico/.png` 与 `apple-touch-icon.png`。

### 4.1 探索页面（`/explore/` 和下面十一页）

| 地址 | 内容 | 对应哥哥的什么 |
| --- | --- | --- |
| `/explore/` | 9,000 个点拼成地球，指到哪一页就变成哪一页的模型 | 入口 |
| `hangar` 轨道机库 | 飞船大厅的转台上停着 2024 款 Mazda3 GT 三厢；四周六间舱室，选一间车就开过去 | 车，和整份简历 |
| `campus` 环形路 | UVic 校园放在转盘上，一圈等于七年 | 本科、硕士、两份工作的时间线 |
| `coasts` 两处海岸 | 珠江口和维多利亚的海，同一比例，推龙门架切换 | 两地都工作过 |
| `bridge` 大桥 | 港珠澳大桥：三座桥、两座岛、一条隧道，可以坐大巴走一遍 | 2023 年在珠海 |
| `machines` 六台机器 | 水下载具、环形剥皮机、显卡、手机、传感器、卡片柜，都能拆开 | 六段工作和项目各一台 |
| `network` 海底网络 | 16 个传感器靠声音传数据，可以发起洪泛、打开防护 | IEEE Access 论文 |
| `line` 生产线 | 一条虚构的贴片线，给它换线，再把停线时间缩短 | Flextronics 的换线看板 |
| `digits` 近邻数字 | 写一个数字，显卡把 4,096 个例子排序再投票 | CUDA k-NN 小组项目 |
| `posters` 海报 | 八张双色海报挂在绳子上，每张有一处能动，可存 PNG | 各个项目和地方 |
| `scenes` 取景器 | 一台相机看遍前面所有模型：镜头、光圈、对焦、快门、时刻、胶片 | 把模型汇到一处 |
| `teleprinter` 电传机 | 打什么它就印什么，纸带上同步打孔；汉字先发四位电码，再把字印在码下面；三篇最新文章和一份简历可以点“打印” | 博客、简历 |

- **内容规矩**：每页舞台下面都写明哪些是真的、哪些是简化或虚构、事实的出处。海底网络的数字只属于那个玩具，
  生产线是虚构的，不代表 Flextronics 的产线；CUDA 是小组项目；数字笔画是程序写的；电传机不是仿制某个真实型号。
  改文案时别越过这条线。
- **轨道机库**：尺寸和五种车漆来自马自达加拿大的 2024 款规格表，网址写在页面上；车身是自己建的模，车牌和车标是虚构的。
  氛围参考《明日方舟：终末地》的帝江号，但没有用游戏的图、标志或字体，别拷进来。哥哥的车是珍珠白（2026-12-20 说的），所以 `scene.ts` 的 `PAINTS` 把它排第一：
  页面默认、静帧和点阵都用第一种漆，改了顺序要重新导出。动力和驱动形式没确认过，所以页面上不写。`/explore/hangar/#line` 这样的地址直接进那间舱。
- **简历内容**：`record.ts` 把 `data/resume.yaml`、经历、项目、论文拼成六条，机库的舱室、其他十页下面的“来自我的简历”
  （`Record.astro`）和电传机打印的简历都从这里来；首页黄色简历条读同一个 `resume.yaml`。改简历只改数据文件，不要在页面里写第二份。
  哪页配哪几条，写在各页的 `<Record show={[…]} />`。舱室只有六间，再加经历要先改 `record.ts`；
  门牌上的名字和年份在 `hangar/hall/boards.ts`，它们是画进模型里的，改了要重新导出静帧。
- **电传机**：最新三篇文章和简历构建时自动带上，不用手改。日文、韩文标题会打成英文，因为电码里没有假名和谚文。
  输入框里的内容只在读者自己的浏览器里，不发出去。声音默认关，点“声音”才响。
- **静帧就是尺子**：`looks.ts` 写静帧怎么取景，页面 CSS 用 `--u`（一个单位多少像素）、`--cx`、`--cy` 摆它，
  实时镜头从这个框里读比例和中心。所以要挪构图就改这三个变量，不要在脚本里改。
- **按键的黄色**：整块黄表示开着或选中，鼠标指着只加一条细黄线，这样开关关掉了马上看得出来。某一页的按键要换底色就设 `--key`。
- **加载顺序**和首屏一样：先静帧，空闲后换成实时画面。减弱动效、省流量时等读者按“启动”；没有显卡或关掉脚本时，
  静帧和文字都在，没用的按钮会藏起来（`needs-script`）。
- **标题栏在深色舞台上**：页面给 `BaseLayout` 传 `darkHead`。
- 技术细节在 `docs/TECH.md` 第 5 节；地图和高程数据的署名在 `THIRD_PARTY_NOTICES.md`，不能删。

## 5. 开场动画 / 语言切换

### 开场动画

哥哥 2026-12-20 要的：“开屏动画也重做，终末地风格”；看过后又说“就别用名字了啊，要不然元素重复”。

文件：`src/components/Opening.astro`（画面、动画、跳过），`src/opening/pacific.ts`（点阵地图和航线，构建时算）

- 2 秒，三拍：黄线沿大圆航线从珠海到维多利亚，读数是已经走过的公里数（0 → 10,350）→ 快到时大字从 ZHUHAI 换成 VICTORIA，到港 → 舱门沿中缝上下打开，露出页面。
- **开场里不放名字，也不放 48°**：紧接着的首页就有这两样大字，放了就重复。
- 只学终末地的气质：炭黑、信号黄、警示条、特大的字。**没有用游戏里的任何东西，也不要加。**
- 首屏 3D 和探索页面会等舱门全开再启动，不和动画抢主线程。
- `<Opening />` 必须放在 `<body>` 最前面：放后面的话，网慢时会先闪一下浅色页面，再被深色开场盖住。
- 手机上“点一下跳过”的那一下点击会被吃掉，不然会误点到后面的链接。
- 改节奏：CSS 里的 `--go`、`--run`、`--swap`、`--lock` 和脚本里的 `1380`、`620`（毫秒）要一起改，总长别超过 2 秒。
- 两个地名和读数的字形（`src/opening/zhuhai.woff2`、`victoria.woff2`，`npm run fonts` 生成）写在样式表里，网再慢第一帧也是对的字。VICTORIA 用窄一点的字宽，两个词才一样长。
- 换城市：改 `pacific.ts` 的坐标和距离（`KILOMETRES`）、`Opening.astro` 里的地名和经度、`scripts/subset-fonts.mjs` 的 `OPENING`（字母和字宽），再 `npm run fonts`；航线、读数、指针会重新算。
- **每次刷新/直接进入会播放**；站内链接跳转不会重播（点击时写 `sessionStorage["qz-intro-skip-next"]`，目标页消费一次）。
- 点击/按键跳过；`prefers-reduced-motion` 直接跳过。
- `?intro=off` 只给 QA 截图用，正常用户不需要。
- 不要重新引入“localStorage 看过了就永远不播”，哥哥要的是刷新会播。
- 录视频：`BASE_URL=http://127.0.0.1:4322/ node scripts/record-intro.mjs`，再用 ffmpeg 转 H.264 720p；Telegram 发送上限 20MB（按要求控制在 20MB 内）。

### 倒计时音乐

哥哥 2026-12-20 要的：“网站自带动感的 bbc 倒计时 bgm”。

- 标题栏的音符键：按一下开始，再按一下停。选择会记住，关掉也会记住。
- 一分钟一圈，放到第几秒由时钟决定：整分钟正好是重音，最后十秒在按键上倒数。所以换页、换电脑都对得上，不用记播放位置。
- 曲子是自己写的（C 小调，每分钟 120 拍），全部由代码合成，没有采样。只学新闻倒计时的样子，**没有用 BBC 的原曲，也不要换成原曲**：
  那是 David Lowe 的作品，有版权。
- 什么时候响由 `src/data/site.yaml` 的 `music` 决定：`key` 是按了键才响（现在是这个），`click` 是第一次点页面任何地方就响。
  浏览器不许网页在点击之前出声，所以做不到一打开就响。
- 没人按之前不下载音频（1.2 MB）。页面切到后台就安静，回来从当前的秒数接着放。
- 换页后有的浏览器要再点一下页面才继续，这时按键底下有一条黄边。iPhone 开着静音时不响。
- 技术细节在 `docs/TECH.md` 第 5 节的 Music。

### 语言切换

- `LangSwitch.astro` 渲染两组开关：`Header.astro` 的 `nav.lang-switch`（桌面）和移动菜单里的 `.menu-langs`（`as="div"`），链接带 `data-locale="en|zh|ja"`、`lang`、`hreflang`，`data-i18n-skip` 防止被翻译。
- 语言项显示 **English / 中文 / 日本語 / 한국어 + 矩形国旗**：文字是各语言本名，故意不做翻译（四语页面都长一样）；旗子是 `BaseLayout.astro` 里的内联 `<symbol>`（`#flag-ca` / `#flag-cn` / `#flag-jp` / `#flag-kr`），统一 3:2 小旗，不请求外部资源。改旗子只改那几个 symbol。
- 带文字后开关变宽，加上“探索”共七个链接和音乐键，导航在 **≤1279px** 收进汉堡菜单。别改小：英文最宽，再窄就放不下。
- 1280px 以上按宽度逐级放东西：≤1335 链接再挤紧一点，≤1399 不显示转盘按钮，≤1503 简历只留图标，≤1575 不显示副标题。
- 手机上四个按键：≤429px 名字排成两行，≤359px 标题栏不放简历（菜单里有）。改导航文字后四种语言都要量一遍。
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

- 缓存是 `src/i18n/cache/zh.json` + `ja.json` + `ko.json`，每份一千条左右；探索页面的译文是手写的；
- 缓存 key 是英文 HTML 字符串（含 Astro scoped 属性）。如果大改 CSS 导致 `data-astro-cid-*` 变化，可能触发一批重译；跑 `npm run i18n` 即可，成本很小；
- 不要为了省缓存去提交四份翻译 Markdown；现在这套只多三个 JSON，仓库 pack 仍约 24.5MB。

### 写标记时的三条规矩

1. 一句英文在全站只有一种译法。同一个词有两个意思，就得在英文里换个说法：取景器的旋钮写 “Focus at”，因为 “Focus” 已经是“关注方向”。
2. 标签里混着图标、数字或会变的值时，给外层加 `data-i18n-parts`，里面每个带字的元素各算一句；不加就会整段当一句。
3. `<svg>` 里的字和它的 `aria-label` 不翻译，说明文字要放在外面的元素上；`data-i18n-skip` 的元素原样保留。

脚本要显示的句子也都先写在 HTML 里（`hidden`），脚本只负责切换；数字用 `Intl` 按页面语言格式化。数字和单位之间的空格会自动换成不断行的空格，英文源文里自己写 `&nbsp;`。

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
3. 机库要不要给它一间舱，看 4.1 的“简历内容”；
4. 跑 build + i18n。

### 改简历

1. 换掉 `public/Qingze_Luo_Resume.pdf`；
2. 同时改 `src/data/resume.yaml`（学位、技能、证书）和 `src/content/experience/`，两边必须一致；
3. 跑 build + i18n，再看一眼首页简历条、机库和电传机的简历。

### 加一篇 blog

1. `src/content/blog/<slug>.md`；
2. `date`、`description`、`tags`，并设 `category`：`life`（个人生活分享）/ `course`（课程笔记）/ `project`（项目开发心得）；
3. 发布设 `draft: false`；
4. build + i18n；RSS 会自动包含；
5. `npm run fonts:check`：中日韩标题有新字时会列出来，跑 `npm run fonts` 补进字体，再 build 一次，
   连同 `src/explore/hei.css` 一起提交。忘了跑也只是那个字换成系统字体。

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

1. 建模在 `src/scene/parts/`（`shore.ts` 近岸、`sea.ts` 水里、`zhuhai.ts` 对岸），地形在 `terrain.ts`，镜头在 `stage.ts`，画法在 `shaders.ts`；
2. `npm run scene` 重新导出静帧（静帧和实时画面必须是同一个模型，否则切换时会跳）；
3. `npm run build && npm run i18n:offline`，起本地服务后 `npm run og` 更新分享卡片；
4. 着色器里的贴图采样要保持 `precision highp sampler2D`：手机默认低精度，深度图会在平面上画出假线；
5. 最后一步输出是预乘透明度的颜色，`rgb` 不能大于 `alpha`，否则 Safari 会把光束画成蓝块。改完用 WebKit 看一眼“传感网络”站点和深色首屏。
6. 对岸是单独的网格 `far`：镜头过了海就不再画近岸，阴影也只算镜头所在的那一岸。改了珠海要看三处：全景里的远景、珠海站点、经历里的配图。

### 改探索页面

1. 文案和控件在 `src/pages/explore/<页面>.astro`，模型在 `src/explore/<页面>/model.ts`，每帧怎么画在 `scene.ts`，交互在 `live.ts`；
2. 模型变了就跑 `npm run explore -- <页面>`（静帧、缩略图）和 `npm run explore:dots -- <页面>`（入口页的点），两样都要提交；
3. `npm run build && npm run i18n:offline`，再跑 `BASE_URL=http://127.0.0.1:4322/ npm run test:explore -- <页面>`；
4. 矮窗口（1440×790、1536×730）最常见，改完构图先看这两种，再看手机。

### 加一个探索页面

1. 在 `src/explore/pages.ts` 加一行（名字、图标、一句话），入口页、缩略图栏、首页版块、三浏览器检查和 axe 都会带上它；
2. 照着现有文件夹写 `looks.ts`、`model.ts`、`worker.ts`、`scene.ts`、`live.ts`，页面用 `Stage.astro` 和 `Rail.astro`；
3. 在 `scripts/explore/still.ts`、`render-explore.mjs`、`explore-dots.mjs` 登记，跑一遍导出；
4. 在 `scripts/test-explore.mjs` 的 `use` 里写它的主要操作；
5. 入口页的十一行、“Eleven live pages”和译文里的“十一个”要跟着改；首页格子里头两张图各占两格，
   页数变了要看一眼有没有排满（`Explore.astro`）。

### 改音乐

1. 音符和段落在 `scripts/music/score.mjs`，音色在 `voices.mjs`，音量在 `desk.mjs`：`DESK` 管每种乐器，`RIDE` 管每一段；
2. `npm run music` 重新合成 `public/music/countdown.mp3` 并打印响度，保持在 −14.5 LUFS 上下、峰值低于 −1 dB；
3. `npm run build && npm run i18n:offline`，再跑 `BASE_URL=http://127.0.0.1:4322/ npm run test:music`；
4. 想换成别的曲子，只能用自己写的或有授权的。文件要正好 60 秒一圈，前后各多留 2 秒（`LEAD`），重音在整分钟。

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
BASE_URL=http://127.0.0.1:4322/ npm run test:explore   # 再加 BROWSER=webkit、BROWSER=firefox 各跑一遍
BASE_URL=http://127.0.0.1:4322/ npm run test:music     # 三个浏览器一起跑，不出声
BASE_URL=http://127.0.0.1:4322/ npm run qa:browsers
npm run qa:pages
BASE_URL=http://127.0.0.1:4322/ npm run check:links
npm run check:private
BASE_URL=http://127.0.0.1:4322/ node scripts/axe.mjs
```

当前基线（2026-12-20，加珠海、探索页面、轨道机库、倒计时音乐和新开场后）：

- `npm run check`：0 errors / 0 warnings / 0 hints
- 溢出和标题栏重叠：17 个页面 × 4 语言 × 24 种宽度（320–1920px）× 3 浏览器，共 4,896 项，0 处
- `qa:pages`：76 个页面 × 2 视口 × 3 浏览器，全过
- `test:explore`：Chromium / Firefox / WebKit 各 137/137
- 真实点击：14 个页面 × 3 种宽度 × 3 浏览器，每个选项都点过来点回去（每个浏览器 360 次），5,243 处按键和链接没有一个被盖住
- axe：154 个页面/主题组合 clean；手机宽度加上 WCAG 2.2 的规则（触控目标大小）再查一遍，也 clean
- private：0 处；fonts:check：缺 0 字
- `test:intro`：Chromium / Firefox / WebKit 各 20/20；`test:music`：三个浏览器全过；locale scroll：9/9；blog filter/search：24/24
- 网慢、页面分段到达时：首页、项目页和 12 个探索页面的手机和桌面宽度都不跳
- links：359 条，0 失败（LinkedIn 999 是反爬）
- Chromium / Firefox / WebKit（本机，有显卡）：3D、主题、转盘、手机点站点都正常；珠海站点和经历配图在桌面、手机、减弱动效、关掉脚本时也都查过
- 帧率（本机，有显卡）：首页和每个探索页面在最忙的时候都是 60 帧，桌面 2 倍屏和手机 3 倍屏都量过，开着音乐也一样；开场动画也是 60 帧
- Lighthouse（服务器开 gzip，同 GitHub Pages；有显卡的 Mac，深色模式）：四语首页手机 94–96、桌面 99；探索页面手机 93–98、桌面 99–100；
  无障碍、最佳实践、SEO 全部 100。最低的是探索总览、大桥、机器和电传打字机页（手机 93）。要单独跑，机器忙时会掉几分，多测几次
- 用 `astro preview` 预览时，Safari / WebKit 会说字体“预加载了却没用”并下载两次，那是预览服务器的响应头造成的，GitHub Pages 上没有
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
- ❌ 手机上的先后不要靠 CSS `order` 调换：源码顺序就按手机上看到的写，否则网慢时页面会跳。（探索页的舞台例外：整个舞台到齐前只显示标题，规则在 `explore.css`。）
- ❌ 选项的透明 `input` 铺满按键时，它的 `label` 要一直是 `position: relative`；选中后改成 `static`，它就会铺满整组，把别的键都盖住（取景器的 Film 曾经因此切不回去）。
- ❌ 测试里不要用 `force: true` 点按键：被盖住的键也会“点成功”。
- ❌ 看得见的标题要和按键排在一起时，不要用 `fieldset` / `legend`：Safari 会把标题另外摆。用 `role="radiogroup"` 加 `aria-labelledby`。
- ❌ 硬边的重复渐变（斜纹）里不要写 `color-mix()`：Firefox 会把它画没。
- ❌ 不要放《明日方舟：终末地》的图、模型、标志、字体；机库和开场只学气质，画面自己画。
- ❌ 不要放 BBC 的原曲或别人的录音；音乐自己写。
- ❌ 不要加会让 repo 变大的原始大图/视频；先压缩（图片 WebP/JPEG，视频 H.264 720p/20MB 内）。

## 11. 仍待确认

- CUDA 小组人数、哥哥的个人分工；
- DP 论文作者顺序、venue、状态；
- RAG demo 的检索内容、技术栈、是否有公开 repo/eval；
- 旧站大图是否清理（需哥哥同意）。

其余（设计 A、简历、LinkedIn、动画参考、blog 迁移、Pages、四语）都已定。
