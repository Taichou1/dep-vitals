# 发布工具包 · npm 发布检查清单 + 社区发帖文案

准备于 2026-12-27。对应路线图 M1 第 6 周「发布 v0.1.0 到 npm + 社区发帖」。

---

## 一、npm 发布前检查清单

### A. 账号与权限（一次性，需本人操作）

- [ ] 注册 npm 账号：https://www.npmjs.com/signup （用户名建议与 GitHub 一致：taichou1）
- [ ] 开启 2FA（账号设置 → Two-Factor Authentication；发布时可选 auth-and-writes）
- [ ] 本机登录：在自己的 PowerShell 执行（会弹浏览器授权，和 GitHub 登录类似）：
      `& "C:\Users\Administrator\.qwenworkcn\bin\node\npm.cmd" login`
      （本机 npm 不在系统 PATH，已核实完整路径如上；npm 10.9.3 / Node 22.19.0）
- [ ] **发布必须在你自己的终端**（需要你的 npm 账号凭据，我无法代登录）

### B. 包内容检查（发布前逐项过）

> 你在自己 PowerShell 里跑下列 npm 命令时，统一用完整路径前缀：
> `& "C:\Users\Administrator\.qwenworkcn\bin\node\npm.cmd" <子命令>`，并先 cd 到项目目录。

- [ ] 名称复核：`npm view dep-vitals` 应返回 404（2026-12-27 已查可用；发布当天再查一次，防抢注）
- [ ] 商标自查：搜索 "dep-vitals" 无同名商业产品（目前未发现）
- [ ] 版本号：`0.0.2-dev` → `0.1.0`（去掉 -dev；同步 src/cli.js、src/report.js、src/sbom.js 中的版本字符串）
- [ ] package.json 补全：`author`、`homepage`、`bugs` 字段（当前缺 author）
- [ ] `files` 白名单核对：只含 bin / src / README.md / LICENSE（测试、docs、.github 不入包）
- [ ] 打包预演：`npm pack --dry-run`，逐行确认文件列表与总体积（预期 < 30 KB）
- [ ] 无敏感信息：全包 grep 一遍 token / password / 本机路径
- [ ] LICENSE 在包内 ✓（MIT）
- [ ] shebang 行 ✓（bin/dep-vitals.js 首行 `#!/usr/bin/env node`）

### C. 安装即用验证（关键：验证「别人装到的东西」）

- [ ] `npm pack` 生成 tgz → 在**全新临时目录** `npm install <tgz路径>` → `npx dep-vitals --help` 与对真实项目跑一遍
- [ ] Node 20 与 22 各跑一次（CI 矩阵已覆盖源码，打包产物也要各测一次）
- [ ] Windows 本机已验证 ✓；Linux 由 CI 覆盖 ✓
- [ ] 离线模式 `--offline` 冒烟 ✓（CI 已含）

### D. 发布与发布后

- [ ] README 状态段从 skeleton 更新为 v0.1.0；顶部加 CI 徽章：
      `[![CI](https://github.com/taichou1/dep-vitals/actions/workflows/ci.yml/badge.svg)](https://github.com/taichou1/dep-vitals/actions/workflows/ci.yml)`
- [ ] 发布：`& "C:\Users\Administrator\.qwenworkcn\bin\node\npm.cmd" publish`（非 scoped 包默认 public）
- [ ] 验证：`npm view dep-vitals version` → 0.1.0；全新目录 `npx dep-vitals --version`
- [ ] 打 tag：`git tag v0.1.0 && git push origin v0.1.0`；GitHub 建 Release，附 changelog（基线 → M1 的数字就是现成的 changelog）
- [ ] 看板更新：FUTO/NLnet 卡片「申请记录」补一句「v0.1.0 已发布 + 首批用户数据」
- [ ] （可选，加分项）配置 GitHub Actions release workflow，用 `npm publish --provenance` 发布——供应链工具带来源证明，叙事自洽，NLnet 评审会喜欢

### E. 已知限制（发帖时如实披露，别藏）

- typosquat 仍是种子列表 + 启发式（数据驱动 Top-N 在 M1 后续）
- registry 缺许可证时暂无 tarball 回退
- 只支持 npm（PyPI 在路线图）
- 检查覆盖有限：无 CVE 数据（与 npm audit 互补而非替代）

---

## 二、Show HN 文案

**标题**（≤80 字符）：

> Show HN: Dep-vitals – zero-dependency supply-chain health check for npm

**正文**（发布时作为首条评论或文本贴）：

> I built a CLI that answers the questions `npm audit` doesn't: what licenses am I shipping, which dependencies are abandoned, did a typosquatted package sneak into my lockfile, and can I get a CycloneDX SBOM for EU CRA compliance.
>
> Design choices that matter:
> - **Zero dependencies** (dev included). A supply-chain tool shouldn't drag in 200 packages. Plain ESM + JSDoc, no build step.
> - **Local-only.** Your lockfile never leaves your machine; the only network calls are public registry metadata lookups. `--offline` kills even those. No telemetry, no account.
> - **Honest about noise.** I ran it against axios/express/hexo (1,797 locked packages). The first version produced 802 findings with 3.7% precision — mostly false positives. I published that baseline, reworked the checks (SPDX expression parsing, download-aware staleness, popularity-aware typosquat detection), and now it reports 30 findings, all registry-confirmed deprecations, with zero recall loss. Both reports are in the repo.
>
> Current limits: npm only, seed-list typosquat heuristic, no CVE data (use alongside npm audit), no tarball license fallback yet.
>
> Try it (no install): `npx github:taichou1/dep-vitals` in any project with a package-lock.json.
>
> Repo: https://github.com/taichou1/dep-vitals
>
> This is part of a public experiment applying to open-source funding (FUTO, NLnet); the roadmap and grant tracking are public too. AI disclosure: the initial skeleton was AI-assisted (human-reviewed/tested); any NLnet-funded work follows their GenAI policy.
>
> Would love feedback — especially false positives from your own projects.

**发布提示**：
- 时间：美国工作日早间（北京时间 21:00–23:00 左右）流量较好
- 发出后 1–2 小时内守在评论区，逐条认真回复；HN 反感营销腔，文案已按「技术坦白」风格写
- 不要拉票、不要让人 upvote；标题别加版本号以外的修饰
- 若沉了：隔几周可重发（HN 允许第二次 Show HN），或改投 Lobsters

---

## 三、r/node 文案

**标题**：

> I built a zero-dependency CLI that checks your npm deps for license risks, abandoned packages and typosquatting — local-only, no telemetry

**正文**：

> Hey r/node,
>
> `npm audit` only covers known CVEs, and the commercial scanners (Snyk/Socket) are SaaS — your dependency graph gets uploaded. I wanted something that runs entirely locally and answers the boring-but-important questions:
>
> - **Licenses**: full SPDX expression parsing (`(MIT OR Apache-2.0)` resolves correctly), copyleft bucketing, missing-license detection
> - **Maintenance**: deprecated packages always flagged; staleness checks are download-aware so stable, widely-used packages don't get cried wolf at
> - **Typosquatting**: edit-distance heuristic with a popularity sanity check (it won't accuse `vitest` of impersonating `vite`)
> - **SBOM**: CycloneDX 1.5 export for EU Cyber Resilience Act paperwork
>
> It has **zero dependencies itself** and never uploads your project data.
>
> ```
> npx github:taichou1/dep-vitals            # in any project with a package-lock.json
> npx github:taichou1/dep-vitals --sbom sbom.json
> npx github:taichou1/dep-vitals --offline
> ```
>
> (npm registry listing is pending account 2FA setup; the GitHub install above works today. Once listed: `npx dep-vitals`.)
> If the shorthand fails on your machine, the verified fallback is:
> `npm install https://github.com/taichou1/dep-vitals/archive/refs/tags/v0.1.0.tar.gz`
>
> Transparency: I benchmarked it on axios/express/hexo and published both the ugly first result (802 findings, 3.7% precision) and the reworked one (30 findings, all real deprecations). Reports are in docs/.
>
> Repo: https://github.com/taichou1/dep-vitals — MIT licensed, feedback and false-positive reports very welcome.
>
> (Context: this is a public experiment in applying to OSS funding programs; roadmap and grant applications are tracked openly. Initial skeleton was AI-assisted, disclosed in README.)

**发布提示**：
- r/node 对纯链接帖不友好，本文案是「文本帖 + 链接」格式，合规
- 账号需要一点 karma 和历史（新号可能被 automod 拦；被拦就申诉或先参与几天讨论）
- 同步可发 r/javascript（改标题强调 JS 生态）；中文渠道 V2EX / 掘金另写中文版，突出「零依赖、不上传代码、CRA/SBOM 合规」
- 发布时间：美国晚间 = 北京上午；发帖后同样守评论区

---

## 三点二、掘金文案（中文，国内直连，中文渠道主攻）

**标题**：

> npm audit 一片绿，我却心里没底——写了个零依赖的 npm 依赖体检 CLI

**正文**（掘金编辑器支持 Markdown，小标题和代码块格式直接保留）：

> 上周排查一个老项目，`npm audit` 显示一片绿，我反而更不踏实。我担心的不是 CVE，是另外几件事：到底在往外发什么许可证（传染性的那几个 audit 根本不看）、哪些依赖其实早没人维护了、lockfile 里有没有名字长得像的包混进来。这些都不归 npm audit 管；商业扫描 SaaS 倒是管，但要把你的依赖树传到别人云上，我不想要。
>
> 于是花几天写了 dep-vitals，一个命令行工具，现在 v0.1.0 在 GitHub 上了。
>
> ## 查什么
>
> **许可证风险**：完整解析 SPDX 表达式，`(MIT OR Apache-2.0)` 这种双许可不会误报，copyleft 单独归档。
>
> **废弃/停滞依赖**：结合下载量判断——下载量还很高的老包不更新是「稳定完成」，真正没人接手的才报出来。
>
> **typosquat**：之前见过别的工具把 vitest 报成 vite 的仿冒包，这里加了流行度校验，不会犯这种错。
>
> **SBOM**：一键导 CycloneDX 1.5，欧盟 CRA 那套合规文档用得上。
>
> ## 第一版的报告很难看
>
> 说件透明的：第一版我在 axios、express、hexo 三个项目上跑，一共 1797 个锁定包，报出来 802 条，核对完只有 3.7% 是真的。
>
> 这份难看的基线报告我留在仓库 docs/ 里公开着，然后把检查逻辑基本重写了。现在同样这批项目报 30 条，全部是 registry 确认的废弃包，目前零误报。前后两份报告都在，欢迎来验。
>
> ## 两个取舍
>
> 工具自己零依赖——做供应链检查的东西拖 200 个依赖进来，说不过去。
>
> 纯本地跑——lockfile 不出你的机器，只查公开 registry 的元数据；连这个都不想查就加 `--offline`。
>
> ## 试用
>
> 在有 package-lock.json 的目录里直接跑，不用安装：
>
> ```
> npx github:taichou1/dep-vitals
> ```
>
> 有些机器 git 协议不通会报错，换这条：
>
> ```
> npx https://github.com/taichou1/dep-vitals/archive/refs/tags/v0.1.0.tar.gz
> ```
>
> 仓库：https://github.com/taichou1/dep-vitals （MIT）
>
> ## 一个背景
>
> 这是个公开实验：看一个人加 AI 能不能走到开源资助（FUTO、NLnet）。路线图、基线数据、申请进度都在仓库里开着。初版骨架有 AI 辅助，README 写明了。
>
> 特别欢迎误报案例——你跑自己项目报错了，直接开 issue，这对我是最值钱的反馈。

**发布提示**：juejin.cn 手机号即可注册，发布文章时选标签「Node.js」「开源」；北京时间晚 8–10 点发；发出后 2 小时守评论区。

---

## 三点四、掘金第二篇文案（误报复盘叙事，首帖数据平淡时的第二发）

**标题**：

> 我写了个依赖扫描工具，第一版报了 802 条问题，只有 3.7% 是真的——复盘我是怎么改的

**正文**：

> 上一篇介绍了 dep-vitals（npm 依赖体检 CLI），有朋友问第一版是不是就很准。不是。这篇讲讲它有多不准，以及怎么改的，全程数字都在仓库 docs/ 里，欢迎查账。
>
> 第一版写完，我拿三个真实项目跑基线：axios、express、hexo，一共 1797 个锁定包。工具交出来 802 条发现。我以为自己发现了新大陆，花了一天逐条核对，结果只有 3.7% 站得住。
>
> 误报主要烂在三个地方。
>
> 许可证检查把 SPDX 表达式当单个字符串比对了。(MIT OR Apache-2.0) 这种双许可包，正确逻辑是「任选其一即可」，我的代码看到表达式里出现过 GPL 字样就报警。一堆完全合法的 MIT 包就这么被冤枉了。后来老老实实写了完整的 SPDX 表达式解析，这类误报直接清零。
>
> 废弃判断只看「最后一次发布时间」。这个逻辑听起来合理，实际上把 lodash 这种「功能稳定不需要动」的包全标成了风险——下载量还挂在 npm 顶部，作者只是没东西可发了。改法是引入下载量做交叉验证：下载量高 + 更新停滞 = 稳定完成态，不报；下载量低 + 无人维护 = 真风险。狼来了的问题解决了。
>
> typosquat 检测最离谱，纯编辑距离匹配，把 vitest 报成了 vite 的仿冒包。仿冒的逻辑是「蹭知名包的流量」，那流行度本身就是判据：真有人蹭 vitest 的名字才有问题，vitest 本身不是仿冒。加了流行度校验后这类错不会再犯。
>
> 改完之后同一批项目报 30 条，全部是 registry 上确认过已标记废弃的包，精确率 100%，25 个真废弃包一个没漏。
>
> 两件事我做得还算体面：难看的基线报告没删，和修复后的报告一起公开在仓库里；每一步修复都有对应的测试用例兜着。供应链工具的货币是可信度，误报率就是定价——96% 误报的工具没人敢用，这个教训值一篇复盘。
>
> 工具本身零依赖、纯本地运行，试用：
>
> npx github:taichou1/dep-vitals
>
> （git 协议不通就换 npx https://github.com/taichou1/dep-vitals/archive/refs/tags/v0.1.0.tar.gz ）
>
> 仓库 https://github.com/taichou1/dep-vitals ，基线报告 docs/BASELINE-2026-12-27.md，复测报告 docs/M1-PROGRESS-2026-12-27.md。你的项目跑出来有假阳性，欢迎开 issue 打脸，这种 issue 对我最值钱。

**发布提示**：分类「开发工具」或「后端」；标签 Node.js / 开源；与首帖至少间隔 2–3 天，避免连发触发新号风控；发布时间北京时间晚 8–10 点。

---

## 三点五、V2EX 文案（中文，分享创造节点，需代理）

**标题**：

> [开源] dep-vitals：零依赖的 npm 依赖供应链体检 CLI，本地运行不上传代码

**正文**（2026-12-28 改写为口语化版本，替代此前的列表式初稿）：

> 前几天查一个项目的依赖，npm audit 一片绿，但我心里没底——它不管许可证，也不管那种没人维护但版本号很新的包。就顺手写了个 CLI 补这块，叫 dep-vitals。
>
> 查四件事：许可证风险（`(MIT OR Apache-2.0)` 这种双许可它不会瞎报）；废弃/停滞依赖，会拿下载量交叉看一下，下载量还高的老包和真废弃的不混为一谈；typosquat——之前见过别的工具把 vitest 报成 vite 的仿冒，这个我加了流行度校验，不会犯；还有一键导 CycloneDX 1.5 SBOM，CRA 那块要用，我正好在写合规相关的材料。
>
> 工具自己零依赖。做供应链检查的东西拖 200 个依赖进来，怎么都有点说不过去。纯本地跑，lockfile 不出机器，只查公开的 registry 元数据，连这个都不想要就加 `--offline`。
>
> 说个难看的：我在 axios/express/hexo 三个项目、一共 1797 个锁定包上跑了第一版，报出来 802 条，一核对只有 3.7% 是真的。那份报告我留着公开在 docs/ 里，然后把检查逻辑基本重写了。现在同样这批项目报 30 条，全部是 registry 确认的废弃包，误报目前为零。前后两份报告都在仓库里，欢迎来验。
>
> 试用不想装东西的话：`npx github:taichou1/dep-vitals`，在有 package-lock.json 的目录里跑。有些机器 git 协议不通会报错，换这条：
> `npx https://github.com/taichou1/dep-vitals/archive/refs/tags/v0.1.0.tar.gz`
>
> 仓库 https://github.com/taichou1/dep-vitals ，MIT。
>
> 背景也说一下：这是个公开实验，看一个人加 AI 能不能走到开源资助。路线图和申请进度都在仓库里开着。初版骨架有 AI 辅助，README 里写明了。误报案例特别欢迎，直接开 issue。

**提示**：V2EX 注册后在「分享创造」节点发帖；账号太新可能受限，先回复几个帖子养一两天；发布时间北京时间晚 8–10 点。V2EX 正文纯文本即可，上面的行内代码号 ` 直接保留不影响阅读；帖子分两段贴时注意空行会压缩成一段。

## 四、节奏建议

1. v0.1.0 已在 GitHub 发布（tag 已推）；npm 注册待 2FA，不阻塞发帖
2. 第 1 天：掘金（国内直连可用，零门槛，先拿中文反馈练手）
3. 第 2–3 天：Show HN（北京时间晚 9 点档，英文主战场，需代理）
4. 第 4 天：r/node（需代理；新账号可能被 automod 拦，被拦就申诉或改 r/javascript）
5. V2EX 后置：2026-12-28 实测本机直连 v2ex.com 超时，需代理解决后再发（文案在三点五节；新号先回贴养一两天）
6. 一周后：收集外部 issue 数、试用反馈，更新看板与路线图——这些数字就是 FUTO 邮件和 NLnet 提案里的「用户证据」