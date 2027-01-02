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
  opening/ship.json  开场飞船的镜头、引擎和灯的位置（npm run opening 写出）
  opening/arrival.*  机库抵达动画：arrival.ts（画面）、landing.ts（站内换页时接上）、arrival.json（npm run arrival 写出）
  scene/             首屏 3D 模型：terrain + parts（建模）、shaders + renderer（WebGL2，无第三方库）、
                     stage（镜头与动画）、layout（构图）、mount（交互）、worker
  explore/           十二个动态页面：pages.ts（清单）、kit/（共用画笔、渲染器、播放器）、每页一个文件夹、
                     Stage.astro / Rail.astro（舞台和缩略图栏）、explore.css / view.css、
                     record.ts / Entry.astro / Record.astro（简历六条，机库和其他各页共用）、
                     hei.css（npm run fonts 生成的，别手改）
  posters/           项目海报，构建时生成 SVG；没有专属海报的项目按名字自动生成
  components/Shots.astro  项目页的截图（第一张通栏、其余两两一排）和点开看大图的查看器
  components/Video.astro  项目视频：按播放之前只是一张图和一个链接，不向 YouTube 要任何东西
  music/player.ts    倒计时音乐的播放（按键在 Header.astro），整次访问只有一个
  lib/page.ts        站内换页不重新加载：onPage 让页面脚本每次进来都启动、离开时收干净
  content/
    pages/           about.md（首页 About 正文）
    projects/        liuxi.md, cuda-knn.md, pigy.md, changeover-dashboard.md, rag-demo.md, iot-iout-validation.md
    research/        ieee-access-iout-ddos.md, dp-hierarchical-counts.md
    experience/      research-assistant-solids.md, teaching-assistant-seng321.md, flex.md, nicholson.md
    blog/            4 篇 2023 课程笔记、2 篇项目心得（DeepSeek 重建、Claude 打磨）、1 篇生活随笔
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
  test-intro.mjs     开场动画：等点击、倒计时跟着音乐的拍子、起飞到页面出现的时长、Esc 跳过、不滚动不误点、每次访问只播一次、点击同时开音乐、三种语言；机库抵达动画也在里面（npm run test:intro，三个浏览器）
  test-locale-scroll.mjs  语言切换保留位置
  test-blog.mjs      博客筛选 / 搜索
  test-explore.mjs   十二个探索页面：动起来、手机、减弱动效、关掉脚本、主要操作（npm run test:explore）
  test-music.mjs     倒计时音乐：没有开场时第一下点击才下载、开场等待时先下载、开场那一下点击马上开音乐（关过的不开也不下载）、对准时钟、接缝、换页不断、记住选择、后台安静（npm run test:music，测试时不出声）
  test-navigation.mjs  站内换页：全站走两圈，同一个文档、音乐和主题跟着走、动画都重新动起来、离开的页面不留 WebGL / 循环 / 监听，后退、换语言、开场只播一次（npm run test:nav，三个浏览器）
  check-links.mjs    死链
  scan-private.mjs   隐私扫描
  axe.mjs            WCAG A/AA
  record-intro.mjs   录开场视频（等两秒后点击，录到页面出现）
  render-scene.mjs   由 3D 模型导出首屏静帧、珠海配图和等高线图（npm run scene）
  render-opening.mjs 把开场的飞船（explore/ship.ts）画成宽屏和竖屏两张图（npm run opening）
  render-arrival.mjs 把机库抵达动画的飞船（从正前方看）和地球画成图（npm run arrival）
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
| `projects` | 项目 | `title`, `summary`, `year`, `kind`, `status`, `tags`, `links`, `deployed`, `internal`, `featured`, `shots`, `lead`, `video`, `order`, `draft`, `verified` |
| `research` | 论文 | `title`, `summary`, `year`, `authors`, `venue`, `status`, `tags`, `links`, `featured`, `order` |
| `experience` | 经历 | `role`, `org`, `location`, `start`, `end`, `current`, `bullets`, `order` |
| `blog` | 文章 | `title`, `description`, `date`, `tags`, `category`, `draft` |

发布规则在 `src/lib/content.ts`：

- `draft: true` 或 `verified: false` 的条目**不会进生产构建**；
- 本地要看草稿：`INCLUDE_DRAFTS=1 npm run build`；
- 公开内容必须核对简历或哥哥的直接确认，不能编造数字/日期/作者顺序/部署状态。

blog 的 `category` 三选一：`life`（个人生活分享）、`course`（课程笔记）、`project`（项目开发心得）；博客列表按它筛选。

当前公开内容：4 段经历、IEEE Access 论文、游戏《流息·风之回廊》（Liuxi: The Wind Cloister，in progress，首页单独一行领头，项目页有 YouTube 试玩视频）、CUDA KNN（group）、Flextronics 看板（independent / not deployed）、pigy Android（in progress）、RAG demo（in progress）、4 篇课程笔记 + 2 篇项目复盘 + 1 篇生活随笔。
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

### 4.1 探索页面（`/explore/` 和下面十二页）

| 地址 | 内容 | 对应哥哥的什么 |
| --- | --- | --- |
| `/explore/` | 26,581 个点拼成地球，带着地球 Online 的航线；指到哪一页就变成哪一页的模型（每个 9,000 点） | 入口 |
| `hangar` 轨道机库 | 飞船大厅的转台上停着 2024 款 Mazda3 GT 三厢；四周六间舱室，选一间车就开过去 | 车，和整份简历 |
| `campus` 环形路 | UVic 校园放在转盘上，一圈等于七年 | 本科、硕士、两份工作的时间线 |
| `coasts` 两处海岸 | 珠江口和维多利亚的海，同一比例，推龙门架切换 | 两地都工作过 |
| `bridge` 大桥 | 港珠澳大桥：三座桥、两座岛、一条隧道，可以坐大巴走一遍 | 2023 年在珠海 |
| `machines` 六台机器 | 水下载具、环形剥皮机、显卡、手机、传感器、卡片柜，都能拆开 | 六段工作和项目各一台 |
| `network` 海底网络 | 16 个传感器靠声音传数据，可以发起洪泛、打开防护 | IEEE Access 论文 |
| `line` 生产线 | 一条虚构的贴片线，给它换线，再把停线时间缩短 | Flextronics 的换线看板 |
| `digits` 近邻数字 | 写一个数字，显卡把 4,096 个例子排序再投票 | CUDA k-NN 小组项目 |
| `posters` 海报 | 九张双色海报挂在绳子上，每张有一处能动，可存 PNG | 各个项目和地方 |
| `scenes` 取景器 | 一台相机看遍前面所有模型：镜头、光圈、对焦、快门、时刻、胶片 | 把模型汇到一处 |
| `teleprinter` 电传机 | 打什么它就印什么，纸带上同步打孔；汉字先发四位电码，再把字印在码下面；三篇最新文章和一份简历可以点“打印” | 博客、简历 |
| `earth` 地球 Online | 能转的三维地球，十个地方、十一条航线；选一条，地球就把它转到眼前 | 哥哥目前在地球 Online 探索过的地方 |

- **内容规矩**：每页舞台下面都写明哪些是真的、哪些是简化或虚构、事实的出处。海底网络的数字只属于那个玩具，
  生产线是虚构的，不代表 Flextronics 的产线；CUDA 是小组项目；数字笔画是程序写的；电传机不是仿制某个真实型号。
  改文案时别越过这条线。
- **轨道机库**：尺寸和五种车漆来自马自达加拿大的 2024 款规格表，网址写在页面上；车身是自己建的模，车牌和车标是虚构的。
  氛围参考《明日方舟：终末地》的帝江号，但没有用游戏的图、标志或字体，别拷进来。哥哥的车是珍珠白（2026-12-20 说的），所以 `scene.ts` 的 `PAINTS` 把它排第一：
  页面默认、静帧和点阵都用第一种漆，改了顺序要重新导出。`/explore/hangar/#line` 这样的地址直接进那间舱。
  车门、引擎盖、后备箱能开（`car/open.ts` 是铰链和引擎舱标签的位置，`car/bay.ts` 是引擎舱，`car/inner.ts` 是门边、内衬和后备箱）。
  哥哥说他的车有涡轮（2026-12-20），所以引擎舱画的是 Skyactiv-G 2.5 T，零件位置和名字照车主手册 2.5 T 那张图，形状简化；
  涡轮不在那张图里，是按它在发动机后侧画的。发动机数据用规格表 93 号油（北美标号）的值，87 号的写在页面下方。
  规格表写着 2.5 T 必须配 i-Activ AWD，但驱动形式哥哥没说过，所以页面上不写四驱。
- **简历内容**：`record.ts` 把 `data/resume.yaml`、经历、项目、论文拼成六条，机库的舱室、其他十一页下面的“来自我的简历”
  （`Record.astro`）和电传机打印的简历都从这里来；首页黄色简历条读同一个 `resume.yaml`。改简历只改数据文件，不要在页面里写第二份。
  哪页配哪几条，写在各页的 `<Record show={[…]} />`。舱室只有六间，再加经历要先改 `record.ts`；
  门牌上的名字和年份在 `hangar/hall/boards.ts`，它们是画进模型里的，改了要重新导出静帧；名字长了字会整体变小（`write` 的 `least`），不会再压扁。
  项目舱后墙挂着流息的海报（哥哥 2026-12-29 要机库和海报页都放进流息），是 `boards.ts` 用海报页的 `press()` 印出来的：改了 `posters/art/liuxi.ts`，
  海报页和机库的静帧都要重新导出（`npm run explore -- posters hangar`）。图集是 2048 宽，放满了就会翻成 4096 高，加图前先量一下。
  流息的海报挂在绳子最前面（哥哥同一天又说“explore页面也要加上呀”）：`posters/art/index.ts` 的顺序就是挂的顺序，最新的放最前，海报页 `sheets` 跟着排。
  海报页一打开就是它，Explore 入口页 Posters 那行的点阵、导轨小图、首页 Explore 的小图也都是它；`pages.ts` 里那句话点了它的名。
  换了最前面那张，要重新导出 `npm run explore -- posters` 和 `npm run explore:dots -- posters`，页面 CSS 里默认的 `--tint` 和“平放海报”那组规则也要跟着换。
- **地球 Online**：哥哥 2026-12-21 要的：“地球模型除了珠海到维多利亚，再加上珠海到卡尔加里，卡尔加里到纽约，维多利亚到冰岛，维多利亚到东京，珠海到名古屋，珠海到首尔，首尔到东京，首尔到维多利亚，大阪到珠海的线路”“另外地球在explor怎么没有单独的页面？也加上，然后说这是我目前地球online探索过的地方介绍”“不要棋盘，就是地球三D模型，把珠海到曼谷也加上”。
  地方和航线只写在 `src/explore/globe/routes.ts`（`CITIES`、`ROUTES`），入口页的点阵地球和 `/explore/earth/` 共用。加一条航线：在 `ROUTES` 加一行，城市没有就先在 `CITIES` 加上经纬度；
  译文里加城市名和“A to B, 距离”那句读屏文字（`missing` 会列出来），跑 `npm run fonts`，再导出 `npm run explore -- earth hub`。
  `MIDDLE` 是一开始正对读者的那一点，按“每个城市都看得见”算的；加了很远的城市要重算，城市离它别超过 70° 左右，不然会挤到地球边上。
  海岸线、经纬线和水里的两道线都是着色器照 `public/explore/globe-shore.webp`（到海岸的距离图，`npm run explore:data -- shore` 从 Natural Earth 1:50m 生成）画的。
  入口页上地球那一行叫出来的就是点阵地球本身，所以这一页没有点阵文件，自动巡回也跳过它。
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

哥哥 2026-12-20 要的：“开屏动画我想要崩坏星穹铁道一样……用户点击之后一个 tubro 加速冲向星穹，然后页面显现”；车的版本看过后说“实在不行就把车换成宇宙飞船，比如帝江号”，又说“能不能做的和帝江号差不多精细啊”“你都是飞船了还要轨道吗？”

文件：`src/components/Opening.astro`（星空、亮光、引擎火焰、灯、加速、跳过），`scripts/explore/ship.ts`（飞船模型），`scripts/render-opening.mjs`（`npm run opening`：把飞船画成图，写 `public/opening/ship-*.avif` 和 `src/opening/ship.json`）

- 一直等：飞船朝前方一颗亮星巡航，星星从旁边掠过，引擎亮着，红绿航行灯常亮，白色频闪灯每两秒闪两下；下方写“点击开始”（手机上是“轻触开始”）。
- **点击之后先有前奏**（哥哥 2026-12-20 要的：“开场动画播太快了，没有表现出飞船快速逼近光速的感觉”“能不能点击之后先铺个前奏动画再开始走”）：点击、触摸、按键或滚轮之后是倒计时，跟着音乐的拍子走。音乐的位置就是时钟的秒数，每半秒一拍，所以点击后至少 0.15 秒的第一拍显示“3”、两侧推进舱点火，下一拍“2”、外侧两台主引擎，再下一拍“1”、中间那台，第四拍起飞。点击到起飞 1.65–2.15 秒。
- 起飞后：船身一沉、尾焰变长 → 镜头先跟得上，约 1 秒后跟不上，飞船越飞越快地冲向亮星，尾焰越拉越长 → 近处的星星越掠越快，远处的星光一点点拉成光速线，并往亮星那边聚拢 → 起飞后 2.45 秒闪光最亮 → 页面从光里出来（再 0.6 秒）。点击到页面出现约 5 秒。Esc 随时跳过，0.3 秒。
- **飞船是自己设计的**：深灰工业色为主、白色甲板楼点缀，桁架里装集装箱，尾部三台引擎，两侧各一个推进舱。只学帝江号的气质，**没有照它的外形，也没有用游戏里的任何东西**（尤其不要加它那种发光的环）；星穹铁道也只学“点击开始、冲向星空”的感觉。
- **没有光轨**：哥哥说飞船不需要轨道。冲刺感只靠尾焰、星光拉线和前方的亮星。
- 飞船是离线画好的图，访客只下载对应的一张 AVIF（宽屏 1400 或 760 宽、竖屏 1000 宽，30–65 KB），模型再细也不影响网页。改了 `ship.ts` 要跑 `npm run opening`；飞船碰到画面边缘时它会提醒。
- 引擎、推进舱、航行灯、频闪灯的位置由 `render-opening.mjs` 用同一个镜头算出来写进 `ship.json`，网页上的火焰和灯叠在图上对应的位置，窗口大小变了也对得上。
- **开场里不放名字，也不放 48°**：紧接着的首页就有这两样大字，放了就重复。
- 首屏 3D 和探索页面会等页面出来（`intro-active` 去掉）再启动，不和动画抢主线程。
- `<Opening />` 必须放在 `<body>` 最前面：放后面的话，网慢时会先闪一下浅色页面，再被深色开场盖住。
- 手机上“点一下开始”的那一下点击会被吃掉，不然会误点到后面的链接；空格、方向键、翻页键和滚轮也不会滚动后面的页面，只会让飞船出发。
- 机库页不播开场，播它自己的抵达动画（见下面）。
- “点击开始”“轻触开始”的中日韩文字在翻译缓存里；用的是标题字体，`npm run fonts` 会把这些字收进去。
- **每次访问只播一次**（哥哥 2026-12-20 要的：“每次访问只播一次”）：飞船出发或按 Esc 时在 `sessionStorage` 写 `qz-intro-seen`，之后同一个标签页里刷新、点链接都不再播；关掉标签页再来才会再播。还在等点击时就刷新的，算没看过，还会播。
- **点开始的那一下同时开音乐**（哥哥 2026-12-20 要的：“开场的时候就默认音乐开启”）：`site.yaml` 的 `music: click`，第一下点击开始放；以前按音符键关掉过的人不放。用按键或滚轮开始的，音乐等下一次点击（见下面倒计时音乐）。
- `prefers-reduced-motion` 直接跳过；关掉脚本时不显示。
- `?intro=off` 只给 QA 截图用，正常用户不需要。它只跳过这一次加载，不算看过。
- 不要改用 localStorage（那样看过一次就永远不播了），也不要改回“刷新就重播”：哥哥现在要的是每次访问一次。
- 录视频：`BASE_URL=http://127.0.0.1:4322/ node scripts/record-intro.mjs`（等两秒后点击，录到页面出现），再用 ffmpeg 转 H.264；Telegram 发送上限 20MB（按要求控制在 20MB 内）。

### 机库抵达动画

哥哥 2026-12-20 要的：“机库就播飞船曲速抵达地球前面之后就进机库也只播一次”。

文件：`src/opening/arrival.ts`（画面）、`src/opening/landing.ts`（站内换页时接上）、`scripts/render-arrival.mjs`（`npm run arrival`：写 `public/arrival/*.avif` 和 `src/opening/arrival.json`）。用的是开场的遮罩层：`BaseLayout` 给机库传 `arrival`。

- 前方先聚光、星星往那里收、光圈收拢 → 踩着音乐的一拍，飞船从跃迁里冲出来（闪光、冲击环、蓝色拖影、镜头一震）→ 在地球前面减速滑行停下，频闪灯照常闪 → 船头大厅的窗户从船尾往船头一格一格亮起来，有的会闪一下 → 镜头越来越快地冲向中间那格窗，窗户越来越大，直到满屏是大厅的光 → 机库页面从光里出来。从开始到页面出现约 5 秒。
- **每次访问只播一次**：开始时在 `sessionStorage` 写 `qz-hangar-seen`。
- 从站内链接进机库：自动播放，点一下或按 Esc 跳过（0.3 秒），那一下点击不会点到后面的东西。
- 直接打开机库（这次访问从机库开始）：它代替开场，等点击（手机上轻触），点击同时开音乐；之后回首页也不再播开场。
- 飞船出跃迁的时刻在拍子上：开始后至少 1.1 秒的第一拍；图还没下载完就推后一拍。
- 船头大厅的窗户在模型里是暗的（`ship.ts` 的 `hall` 材质），亮灯由网页按 `arrival.json` 里每格窗的四个角画上去，所以镜头冲近时窗格和窗框还是清楚的。改了 `ship.ts` 要跑 `npm run arrival`（开场的图不用重画：从后面看不到船头的窗户）。
- 地球是用 NASA Blue Marble 原图在 Node 里画的，光照和机库窗外的地球一样。
- 冲近窗户时只画屏幕里看得到的那部分图，最后几帧也是 60 帧（三个浏览器量过）。
- 减弱动效、关掉脚本、`?intro=off` 都不播。

### 倒计时音乐

哥哥 2026-12-20 要的：“网站自带动感的 bbc 倒计时 bgm”。

- **默认开着**：一次访问里第一下点击就开始放，第一次来就是点开场的那一下。标题栏的音符键按一下停，再按一下开。选择会记住，关掉也会记住。
- 一分钟一圈，放到第几秒由时钟决定：整分钟正好是重音，最后十秒在按键上倒数。所以刷新、换电脑都对得上，不用记播放位置。
- **换页不中断**（哥哥 2026-12-20 要的：“音乐在切换页面的时候会中断的问题也修一下”）：站内链接不再整页刷新，而是由 `BaseLayout` 里的 `<ClientRouter fallback="swap" />` 把新页面换进来，同一个文档、同一个播放器一直在放。换页没有过场动画，看起来和以前一样；只有主题键还有那块滑过去的版面。
- 曲子是自己写的（C 小调，每分钟 120 拍），全部由代码合成，没有采样。只学新闻倒计时的样子，**没有用 BBC 的原曲，也不要换成原曲**：
  那是 David Lowe 的作品，有版权。
- 什么时候响由 `src/data/site.yaml` 的 `music` 决定：`click` 是第一次点页面任何地方就响（现在是这个），`key` 是按了键才响。
  浏览器不许网页在点击之前出声，所以做不到一打开就响。键盘也不会让它开始，除非以前按音符键选过开：用键盘的人可能在用读屏软件，音乐会盖住它。
- 开场等点击的时候先把音频（1.2 MB）下好，这样点击那一刻音乐就响（实测 0.1 秒左右）；之前关掉过音乐的、开了省流量（Save-Data）的不下。没有开场的时候，第一下点击之前不下载。
- 预先下载在页面加载完 **2 秒后** 才开始：早了 Lighthouse 会把这 1.2 MB 算进首页的最大内容绘制，手机分数从 96 掉到 75。别改成一加载就下。
- 页面切到后台就安静，回来从当前的秒数接着放。
- 刷新之后有的浏览器要再点一下页面才继续，这时按键底下有一条黄边。iPhone 开着静音时不响。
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
- **切换语言会保留当前阅读位置**：四语是四份静态文档，新页面默认从顶部开始；`components/LocaleScroll.astro`（放在 `BaseLayout` 的 `<head>`）在点击时把「视口顶部所在带 id 的元素 + 偏移」写进 `sessionStorage`。站内换页时在 `astro:after-swap`（新页面显示之前）恢复；整页打开时在 `DOMContentLoaded` 恢复，恢复期间 `<html class="locale-restoring">` 隐藏 body，避免先闪一下顶部（规则在 `global.css`）。字体/图片加载完会在读者未滚动时再校正一次。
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
- `TERM_OVERRIDES`：输出后统一替换（例如 `IT audit` → `IT 审计` / `IT 監査` / `IT 감사`、`Independent` → `独立项目`）；
- `GAME_NAMES`：《流息·风之回廊》里的名字。中文用游戏自己的中文名（翎、聆风镇、栖云屿……），韩文用游戏 ko.po 里的韩文名，日文没有官方译名，保留英文（翎写リン，和日语配音一致）。

Markdown 换行落在两个汉字（或假名）之间时，`polish()` 会把它去掉，不然浏览器会显示成一个空格。

中文标题里的间隔号写 `・`（U+30FB），不写 `·`（U+00B7）：标题字体排在前面的 Anybody 有 `·`，会把它画成一道和连字符一样宽的横杠，「流息·风之回廊」看起来像「流息-风之回廊」；`・` 只有黑体有，画出来是居中的圆点。正文和「独立项目 · 2026」这种分隔照旧用 `·`。标题单独成行时也不加书名号（缓存里的 `Liuxi: The Wind Cloister` 是 `流息・风之回廊`），正文里提到才写《流息·风之回廊》。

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

### 给项目加截图、视频，让它在首页领头

1. 截图原图留在原处（比如游戏的私有仓库），不进这个仓库。在 `scripts/project-shots.mjs` 的 `SOURCES` 里登记：项目、原图所在的目录、每张起个短名（小写字母、数字、连字符）→ 原图路径；
2. `npm run shots`（或 `npm run shots -- <项目>`）：裁成 16:9，写出 `public/images/projects/<项目>/<名字>.avif/.webp`（1280 × 720）和 `<名字>-s.avif/.webp`（640 × 360）。一张大图 AVIF 约 50–110 KB；
3. 在项目的 Markdown 里写 `shots`：`name`、`alt`（给读屏的，写画面里有什么）、`caption`（图下一行字）。按写的顺序显示：第一张通栏，其余两两一排，张数是偶数时最后一张也通栏。点开是大图查看器（左右键、滑动换张，Esc 关），没有脚本时链接直接打开图片；
4. 想让它领头首页：写 `lead: true`。它排在项目最前面，单独占一行：海报在第一列，标题和简介横跨后面几列，和下面一行的海报对齐；手机上就是货架上的第一张。**首页只放画的海报，不放截图**（哥哥定的），截图只在项目自己的页面上。只有第一个写了 `lead` 的项目领头；
5. 视频：`video: { youtube: <链接里 11 位的 id>, title: <标题>, cover: <可选，播放前显示哪张截图> }`。不写 `cover` 时用第二张（第一张是画廊开头的大图，页面不以同一张开头两次）；写了就必须是 `shots` 里的名字，否则构建报错。画廊里会去掉这张，同一页不重复。按播放之前页面不向 YouTube 发任何请求；按了才从 youtube-nocookie.com 载入播放器，同时停掉站里的倒计时音乐（`data-own-sound`、`hush()`）；说明里的「Watch on YouTube ↗」也带 `data-own-sound`，第一下点它不会让音乐开始。播放按钮上的字用标题字体：`.video-play` 在 `scripts/subset-fonts.mjs` 的 `DISPLAY` 里（新写一个用 `--font-display` 的样式，也要加进这个列表，不然 `fonts:check` 看不到它的字，那几个字会换成系统字体）。视频的说明文字第一次出现时要跑 `npm run i18n`；
6. `npm run build && npm run i18n`，看四种语言的项目页和首页，`npm run fonts:check`。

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
- 回归测试：`BASE_URL=http://127.0.0.1:4322/ npm run test:blog`（25 项）。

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
5. 入口页、首页版块和 README 里的页数（“Twelve live pages”、译文里的“十二个”）要跟着改；首页格子每行三张，
   十二张正好四行，页数变了要看一眼有没有排满（`Explore.astro`）。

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
BASE_URL=http://127.0.0.1:4322/ npm run test:nav       # 三个浏览器依次跑，约 1 分钟
BASE_URL=http://127.0.0.1:4322/ npm run qa:browsers
npm run qa:pages
BASE_URL=http://127.0.0.1:4322/ npm run check:links
npm run check:private
BASE_URL=http://127.0.0.1:4322/ node scripts/axe.mjs
```

当前基线（2026-12-20，加珠海、探索页面、轨道机库、倒计时音乐、飞船开场和站内换页，开场改成每次访问一次、音乐默认开启、点击后先有跟着节拍的前奏后；
2026-12-21 加地球 Online 和十一条航线后重跑了标“12-21”的几项）：

- `npm run check`：0 errors / 0 warnings / 0 hints（12-21）
- 溢出和标题栏重叠：18 个页面 × 4 语言 × 24 种宽度（320–1920px）× 3 浏览器，共 5,184 项，0 处（12-21）
- `qa:pages`：80 个页面 × 2 视口 × 3 浏览器，全过（12-21）
- `test:explore`：Chromium / Firefox / WebKit 各 151/151（12-21）
- 真实点击：14 个页面 × 3 种宽度 × 3 浏览器，每个选项都点过来点回去（每个浏览器 360 次），5,243 处按键和链接没有一个被盖住；12-21 只重跑了地球页、探索总览和首页，三个浏览器各 299 处，也没有被盖住
- axe：162 个页面/主题组合 clean；手机宽度加上 WCAG 2.2 的规则（触控目标大小）再查一遍，也 clean（12-21）
- private：0 处；fonts:check：缺 0 字（12-21）
- `test:intro`（含机库抵达动画）：Chromium / Firefox / WebKit 各 60/60；`test:music`：各 23/23；locale scroll：9/9；blog filter/search：24/24（12-21 在 Chromium 重跑这四项，全过；2027-01-01 加第二篇项目心得后是 25 项，25/25）
- `test:nav`：Chromium / Firefox / WebKit 全过（12-21，往返路线里加上了地球页）。WebKit 会在控制台写“too many active WebGL contexts”：Safari 把已经释放的 WebGL 也算进 16 个，等回收内存时才扔，满了就自己扔掉最旧的（都是离开了的页面的），测试把这两行单独数出来
- 网慢、页面分段到达时：首页、项目页和 12 个探索页面的手机和桌面宽度都不跳
- links：369 条，0 失败（12-21；LinkedIn 999 是反爬）
- Chromium / Firefox / WebKit（本机，有显卡）：3D、主题、转盘、手机点站点都正常；珠海站点和经历配图在桌面、手机、减弱动效、关掉脚本时也都查过
- 帧率（本机，有显卡）：首页和每个探索页面在最忙的时候都是 60 帧，桌面 2 倍屏和手机 3 倍屏都量过，开着音乐也一样；开场动画也是 60 帧（地球页 12-21 量过，转到一条航线、再转到另一条时也是 60 帧）
- Lighthouse（服务器开 gzip，同 GitHub Pages；有显卡的 Mac，深色模式）：四语首页手机 92–96、桌面 99–100（站内换页的路由脚本 5.7 KB，手机上大约少 1 分）；探索页面手机 93–98、桌面 100；
  无障碍、最佳实践、SEO 全部 100。最低的是大桥页（手机 93），其次探索总览和电传打字机页（94）。
  12-21 重测：地球页手机 97、桌面 100；探索总览手机 94、桌面 100。要单独跑，机器忙时会掉几分，多测几次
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
- ❌ 页面脚本不要直接在模块顶层干活：站内换页时模块只跑一次。用 `src/lib/page.ts` 的 `onPage`；往 `window` / `document` / `<html>` 挂监听、开循环、开 WebGL，都要在离开页面时收掉（给 `signal`，或者返回一个收尾函数）。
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
