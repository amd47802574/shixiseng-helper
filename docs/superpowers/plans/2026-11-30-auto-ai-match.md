# 自动 AI 匹配实施计划

> **执行方式：** 实施者先用 TDD 编写可验证测试，再实现并复验。

**目标：** 加入自动按需 AI 匹配、扩展本地结果缓存和自定义评分规则。

**架构：** 独立 cache utility 建立稳定输入 hash 与并发请求去重；content 层管理自动调度；background broker 读取规则和供应商设置并在缓存未命中时调用模型。

**技术栈：** TypeScript、Vue 3、WebExtension `browser.storage.local`、Node `node:test`。

**Spec：** docs/superpowers/specs/2026-11-30-auto-ai-match-design.md

## 全局约束
- 仅当现有 AI 语义匹配开关启用时自动请求。
- 缓存上限为 500 条；cache key 包含岗位、简历、Base URL、模型、提示词版本和用户规则。
- API Key、简历与岗位原文不写入模型结果缓存；所有文本请求仅在 AI 开关启用时发出。
- 保持本地关键词评分失败回退、Edge 加载路径不变。

## Review focus
- 同岗位详情扫描重复触发 — in-flight dedupe，测试并发触发只调用一次。
- 内容/简历/配置变化但读取旧缓存 — cache-key 分量变化分别测覆盖。
- 500 条硬上限和最旧淘汰 — 测试边界与保留最新值。
- 缓存或同步 storage 故障不能中断职位扫描 — 测试错误回退。
- 用户关闭开关或跨页后旧请求回写 — 检查开关、current job 身份后再应用结果。

---

### Task 1: Cache utility and rule-aware client
Files: `src/utils/aiMatchCache.ts`, `src/utils/aiProvider.ts`, `tests/ai-cache.test.mjs`, `tests/ai-provider.test.mjs`.
Interfaces: `matchCacheKey(parts: string[]): Promise<string>`; `createMatchCache(get,set,maxEntries=500)` returns `(key,compute,force?)`; `assessMatch(config,resume,job,fetcher?,customRule?)`. Write tests first for stable input hashes, in-flight dedupe, cache-hit zero recomputation, forced refresh, failed compute retry, cap eviction, and custom prompt injection; run red; implement; rerun tests.

### Task 2: Persist preference and automate lifecycle
Files: `src/types.ts`, `src/utils/config.ts`, `src/entrypoints/background.ts`, `src/composables/useHelper.ts`, `src/entrypoints/content.ts`, `tests/config-ai-migration.test.mjs`, `tests/ai-bridge.test.mjs`.
Add `match.customRule:string`, legacy default and merge behavior. Add separate rule save/load operations and extension cache clear on provider removal. Automatically schedule match after detail hydration; permit max 2 concurrent jobs; skip repeat key; send result through content/background runtime message; guard by page config, AI toggle, current job and key before updating. Keep explicit detail retry button. Test cache lifecycle and not-enabled gating.

### Task 3: Settings, result persistence and details
Files: `src/entrypoints/options/index.html`, `src/entrypoints/options/main.ts`, `src/components/SettingsView.vue`, `src/components/JobDetail.vue`, `src/types.ts`.
Add labeled custom scoring textarea in extension options page and save independently; show auto analyzing/cached/error status and saved score/reason in JobDetail. Persist compact results in extension local cache, never put key/resume in cache. Keep manual AI retry. Run typecheck/tests.

### Task 4: Docs/version/build
Update README for auto runs, cache invalidation, local cache clearing and custom rules; bump minor version; run all tests, `npm run check`, and `npm run build:edge`; verify Edge manifest/path unchanged and review diff.
