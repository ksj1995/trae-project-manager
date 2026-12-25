# 更新日志

本文档记录扩展的重要变更，格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [0.1.6] - 2026-12-25

### 变更 / Changed

- 允许删除非空分组：新增谨慎确认提示，确认后移除该分组、全部子分组及其下所有项目记录（不删除磁盘真实文件），并同步清理颜色与空分组记录。
- Allow deleting non-empty groups with an explicit warning modal; projects and subgroups are removed from the list only, never from disk.
- 更新扩展商店简介文案；缩小 README 界面预览图尺寸，减少商店详情页空间占用。
- Updated marketplace description and reduced README preview image display sizes.

## [0.1.5] - 2026-12-25

### 新增 / Added

- 新增「在当前窗口打开」右键菜单项，与默认的新窗口打开区分。
- Added "在当前窗口打开" (Open in Current Window) context menu item.
- 新增「导出数据备份」「导入数据备份」：备份原始 `projects.json` 与 `meta.json`，导入前自动备份旧数据并按路径去重合并。
- Added backup export and deduplicating merge import (with automatic pre-import backup).

### 变更 / Changed

- 点击 `+` 提供「新建分组」「添加已有文件夹」入口；支持右键占位行直接新建分组或添加项目；独立分组支持 `/` 多级名称。
- Removed "新建项目文件夹" so adding projects never creates directories on disk.
- `+` menu now offers creating a group or adding an existing folder; top-level group names may use `/` for nesting.

### 修复 / Fixed

- `projects.json` / `meta.json` 解析损坏时暂停写入防止覆盖原数据并提示修复；外部修改数据文件后自动同步。
- 自动识别磁盘目录已不存在的项目（警告图标与提示），点击可直接从列表移除；移除前始终重新读取最新数据。
- 修复右键菜单「在当前窗口打开」参数解析及在已有工作区窗口中错误新开窗口的问题（使用 `forceNewWindow` / `forceReuseWindow`）。
- Hardened JSON corruption protection, external edit sync, missing-folder detection and window open options.

## [0.1.3] - 2026-12-24

### 变更 / Changed

- 插件市场显示名更名为 `项目分组(Project Group)`，左侧活动栏标题与界面提示同步更新。
- Renamed marketplace display name to `项目分组(Project Group)` and updated activity bar title and UI labels accordingly.

## [0.1.2] - 2026-12-23

### 新增 / Added

- README 与插件市场“细节”页新增完整中英文双语说明，支持顶部快速跳转。
- Full bilingual (Chinese & English) README with preview screenshots on GitHub and marketplace listings.

## [0.1.1] - 2026-12-23

### 新增

- 在 README 与插件市场“细节”页新增三张真实运行界面截图预览（多级分组总览、右键菜单、移动分组）。
- 正式上架到 Open VSX 扩展市场与 VS Code Marketplace（发布者 `ksj1995`）。

## [0.1.0] - 2026-12-23

### 新增

- 中文项目别名与多级分组管理，不改动原始项目目录。
- 支持新建目录、选择已有目录、添加当前工作区三种添加方式。
- 支持拖拽项目到分组或其他项目以调整分组。
- 支持分组与项目的 12 色预设及自定义十六进制颜色。
- 支持分组与项目的重命名、移动分组、展开/折叠全部、刷新和打开系统资源管理器位置。
- 支持直接打开并批量编辑本地 `projects.json` 数据文件。
