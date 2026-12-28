# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-28 · 域名定于 atsresumeconverter.online — owner 在开发交互中确认：lib/site-config.json 的 domain 从预览域切到该域，canonical/sitemap/og:url/robots Host 全部随之指向。 — examples, not rules: DNS 指向与 Google 验证码（googleSiteVerification）归属需在正式部署前属实，部署本身仍需另行授权。 — why: 不一致状态下 email/Plausible 已用新域而 canonical 仍指预览域。

## Open issues
- 2026-12-28 · freeFirstLaunch 保持：登录 bridge 未绑定（/api/auth/config enabled:false），销售关闭（SHIPSITE_SALES_ENABLED≠1，/api/pay/checkout 503 payment_not_connected）。AccountArea/Paywall 组件就绪未挂载，等 live_payment_keys / google_sign_in 解除 deferred 后接入，勿提前改动。 (from local dev session)
- 2026-12-28 · 已上线（owner 指令"上线"）：wrangler deploy --env production 版本 192d387a-b208（本地提交 073d263 + memory 60f7306，**已 push 到 GitHub main**，owner 授权"依次推进"）。线上验证：新两页 200/index,follow、sitemap 6 URL、www→apex 308（依赖 NEXT_PUBLIC_SITE_URL 指向生产域）。IndexNow 已提交 6 条 indexed URL（api.indexnow.org → 202；key 走 worker secret INDEXNOW_KEY，线上 /indexnow-key.txt 可取）。注意：/ats-resume-checker/ 部署后曾因边缘缓存旧 404 短暂 404，数分钟内自动翻转；`/api/pay`（不带子路径）信息端点 404 是 worker 派发的既有怪癖，未修。 — why: 下次排查"线上页面不对"先查 cf-cache-status；deploy 用 `--env production` 才带 D1；GSC 提交绑定 owner 的 Google 账号（服务器无凭据），google-site-verification 元标签已在线待其验证。

## Lessons
- 2026-12-26 · 工具首屏渲染最常见的失败：grid 子项无 min-width:0 导致按钮被裁切、状态块（empty/working/done/error）不互斥导致堆叠。下一站在 design_system.variant_defaults 与 visual_recipe 预先写死：.ss-tool>*{min-width:0} + html[data-state] 排他显示规则。 — why: 本项目首页首屏 render 曾因此报 5 项 blocking（裁切、状态重叠、手机结果滚出首屏），修复全部靠这两条 CSS 规则。 (from run_3c07d593-19f-design)
- 2026-12-28 · headless Chrome `--window-size=390` 截图会裁出假横向溢出（headless=new 有 ~500px 最小窗口宽，布局按宽视口排再被裁切）；真手机布局必须走 CDP `Emulation.setDeviceMetricsOverride`（脚本 /tmp/cdp-check.mjs 模式）。另：CDP flatten session 下 `Runtime.evaluate` 需先对该 session `Runtime.enable`，下载测试用浏览器级 ws + `Browser.setDownloadBehavior`。 — why: 本项目 pricing 既有页与新页在假截图下同样"溢出"，CDP 实测 390px 零溢出，避免误改既有版式。
- 2026-12-28 · 站点自验收已固化为 `node scripts/acceptance.mjs`（读 dist，双构建模式断言 canonical/robots/og:url/sitemap/内链解析/toolSpecs 引擎样本，49 项）。本轮曾借此发现 toolSpecs file-convert 样本 base64 本身损坏（jAnE/Baristista/EEspresso）与契约期望永不匹配，已修正样本。 — why: 契约样本损坏会让 QA 重放恒败且难排查；把 toolSpecs 纳入本地回归可第一时间暴露。
- 2026-12-28 · `.wrap` 在设计系统里没有任何样式；kit 给 .ss-section/.ss-hero 内容用的是**居中轨道** `min(var(--ss-feature)=1200px, 100% - 2*var(--ss-gutter))`，起点随视口漂移（1280→x33，1440→x113，1600→x193）。直接裸放在 .wrap 下的元素（.doc-head、.page-end-cta、.contact-form）先是贴死边缘、后误修成固定 gutter——两种都在宽屏和 section 内容错位。正确修法在 app/globals.css：`.wrap > X { inline-size: min(var(--ss-feature), 100% - 2*var(--ss-gutter)); margin-inline: auto; }`（与 kit 轨道公式逐字一致；内部内容仍左对齐）。勿给 .wrap 本身加内缩（section 内容会双重内缩）；勿用固定 margin gutter（宽屏必错位）。 — why: pricing 页用户报"排版坏了"，第一轮 gutter 修法只在 ≤1200px 视口碰巧对齐，用户宽屏复测才暴露；**排版修复必须在 1280/1440/1600/1920 多宽度下验证**。
- 2026-12-28 · pricing 对比表列错位：PricingPage 的 ComparisonTable 把 cells[0] 渲染成行表头（隐式 label 列），因此每行需要 1+套餐数 个值；content/pricing.json 的行只给了 1+3 个值而列声明 4 个套餐 → "72-Hour Pass" 整列空白。已按既有卡片文案补齐（12 over 3 days / Included / $7 once / Input sent… / No）。 — why: 表头格数 vs 行格数不对称时最后一列静默变空，桌面全宽下极显眼；验收脚本宜加"表格头/行格数一致"断言。
