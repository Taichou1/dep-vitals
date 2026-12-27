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

## 三点五、V2EX 文案（中文，分享创造节点）

**标题**：

> [开源] dep-vitals：零依赖的 npm 依赖供应链体检 CLI，本地运行不上传代码

**正文**：

> 做了个小工具，给 npm 项目做依赖体检，补 npm audit 不管的那几件事：
>
> - 许可证风险：完整解析 SPDX 表达式，`(MIT OR Apache-2.0)` 这种双许可不会误报
> - 废弃/停滞依赖：结合下载量区分「稳定完成态」和「真废弃」，不狼来了
> - 仿冒包（typosquat）检测：带流行度校验，不会把 vitest 当成 vite 的仿冒
> - 一键导出 CycloneDX 1.5 SBOM（欧盟 CRA 合规要用）
>
> 两个坚持：**工具自身零依赖**（供应链工具自己拖 200 个依赖说不过去）；**纯本地运行**，lockfile 绝不上传，只查公开的 registry 元数据，`--offline` 连这个都关掉。
>
> 透明起见：我在 axios/express/hexo 三个项目（1797 个锁定包）上跑了基线，第一版 802 条发现只有 3.7% 是真的——把这份难看的报告公开后重构了检查逻辑，现在 30 条发现全部是 registry 确认的废弃包，零误报。两份报告都在仓库 docs/ 里。
>
> 试用（不用安装）：`npx github:taichou1/dep-vitals`，在任何有 package-lock.json 的项目里跑。
> 仓库：https://github.com/taichou1/dep-vitals （MIT）
>
> 背景：这是一个「个人 + AI 申请开源资助」的公开实验，路线图和申请进度都公开。初版骨架有 AI 辅助（README 已披露）。欢迎拍砖，尤其欢迎误报案例。

**提示**：V2EX 注册后在「分享创造」节点发帖；账号太新可能受限，先回复几个帖子养一两天；发布时间北京时间晚 8–10 点。

## 四、节奏建议

1. v0.1.0 已在 GitHub 发布（tag 已推）；npm 注册待 2FA，不阻塞发帖
2. 第 1 天：V2EX 分享创造（中文、门槛低、反馈快，先练手）
3. 第 2–3 天：Show HN（北京时间晚 9 点档，英文主战场）
4. 第 4 天：r/node（新账号可能被 automod 拦，被拦就申诉或改 r/javascript）
5. 一周后：收集外部 issue 数、试用反馈，更新看板与路线图——这些数字就是 FUTO 邮件和 NLnet 提案里的「用户证据」