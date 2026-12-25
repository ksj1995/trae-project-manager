# 项目分组(Project Group)

给项目起中文名、按多级中文分组整理，一键在新窗口打开。**只记录路径，不移动也不修改原目录。**

Give your folders memorable Chinese (or custom) names, organize them into multi-level groups, and open them in a new window with one click. **Only paths are recorded — your original folders are never moved or modified.**

**[中文说明](#中文说明) | [English Guide](#english-guide)**

适用于 **VS Code**、**Trae** 等兼容 Open VSX / VS Code 扩展格式的编辑器。

Works with **VS Code**, **Trae**, and other editors compatible with VS Code extensions (`.vsix`).

---

## 中文说明

### 界面预览

#### 多级中文分组与彩色文件夹

给项目起中文名，按任意层级中文分组整理，支持 12 色预设与自定义颜色；项目后显示原始目录名，不改动磁盘目录结构。

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/tree-groups.png" alt="多级中文分组与彩色文件夹" width="360">

#### 右键快捷操作

项目支持重命名、移动分组、设置颜色和从列表移除（只移除列表记录，绝不删除磁盘文件），也可通过右侧悬浮按钮一键打开。

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/context-menu.png" alt="项目右键操作菜单" width="360">

#### 移动到多级分组

随时把项目归入已有分组，或现场输入 `一级/二级` 新建多级分组。

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/move-group.png" alt="移动到多级分组列表" width="560">

### 功能亮点

- **中文别名**：给英文目录起好记的中文名，点击即可打开项目。
- **多级分组**：支持 `公司项目/PC端`、`个人项目/工具` 等任意层级，也可单独新建空分组。
- **拖拽归类**：把项目拖到分组上，或拖到另一个项目上即可归入同一分组。
- **彩色文件夹**：12 种预设色 + 自定义 `#RRGGBB` 颜色，项目与分组都可标色。
- **灵活添加**：新建分组或选择磁盘已有目录（不创建磁盘目录）。
- **批量编辑**：数据保存在本地 JSON 文件中，可直接打开修改、备份或手动迁移。
- **纯本地运行**：不上传任何项目路径或名称，无遥测、无外部服务依赖。

### 安装

#### VS Code

在扩展面板搜索 `项目分组` 或扩展 ID `ksj1995.trae-project-manager`，点击安装。也可访问市场页面：[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=ksj1995.trae-project-manager)。

命令行安装：

```bash
code --install-extension ksj1995.trae-project-manager
```

#### Trae

Trae 扩展面板底层接入 Open VSX。可在扩展面板搜索 `项目分组`；若商店搜索暂未收录，也可直接从 Open VSX 或 GitHub Release 下载 VSIX 安装。

Open VSX 页面：[https://open-vsx.org/extension/ksj1995/trae-project-manager](https://open-vsx.org/extension/ksj1995/trae-project-manager)

#### 其他兼容编辑器 / 本地 VSIX 安装

从 [GitHub Releases](https://github.com/ksj1995/trae-project-manager/releases) 下载最新 `.vsix`，在编辑器扩展面板点击右上角 `···` → **从 VSIX 安装**（或按 `Ctrl+Shift+P` 执行 `Extensions: Install from VSIX...`）。在 Cursor 等编辑器中也可尝试用 `@id:ksj1995.trae-project-manager` 精确搜索。

### 使用方法

1. 安装后点击左侧活动栏的 **项目分组** 图标（文件夹图标）。
2. 点击视图顶部的 `+`：
   - **新建分组**：创建独立分组（可用 `/` 建多级，不创建磁盘目录）；
   - **添加已有文件夹**：浏览选择本地已有目录；
   - **添加当前打开的项目**：把当前工作区文件夹加入列表。
3. 添加时输入中文显示名称，并选择分组（或选择“新建分组”）。

### 右键菜单

| 目标 | 操作 |
| --- | --- |
| 占位行（无分组时） | 添加项目、新建分组 |
| 分组 | 添加项目、新建分组（子分组）、重命名、设置颜色、删除分组 |
| 项目 | 打开项目（新窗口）、在当前窗口打开、在资源管理器中显示、重命名、移动分组、设置颜色、从列表移除 |

> “从列表移除”和“删除分组”只会清理扩展列表记录，**永远不会删除磁盘上的真实文件**。删除非空分组前会弹出谨慎操作提示，确认后移除该分组、所有子分组及其中全部项目记录。若磁盘目录已不存在，项目会标注“目录不存在”，点击后可选择从列表移除。

### 数据备份与批量编辑

点击视图右上角 `···` 可执行 **导出数据备份** / **导入数据备份**（自动同时备份或恢复 `projects.json` 与 `meta.json`）。导入会先自动把当前数据备份到扩展存储目录 `backups/` 下，再按路径去重合并，重复导入不会产生重复项目。

外部直接修改 `projects.json` 后扩展会自动同步到列表。若 JSON 内容损坏，扩展会暂停写入以保护原数据并提示打开文件修复，修好后点 **刷新** 恢复。

点击 `···` → **打开数据文件（批量编辑）** 可直接编辑 `projects.json` 数组，保存后扩展会自动同步到列表（也可点击顶部的 **刷新** 按钮立即刷新）：

```json
[
  {
    "id": "unique-id-1",
    "name": "公司官网后台",
    "path": "D:\\work\\admin-web",
    "group": "公司项目/PC端"
  }
]
```

字段说明：

- `id`：唯一字符串，项目的颜色等配置按 `id` 关联，请勿重复。
- `name`：界面显示的中文名称。
- `path`：本地文件夹绝对路径。
- `group`：分组路径，用 `/` 分隔层级；留空会归入 `未分组`。

分组颜色与空分组记录保存在扩展存储目录的 `meta.json` 中，一般通过界面操作即可，无需手动编辑。

### 常见问题

- **移除列表会删代码吗？** 不会，只移除列表项，不动磁盘文件。
- **重命名分组会改文件夹名吗？** 不会，只改分组标签，并同步更新组内项目的分组归属。
- **换电脑怎么迁移？** 使用“打开数据文件”找到 `projects.json` 复制到新机器对应位置，再按需修改其中的路径；或直接通过 JSON 批量整理。

### 本地开发

要求 Node.js 22 或更高版本。

```bash
npm ci
npm run check
npm run package
```

- `npm run check`：TypeScript 类型检查（不输出文件）。
- `npm run package`：编译并生成 `trae-project-manager-<version>.vsix`。

在 VS Code 中按 `F5` 可启动扩展开发宿主调试。

---

## English Guide

### Preview

#### Multi-level Groups & Colored Folders

Give projects memorable aliases, organize them into nested groups at any depth, and color-code both groups and projects with 12 presets or custom hex colors. Each item still shows its original folder name and your files stay untouched.

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/tree-groups.png" alt="Multi-level groups and colored folders" width="360">

#### Context Menu Actions

Rename projects, move them between groups, assign colors, or remove them from the list (list-only — your files on disk are never deleted). Use the inline action icons to open a project right away.

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/context-menu.png" alt="Project context menu" width="360">

#### Move to Multi-level Groups

Move a project into any existing group or type a `Parent/Child` path on the spot to create a new nested group.

<img src="https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/move-group.png" alt="Move to multi-level groups" width="560">

### Features

- **Custom aliases (Chinese or any language)**: Display friendly names for cryptic directory names and click to open.
- **Multi-level groups**: Arbitrary nested groups such as `Work/Frontend` or `Personal/Tools`, plus standalone empty groups.
- **Drag & drop**: Drag a project onto a group, or onto another project to join its group.
- **Colored folders**: 12 preset colors plus custom `#RRGGBB` values for both groups and individual projects.
- **Flexible adding**: Create a group or pick an existing folder (never creates folders on disk).
- **Batch editing via JSON**: All entries live in a local JSON file that you can edit, back up, or migrate directly.
- **100% local & private**: Never uploads project names or paths; zero telemetry and zero external service calls.

### Installation

#### VS Code

Search `项目分组` or the extension ID `ksj1995.trae-project-manager` in the Extensions view, or visit the [Visual Studio Marketplace page](https://marketplace.visualstudio.com/items?itemName=ksj1995.trae-project-manager).

Command line:

```bash
code --install-extension ksj1995.trae-project-manager
```

#### Trae

Trae uses Open VSX as its download source. Search `项目分组` in the Extensions view. If store search has not indexed it yet, install from Open VSX or download the VSIX from GitHub Releases.

Open VSX listing: [https://open-vsx.org/extension/ksj1995/trae-project-manager](https://open-vsx.org/extension/ksj1995/trae-project-manager)

#### Other Compatible Editors / Manual VSIX Install

Download the latest `.vsix` from [GitHub Releases](https://github.com/ksj1995/trae-project-manager/releases) and open the Extensions view → `···` menu → **Install from VSIX...** (or run `Extensions: Install from VSIX...` from `Ctrl+Shift+P`). In editors such as Cursor, you can also try exact-ID search with `@id:ksj1995.trae-project-manager`.

### Usage

1. Click the **项目分组** folder icon in the Activity Bar after installation.
2. Click the `+` icon at the top of the view to:
   - **Create a group**: create an independent group (use `/` for nesting; no folder on disk is created);
   - **Add an existing folder**: browse and pick a folder from your disk;
   - **Add the current workspace**: add the currently opened workspace folder.
3. Enter a display alias and pick a group (or choose to create a new group).

### Context Menu

| Target | Actions |
| --- | --- |
| Placeholder row (no groups) | Add project, create group |
| Group | Add project, create group (subgroup), rename, set color, delete group (projects and subgroups included) |
| Project | Open in new window, open in current window, reveal in OS file manager, rename, move group, set color, remove from list |

> **Remove from list** and **Delete group** only clean up the extension's own records. **They never delete real files on your disk.** Deleting a non-empty group asks for explicit confirmation and removes its projects and subgroups from the list. Missing folders are flagged with a warning icon and can be removed directly from the list.

Use **导出数据备份 / 导入数据备份** in the `···` menu to back up or merge `projects.json` together with `meta.json`. Imports automatically snapshot existing data into `backups/` first and merge by path without duplicates.

### Batch Editing via JSON

Click `···` at the top-right of the view → **打开数据文件（批量编辑） / Open Data File** to edit the `projects.json` array directly. Save the file and click **Refresh** at the top of the view to apply:

```json
[
  {
    "id": "unique-id-1",
    "name": "Company Admin Portal",
    "path": "D:\\work\\admin-web",
    "group": "Work/Frontend"
  }
]
```

Fields:

- `id`: Unique string. Per-project settings such as color are keyed by `id`, so do not duplicate it.
- `name`: Display name shown in the sidebar.
- `path`: Absolute path to the local folder.
- `group`: Slash-separated group path (e.g. `Work/Frontend`); leave empty to place the item under the default `未分组` group.

Group colors and custom empty groups are stored in `meta.json` inside the extension's storage folder. Managing them through the UI is recommended.

### FAQ

- **Does removing a project delete my code?** No. It only removes the entry from the list and never touches files on disk.
- **Does renaming a group rename my folder?** No. It only renames the group label and updates the group field of its projects.
- **How do I migrate to a new computer?** Use the open-data-file action to locate `projects.json`, copy it to the corresponding storage folder on your new machine, and adjust paths as needed — or edit it in bulk as JSON.

### Development

Requires Node.js 22 or newer.

```bash
npm ci
npm run check
npm run package
```

- `npm run check`: run TypeScript type checking without emitting files.
- `npm run package`: compile and build `trae-project-manager-<version>.vsix`.

Press `F5` in VS Code to launch an Extension Development Host for debugging.

---

## 开源许可 / License

[MIT](LICENSE) © ksj1995
