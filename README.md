# 实习僧投递助手（shixiseng-helper）

一个仿照 [Ocyss/boss-helper](https://github.com/Ocyss/boss-helper) 思路实现的实习僧求职效率浏览器扩展。它会读取实习僧职位列表与职位详情，按关键词、城市、学历、薪资、实习天数等条件筛选职位，并支持批量投递、自动投递与自动翻页。

![icon](public/icon/128.png)

## 预览

| 职位列表 | 设置面板 | 在线更新 |
| --- | --- | --- |
| ![职位列表](docs/preview-jobs.png) | ![设置面板](docs/preview-settings.png) | ![在线更新](docs/preview-update.png) |

## 功能特性

- 职位列表自动识别：打开实习僧职位列表页后，自动扫描当前页职位卡片，切换分页或筛选条件后自动刷新。
- 全站职位搜索：在插件搜索框输入关键词后按回车或点击搜索按钮，直接打开实习僧职位列表搜索结果并自动扫描。
- 站点搜索同步：在实习僧顶部重新搜索后，插件搜索框自动跟随当前关键词，职位列表同步刷新；站点搜索结果不会被本地关键词重复过滤。
- 详情数据补全：列表页标题受 PUA 反爬字体影响时，自动调用职位详情接口获取可读职位名、公司、薪资、学历、每周天数、实习月数、职位描述等完整信息。
- 多条件筛选：包含关键词、排除关键词、城市、学历、最低日薪、每周最少天数、最少实习月数、跳过已投递。
- 智能匹配度：按关键词在标题、标签、职位描述与个人简历摘要中的命中情况计算 0–100 匹配分，可设置最低匹配分。
- 批量投递：勾选多个可投职位后一键投递，支持设置投递间隔与单次最多投递数量。
- 自动投递：当前页职位加载完成后自动投递符合筛选条件的职位；关闭「自动」开关会立即停止当前自动投递任务。
- 自动翻页：本轮投递完成后自动点击下一页，继续扫描与投递。
- 简历选择：读取当前账号下可投递的简历，可选择优先使用的简历。
- 运行日志：记录扫描、筛选、投递成功/失败/跳过等过程，支持复制和清空。
- 独立 UI：使用 Shadow DOM 隔离样式，不污染实习僧页面；右下角悬浮按钮打开面板。
- 本地配置：所有设置与详情缓存保存在浏览器 localStorage，不上传服务器。
- 在线更新：面板顶部下载按钮检查 GitHub Release，有新版本时显示更新说明并直接下载对应 Chrome/Edge 安装包。
- 商店多语言：内置 `_locales/zh_CN` 与 `_locales/en` 语言文件，Edge 商店清单可添加中文(简体)与英语(美国)两种语言。

## 与 boss-helper 的差异

- 保留 boss-helper 的内容脚本注入主世界脚本、Vue 面板与批量投递工作流架构。
- 为降低安装体积和构建复杂度，本项目使用 Vue 3 + 原生 CSS，没有引入 Nuxt UI 与 Tailwind。
- API 请求由页面主世界直接发起，依赖浏览器自动携带实习僧 Cookie，不需要 background 转发。
- 针对实习僧列表页字体混淆做了详情接口补全。

## 安装

### 从源码构建

~~~bash
npm install
npm run build
~~~

构建产物在 .output/chrome-mv3。

Edge 版本使用 npm run build:edge 构建，产物在 .output/edge-mv3；也可用 npx wxt zip -b edge 打包。

### 加载到 Chrome / Edge

1. 打开 chrome://extensions（Edge 为 edge://extensions）。
2. 打开右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择项目下的 .output/chrome-mv3 目录。
4. 打开 [实习僧职位列表](https://www.shixiseng.com/interns)，页面右下角会出现「僧」悬浮按钮。

### 开发模式

~~~bash
npm run dev
~~~

WXT 会自动启动开发浏览器并热更新。

## 使用步骤

1. 登录实习僧账号，完善在线简历。
2. 打开职位列表页，插件自动扫描当前页职位并补全详情。
3. 在「设置」中读取可用简历，选择投递简历，配置到岗时间、实习时长、每周天数、投递间隔等参数。
4. 在「职位」页用筛选标签与搜索框找到目标职位：
   - 单个投递：点击职位卡片右侧「投递」。
   - 批量投递：勾选多个职位，点击「投递所选」。
   - 自动投递：打开「自动」开关，插件会自动投递当前页符合筛选条件的职位；关闭开关会立即停止当前自动投递。
5. 在「日志」页查看每一步结果；投递结果也会以 toast 形式提示。

## 筛选配置说明

| 配置 | 说明 |
| --- | --- |
| 包含关键词 | 空格、逗号、斜杠分隔，命中任意一个即可 |
| 排除关键词 | 命中任意一个直接跳过 |
| 城市 | 例如 北京 上海 远程，按城市文本包含匹配 |
| 学历 | 例如 本科 硕士 |
| 最低日薪 | 按职位日薪平均值过滤，单位：元/天 |
| 每周最少天数 | 职位要求每周到岗天数下限 |
| 最少实习月数 | 职位要求实习月数下限 |
| 跳过已投递 | 详情接口返回 delivered=1 时跳过 |
| 最低匹配分 | 仅在启用智能匹配后生效，0 表示不限制 |

## 技术架构

~~~text
src/
├─ entrypoints/
│  ├─ background.ts      # 扩展图标点击 → 通知内容脚本切换面板
│  ├─ content.ts         # ISOLATED 内容脚本，注入主世界脚本
│  └─ shixiseng.ts       # 主世界入口，创建 Shadow DOM 并挂载 Vue
├─ components/
│  ├─ App.vue            # 面板外壳、tabs、toast
│  ├─ JobsView.vue       # 职位列表、筛选、批量投递
│  ├─ JobCard.vue        # 职位卡片
│  ├─ JobDetail.vue      # 职位详情弹层
│  ├─ UpdateDialog.vue   # 在线更新弹窗
│  ├─ SettingsView.vue   # 简历、投递参数、筛选、智能匹配
│  ├─ LogsView.vue       # 统计与运行日志
│  └─ SvgIcon.vue        # 内置 SVG 图标
├─ composables/
│  └─ useHelper.ts       # 状态、扫描、详情缓存、筛选、投递引擎
├─ utils/
│  ├─ api.ts             # 实习僧 API 封装
│  ├─ config.ts          # localStorage 配置
│  └─ format.ts          # 文本清理、薪资解析、匹配打分
├─ types.ts
└─ assets/main.css       # Shadow DOM 内的完整样式
~~~

### 使用的实习僧接口

| 接口 | 用途 |
| --- | --- |
| GET https://apigateway-frontend.shixiseng.com/api/interns/v3.0/interns/info/wxz?uuid=... | 获取职位详情 |
| GET https://www.shixiseng.com/proxy-prefix/new-deliver-api-host/api/deliver/v3.0/deliver/options?inuuid=... | 获取可投简历、到岗时间、实习时长等投递选项 |
| POST https://www.shixiseng.com/proxy-prefix/new-deliver-api-host/api/deliver/v3.0/deliver | 提交投递 |

投递接口使用站点同源代理地址，请求由 XMLHttpRequest 发起并设置 withCredentials = true，由浏览器自动携带实习僧登录 Cookie；投递参数名为 inuuid。

## 常见问题

Q：列表页职位标题显示成方块或乱码？
A：实习僧列表页使用 PUA 反爬字体，插件会在后台请求详情接口并用可读职位名覆盖显示。等详情加载完成后即可正常查看。

Q：提示「请先登录实习僧账号」？
A：先在实习僧网页完成登录，刷新职位页后再试。登录态失效时，投递会立即中止，避免连续失败。

Q：为什么有些职位显示「不可投递」？
A：详情接口返回 can_deliver=false、职位已下线、缺少可投简历，或当前账号未完善在线简历，都会导致不可投递；卡片上会显示原因。

Q：自动投递会不会重复投递？
A：同一页面本轮只执行一次；已投递职位会显示「已投递」并跳过。重新扫描同一页不会重复投递已经成功的职位。

## 开发命令

~~~bash
npm run dev          # 开发模式（Chrome）
npm run dev:edge     # 开发模式（Edge）
npm run dev:firefox  # 开发模式（Firefox MV3）
npm run check        # vue-tsc 类型检查
npm run build        # 构建 Chrome MV3
npm run zip          # 打包 zip
~~~

## 更新记录

- 0.2.5：修复站点搜索关键词与职位标题存在空格/分词差异时，插件把站点结果再次按原词过滤导致空列表的问题；站点搜索时直接展示站点返回的职位。
- 0.2.4：修复在实习僧站点顶部重新搜索后，插件搜索框仍保留旧关键词、岗位列表被旧关键词过滤为空的问题；搜索框与职位列表现在跟随站点搜索自动同步。
- 0.2.3：修复自动投递运行中关闭「自动」开关后任务继续执行的问题；关闭开关会立即停止自动投递，并取消待执行的自动翻页。
- 0.2.2：manifest 增加 `_locales/zh_CN`、`_locales/en` 与 `default_locale: zh_CN`，Edge 商店可识别并添加中文(简体)清单。
- 0.2.1：在线更新检查改用 GitHub raw 版本清单，避免 GitHub API 限流导致检查失败。
- 0.2.0：新增在线更新检查与更新弹窗，支持从 GitHub Release 下载 Chrome/Edge 安装包。
- 0.1.3：新增插件内全站职位搜索，首页输入关键词即可打开职位列表并自动扫描；优化非职位列表页的空状态提示。
- 0.1.2：修复投递接口参数名与同源代理地址，读取简历与真实投递链路验证通过；版本号改为从 package.json 注入。
- 0.1.1：图标生成脚本改为跨平台字体解析。
- 0.1.0：首个版本，包含职位扫描、筛选、批量投递、自动投递与日志。

## 说明

本项目用于个人求职效率提升。使用前请确认自己的实习僧账号与简历状态，投递行为由使用者自行负责。

## License

MIT
