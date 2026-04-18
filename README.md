# DevLog 个人博客与知识库项目说明

这是一个基于 `HTML5 + CSS3 + 原生 JavaScript` 的双页面项目，目标是提供轻量、可离线、可持续扩展的个人博客与知识管理能力。

## 功能概览

1. 博客模块
- 文章列表、分页、分类筛选、标签筛选、关键词搜索。
- 文章详情弹窗、收藏功能、仅收藏筛选、收藏侧栏快捷列表、深浅色模式。

2. 知识库模块
- 知识条目 CRUD（创建、读取、更新、删除）。
- 分类、标签、状态、进度、收藏联合筛选。
- 侧栏收藏条目快捷列表与快速取消收藏。
- 学习成果记录（日期、时长、类型、总结）CRUD。
- 学习统计仪表盘（总体进度、分类分布、最近 7 天学习时长）。
- 富文本稳定模式（加粗/斜体/链接/列表/代码块/清除格式、纯文本代码粘贴、字数统计与块类型提示）。

3. 工程能力
- 本地存储（`localStorage`）+ schema migration。
- 富文本内容白名单清洗（防止危险脚本注入）。
- 移动端适配与无障碍增强（`aria-*`、键盘 ESC 等）。

## 🚀 快速启动

1. 解压后进入项目目录：

```bash
cd blog-1125
```

2. 直接用浏览器打开以下页面之一：
- 博客页：`index.html`
- 知识库页：`knowledge.html`

3. 每次新一轮 QA 前，先清除 `localStorage`（避免上次测试痕迹影响结果）：
- 打开页面后按 `F12` 打开开发者工具。
- 切到 `Application/Storage`（Safari 为 `Storage`）面板。
- 选择当前站点的 `Local Storage` 并执行 `Clear`/`Delete All`。

4. 推荐验证顺序：
- 先在知识库新建条目并保存。
- 添加学习记录并观察仪表盘变化。
- 回到博客页面测试搜索、标签筛选、收藏和分页。

5. QA 提示：
- 当前版本所有按钮已在 `Chrome`、`Microsoft Edge`、`Safari` 浏览器完成验证并通过。

## 目录结构

```text
blog-1125/
├── index.html                         # 博客页面入口
├── knowledge.html                     # 知识库页面入口
├── README.md
├── SELF_TEST_REPORT.md
├── IMPLEMENTATION_PROCESS.md
├── scripts/
│   ├── app.js                         # 主题、导航与移动端侧栏控制
│   ├── blog.js                        # 博客筛选、分页、收藏、弹窗
│   ├── knowledge.js                   # 知识条目、学习记录、统计图表
│   └── utils/
│       ├── storage.js                 # 存储、归一化、迁移、数据读写
│       └── sanitize.js                # HTML 清洗与文本提取
└── styles/
    ├── core.css                       # 基础变量、reset、通用工具类
    ├── layout.css                     # 全局布局
    ├── components.css                 # 组件样式
    ├── theme.css                      # 主题变量
    └── pages/
        ├── blog.css                   # 博客页样式
        └── knowledge.css              # 知识库页样式
```

## 数据模型

### BlogPost

- `id: string`
- `title: string`
- `excerpt: string`
- `content: string`（HTML）
- `category: string`
- `tags: string[]`
- `date: ISO string`
- `readTime: number`
- `isFavorite: boolean`

### KnowledgeItem

- `id: string`
- `title: string`
- `content: string`（清洗后 HTML）
- `category: string`
- `tags: string[]`
- `status: "todo" | "doing" | "done"`
- `progress: number`（0-100）
- `isFavorite: boolean`
- `createdAt: ISO string`
- `updatedAt: ISO string`

### LearningRecord

- `id: string`
- `knowledgeId: string`
- `date: ISO string`
- `summary: string`
- `noteType: "text" | "outline" | "code"`
- `durationMin: number`
- `createdAt: ISO string`

## 关键业务规则

1. 状态与进度联动规则
- `status = done` 时，`progress` 强制为 `100`。
- `status = todo` 时，`progress` 强制为 `0`。
- `status = doing` 时，`progress` 允许 1-99 区间。

2. 学习时长统计口径
- 最近 7 天统计基于“本地日期”聚合 `LearningRecord.durationMin`。
- 图表宽度根据容器自适应，避免视觉偏差。

3. 安全策略
- 富文本在保存与渲染环节均进行白名单清洗，过滤危险标签与属性。
- 图片仅允许 `http/https` URL，拒绝 `javascript:` 和 `data:` 协议。

## 手工验收清单

1. 新建一个知识条目并连续保存 3 次，不会重复新增。
2. 将状态改为已完成后，进度会自动变为 100%。
3. 添加 2 条当天学习记录后，最近 7 天图表当天点位上升。
4. 删除知识条目后，其关联学习记录会一起删除。
5. 博客支持标题/摘要/正文/标签搜索。
6. 博客支持分类与标签联合筛选，并能正确分页。
7. 主题切换在博客页和知识库页均生效。
8. 移动端可打开知识库侧栏并完成核心操作。
9. 博客侧栏“仅看收藏文章”勾选后，主列表仅显示收藏文章。
10. 博客侧栏“收藏文章”列表支持打开详情与快速取消收藏。
11. 知识库侧栏“收藏条目”列表支持快速跳转与快速取消收藏。
12. 富文本支持快捷键 `Ctrl/Cmd + B/I/K`。
13. 代码块内支持 `Tab` 缩进，`Esc` 或 `Ctrl/Cmd + Enter` 可退出代码块。
14. 粘贴富文本内容后会自动清洗危险标签与属性，代码块内粘贴按纯文本处理。
15. 点击知识库“+ 新建条目”后应立即进入编辑态（编辑区显示、空态隐藏）。

## 编辑器稳定模式说明

1. 支持功能
- 行内格式：加粗、斜体、链接、取消链接、清除格式。
- 块级格式：无序列表、有序列表、代码块（插入与退出）。
- 状态信息：字数统计、当前块类型提示。

2. 快捷键
- `Ctrl/Cmd + B`：加粗
- `Ctrl/Cmd + I`：斜体
- `Ctrl/Cmd + K`：插入链接
- `Esc`：退出代码块
- `Ctrl/Cmd + Enter`：退出代码块
- `Tab`：代码块内缩进 4 空格

3. 已知不支持能力
- 不支持图片 URL 插入。
- 不支持下划线、删除线、分割线、撤销重做等高风险命令。
- 不支持复杂富文本嵌套排版（优先保证输入稳定性）。

## 脚本命名说明

- 知识库脚本统一为 `scripts/knowledge.js` 单文件入口。

## 兼容性与限制

- 运行环境优先现代浏览器（Chrome / Edge / Safari / Firefox 最新版）。
- 持久化使用 `localStorage`，不包含服务端同步。
- 富文本编辑采用 `Quill` 轻量富文本方案，满足本地离线与基础格式需求。
