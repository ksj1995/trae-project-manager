# 上架与发布指南

本扩展发布到以下渠道：

| 渠道 | 覆盖编辑器 | 工具 / 方式 |
| --- | --- | --- |
| GitHub Releases | 所有编辑器（手动导入 VSIX，含 Trae） | GitHub Actions 自动上传 `.vsix` |
| Open VSX (`open-vsx.org`) | Trae、VSCodium、Cursor 等 | `ovsx` |
| Visual Studio Marketplace | 官方 VS Code | `vsce` |

> 注意 Trae 两个版本的商店源不同：Trae 国际版 / VSCodium / Cursor 直接连 `https://open-vsx.org/vscode/gallery`；**Trae CN（国内版）运行时会将 `serviceUrl` 覆盖为官方镜像 `https://api.trae.com.cn/extensions/vscode/gallery`**（可在 `logs/.../sharedprocess.log` 的 `get extension gallery manifest` 中确认）。该镜像从 Open VSX 定期同步，Open VSX 显示新版后，Trae CN 商店可能要等几十分钟到几小时才搜到新版本和新名称；急用可从 GitHub Release 手动安装对应版本的 `.vsix`。

`package.json` 中的 `publisher` 已设为 `ksj1995`（与 GitHub 用户名一致）。Visual Studio Marketplace 上扩展 ID 为 `ksj1995.trae-project-manager`，Open VSX 上命名空间同为 `ksj1995`。

## 当前状态（2026-12-23 已完成首次上架配置）

以下一次性配置**已经全部完成**，日常发新版无需再做网页配置：

- Visual Studio Marketplace：`publisher` `ksj1995` 已创建；Trusted Publishing 策略 `Release workflow` 已创建并处于 **Active** 状态（绑定本仓库 `publish.yml`，无 Environment 限制）。
- Open VSX：命名空间 `ksj1995` 已创建并完成首次 `0.1.0` 发布；Eclipse Publisher Agreement 已签署。
- GitHub Actions：仓库 Secret `OVSX_PAT` 已写入（用于 Open VSX 发布）；仓库变量 `AUTO_PUBLISH_MARKETPLACES=true` 已设置（推送版本标签时自动发布到两个市场）。
- 注意：扩展在 VS Code Marketplace 首次通过网页上传后需经过微软安全扫描（状态 `Verifying`），扫描通过且搜索索引更新后公开详情页生效。

### 日常发新版（全自动）

1. 修改 `package.json` 的 `version` 并更新 `CHANGELOG.md`（或运行 `npm version <新版本> --no-git-tag-version`）。
2. 提交并推送 `main`，再创建并推送同名标签 `v<version>`（标签必须与 `package.json` 版本严格一致）：

```bash
git push origin main
git tag -a v0.1.1 -m "v0.1.1"
git push origin v0.1.1
```

3. `publish.yml` 会自动构建校验 VSIX，并同时执行：上传 GitHub Release、通过 OIDC 发布到 VS Code Marketplace、通过 `OVSX_PAT` 发布到 Open VSX（已存在的版本自动 `--skip-duplicate` 跳过）。

也可在 GitHub Actions 页面手动运行 **Publish** 工作流（`workflow_dispatch`），通过勾选框单独选择要发布的渠道。若不想推标签时自动发市场，把仓库变量 `AUTO_PUBLISH_MARKETPLACES` 改为 `false` 即可。

### 可选后续优化

- **Open VSX 去“未验证”标识 / 改用免 PAT 发布**：目前命名空间创建者是 contributor，扩展页 `verified` 为 `false`。到 [EclipseFdn/open-vsx.org Issues](https://github.com/EclipseFdn/open-vsx.org/issues) 申请认领 `ksj1995` 命名空间所有权后，即可在 Open VSX 后台为 `ksj1995.trae-project-manager` 配置 Trusted Publishing（Workflow 填 `publish.yml`），随后删除仓库 Secret `OVSX_PAT`，工作流会自动切换到 `--trusted-publishing`。

---

## 一、GitHub Release（无需额外配置）

工作流 `.github/workflows/publish.yml` 在推送版本标签时自动构建、校验 VSIX 并上传到 GitHub Release：

```bash
npm version 0.1.0 --no-git-tag-version   # 升级新版本时改成目标版本，并同步修改 CHANGELOG.md
git add package.json package-lock.json CHANGELOG.md
git commit -m "chore: release v0.1.0"
git tag v0.1.0
git push origin main --follow-tags
```

推送标签时默认只发 GitHub Release，不会自动请求插件市场权限，避免在未完成市场后台配置时报错。

若希望推送标签时同时上架两个插件市场：仓库 **Settings → Secrets and variables → Actions → Variables** 新建 `AUTO_PUBLISH_MARKETPLACES = true`（需先完成下文的各市场前置配置）。

也可在 GitHub **Actions → Publish → Run workflow** 手动运行，自由勾选是否发布 VS Code Marketplace、Open VSX 和 GitHub Release。手动运行或重跑工作流时加 `--skip-duplicate`，已存在的版本会自动跳过。

---

## 二、Open VSX（Trae 扩展市场）

### 首次上架（一次性网页操作）

1. 注册 / 登录 [Eclipse 账号](https://accounts.eclipse.org/)。在 Eclipse 账号资料中填写 **GitHub Username**（`ksj1995`）。
2. 打开 <https://open-vsx.org>，用 GitHub 授权登录。
3. 进入 <https://open-vsx.org/user-settings/profile>，点击 **Log in with Eclipse** 绑定 Eclipse 账号，然后点击 **Show Publisher Agreement**，阅读到底部并点击 **Agree** 签署发布者协议。
4. 进入 <https://open-vsx.org/user-settings/tokens> 生成 Access Token（只显示一次，妥善保存）。

### 方式 A：本地直接发布首个版本（最快，立即可在 Trae 搜到）

在仓库根目录运行（PowerShell 示例）：

```powershell
npm ci
npm run package
$env:OVSX_PAT = "<你的 Open VSX Token>"
npx ovsx create-namespace ksj1995
npx ovsx publish .\trae-project-manager-0.1.0.vsix
```

发布后访问：<https://open-vsx.org/extension/ksj1995/trae-project-manager>，Trae 扩展面板稍等索引刷新后即可搜索安装。

### 方式 B：GitHub Actions 自动发布（首次必须走 PAT）

1. 完成上面第 1–4 步的账号与协议准备。
2. 在 GitHub 仓库 **Settings → Secrets and variables → Actions → Secrets** 新建 `OVSX_PAT`，值为 Open VSX Token。
3. 在 Actions 页面手动运行 **Publish**，勾选 `open_vsx`（或设置变量 `AUTO_PUBLISH_MARKETPLACES=true` 后推标签）。工作流会自动尝试创建 `ksj1995` 命名空间（已存在则跳过）并发布 VSIX。

### 去除“未验证”警告 & 免 PAT 自动发布（可选）

- 刚创建的命名空间默认没有 owner，扩展页会显示未验证提示。认领命名空间所有权需按 Open VSX 规则到 [EclipseFdn/open-vsx.org Issues](https://github.com/EclipseFdn/open-vsx.org/issues) 提交 Namespace 认领申请（需绑定 Eclipse 账号）。详见 <https://github.com/eclipse-openvsx/openvsx/wiki/Namespace-Access>。
- Open VSX 的 **Trusted Publishing** 要求：命名空间已验证所有权、已签协议、**且扩展至少已有一个已发布版本**。满足后可在 <https://open-vsx.org/user-settings/trusted-publishers> 为扩展 `ksj1995.trae-project-manager` 添加可信发布者：
  - Organization/User: `ksj1995`
  - Repository: `trae-project-manager`
  - Workflow filename: `publish.yml`
  - Environment: 留空
- 配置完成后删除仓库 Secret `OVSX_PAT`，工作流会自动改用 `--trusted-publishing`（OIDC）发布。

---

## 三、Visual Studio Marketplace（VS Code 官方市场）

### 1. 创建发布者 `ksj1995`

1. 打开 <https://marketplace.visualstudio.com/manage>，登录 Microsoft 账号。
2. 创建 publisher，**Publisher ID 填 `ksj1995`**（必须与 `package.json` 的 `publisher` 一致；显示名称可自定）。

### 2. 配置发布认证（二选一）

#### 推荐：GitHub Actions Trusted Publishing（OIDC，免 Token）

1. 在 <https://marketplace.visualstudio.com/manage> 打开 publisher `ksj1995` → **Trusted Publishing** → **Create**：
   - Policy name: 例如 `Release workflow`
   - Repository owner: `ksj1995`
   - Repository: `trae-project-manager`
   - Workflow: `publish.yml`（必须与工作流文件名完全一致）
   - Environment: 留空
2. 确保仓库中不要设置 `VSCE_PAT` Secret。工作流会自动使用 `npx vsce publish --oidc`。
3. 在 Actions 页面手动运行 **Publish** 并勾选 `vs_marketplace`，或设置 `AUTO_PUBLISH_MARKETPLACES=true` 后推送版本标签。

#### 备选：PAT 或本地登录

- Azure DevOps 全局 PAT 将于 **2027-01-27** 停用，长期建议用 Trusted Publishing。
- 如临时使用 PAT：创建 Azure DevOps Token（组织选 All accessible organizations，Scope 勾选 **Marketplace → Publish**），可：
  - 存入仓库 Secret `VSCE_PAT` 供 GitHub Actions 使用（有 Secret 时工作流优先走 PAT）；或
  - 本地发布：`$env:VSCE_PAT = "<token>"; npm run publish:vsce -- -i .\trae-project-manager-0.1.0.vsix`。

本地首次登录也可运行 `npx vsce login ksj1995` 按提示保存凭据到系统钥匙串，之后直接运行 `npm run publish:vsce`。

---

## 安全注意事项

- 不要把 Token 写进 `package.json`、脚本、工作流或提交到 Git。
- 仓库 `.gitignore` 已忽略 `data/`（本地个人项目数据）与 `*.vsix`；`.vscodeignore` 同样排除了 `data/`、`src/`、`.github/` 和 `*.vsix`，VSIX 内只含运行文件、图标、README、CHANGELOG 与 LICENSE。
