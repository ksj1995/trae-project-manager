# 项目管理器·中文分组

给项目起中文名、按多级中文分组整理，一键在新窗口打开。**只记录路径，不移动也不修改原目录。**

适用于 **VS Code** 与 **Trae**（以及兼容 Open VSX 的编辑器）。

## 界面预览

### 多级中文分组与彩色文件夹

给项目起中文名，按任意层级中文分组整理，支持 12 色预设与自定义颜色；项目后显示原始目录名，不改动磁盘目录结构。

![多级中文分组与彩色文件夹](https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/tree-groups.png)

### 右键快捷操作

项目支持重命名、移动分组、设置颜色和从列表移除（只移除列表记录，绝不删除磁盘文件），也可通过右侧悬浮按钮一键打开。

![项目右键操作菜单](https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/context-menu.png)

### 移动到多级分组

随时把项目归入已有分组，或现场输入 `一级/二级` 新建多级分组。

![移动到多级分组列表](https://raw.githubusercontent.com/ksj1995/trae-project-manager/main/images/move-group.png)

## 功能亮点

- **中文别名**：给英文目录起好记的中文名，点击即可打开项目。
- **多级分组**：支持 `公司项目/PC端`、`个人项目/工具` 等任意层级，也可单独新建空分组。
- **拖拽归类**：把项目拖到分组上，或拖到另一个项目上即可归入同一分组。
- **彩色文件夹**：12 种预设色 + 自定义 `#RRGGBB` 颜色，项目与分组都可标色。
- **灵活添加**：新建真实项目目录、选择磁盘已有目录，或添加当前打开的工作区。
- **批量编辑**：数据保存在本地 JSON 文件中，可直接打开修改、备份或手动迁移。
- **纯本地运行**：不上传任何项目路径或名称，无遥测、无外部服务依赖。

## 安装

### VS Code

在扩展面板搜索 `项目管理器` 或扩展 ID `ksj1995.trae-project-manager`，点击安装。也可访问市场页面：[Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=ksj1995.trae-project-manager)。

命令行安装：

```bash
code --install-extension ksj1995.trae-project-manager
```

### Trae

Trae 的 IDE 扩展面板使用 Open VSX 作为扩展源，直接在 Trae 扩展市场搜索 **`项目管理器`** 即可找到。Open VSX 页面：[https://open-vsx.org/extension/ksj1995/trae-project-manager](https://open-vsx.org/extension/ksj1995/trae-project-manager)。

也可通过本地 VSIX 安装：到 [GitHub Releases](https://github.com/ksj1995/trae-project-manager/releases) 下载最新 `.vsix`，在 Trae 扩展面板点击右上角 `···` → **从 VSIX 安装**（或直接把 `.vsix` 拖进扩展面板）。

## 使用方法

1. 安装后点击左侧活动栏的 **项目管理器** 图标（文件夹图标）。
2. 点击视图顶部的 `+`：
   - **新建项目文件夹**：在磁盘上创建新目录并加入列表；
   - **添加已有文件夹**：浏览选择本地已有目录；
   - **添加当前打开的项目**：把当前工作区文件夹加入列表。
3. 添加时输入中文显示名称，并选择分组（或选择“新建分组”）。

### 右键菜单

| 目标 | 操作 |
| --- | --- |
| 分组 | 添加项目、新建子分组、重命名、设置颜色、删除空分组 |
| 项目 | 打开项目（新窗口）、在系统资源管理器中显示、重命名、移动分组、设置颜色、从列表移除 |

> “从列表移除”和“删除空分组”只会清理扩展列表记录，**永远不会删除磁盘上的真实文件**。

### 批量编辑数据

点击视图右上角 `···` → **打开数据文件（批量编辑）** 可直接编辑 `projects.json` 数组，保存后点击视图顶部的 **刷新** 按钮生效：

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

## 常见问题

- **移除列表会删代码吗？** 不会，只移除列表项，不动磁盘文件。
- **重命名分组会改文件夹名吗？** 不会，只改分组标签，并同步更新组内项目的分组归属。
- **换电脑怎么迁移？** 使用“打开数据文件”找到 `projects.json` 复制到新机器对应位置，再按需修改其中的路径；或直接通过 JSON 批量整理。

## 本地开发

要求 Node.js 22 或更高版本。

```bash
npm ci
npm run check
npm run package
```

- `npm run check`：TypeScript 类型检查（不输出文件）。
- `npm run package`：编译并生成 `trae-project-manager-<version>.vsix`。

在 VS Code 中按 `F5` 可启动扩展开发宿主调试。

## 开源许可

[MIT](LICENSE) © ksj1995
