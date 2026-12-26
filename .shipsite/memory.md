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
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-12-26 · 工具首屏渲染最常见的失败：grid 子项无 min-width:0 导致按钮被裁切、状态块（empty/working/done/error）不互斥导致堆叠。下一站在 design_system.variant_defaults 与 visual_recipe 预先写死：.ss-tool>*{min-width:0} + html[data-state] 排他显示规则。 — why: 本项目首页首屏 render 曾因此报 5 项 blocking（裁切、状态重叠、手机结果滚出首屏），修复全部靠这两条 CSS 规则。 (from run_3c07d593-19f-design)
