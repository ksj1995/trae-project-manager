import * as vscode from 'vscode';
import * as path from 'path';
import { randomUUID } from 'crypto';

interface ManagedProject {
  id: string;
  name: string;
  path: string;
  group: string;
}

interface Meta {
  groups: Record<string, string>;
  projects: Record<string, string>;
  extraGroups: string[];
}

const DEFAULT_GROUP = '未分组';
const GROUP_SEP = '/';
const MIME = 'application/vnd.code.tree.pm.projects';

const PRESET_COLORS: { label: string; hex: string }[] = [
  { label: '红', hex: '#E5534B' },
  { label: '橙', hex: '#E08A2B' },
  { label: '琥珀', hex: '#D9A521' },
  { label: '黄', hex: '#D6C227' },
  { label: '绿', hex: '#3FA45B' },
  { label: '青', hex: '#26A69A' },
  { label: '天蓝', hex: '#2BA3D9' },
  { label: '蓝', hex: '#4B8BF5' },
  { label: '靛', hex: '#5C6BC0' },
  { label: '紫', hex: '#A371F7' },
  { label: '粉', hex: '#E15A97' },
  { label: '灰', hex: '#8B949E' },
];

const PRESET_HEX = PRESET_COLORS.map((c) => c.hex.replace('#', '').toLowerCase());

function folderSvg(hex: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">` +
    `<path fill="${hex}" d="M1.2 2.6c0-.77.63-1.4 1.4-1.4h3.1c.37 0 .73.15 1 .41L8 2.9h5c.77 0 1.4.63 1.4 1.4v8.1c0 .77-.63 1.4-1.4 1.4H2.6c-.77 0-1.4-.63-1.4-1.4V2.6Z"/>` +
    `</svg>`
  );
}

/** 兼容旧版本存的 charts.* 颜色 id */
const LEGACY_COLORS: Record<string, string> = {
  'charts.red': '#E5534B',
  'charts.orange': '#E08A2B',
  'charts.yellow': '#D6C227',
  'charts.green': '#3FA45B',
  'charts.blue': '#4B8BF5',
  'charts.purple': '#A371F7',
};

class ProjectItem extends vscode.TreeItem {
  constructor(
    label: string,
    public readonly kind: 'group' | 'project' | 'placeholder',
    public readonly project?: ManagedProject,
    public readonly groupPath?: string[],
    icon?: vscode.TreeItem['iconPath'],
    expanded = false,
    missing = false
  ) {
    super(
      label,
      kind === 'group'
        ? expanded
          ? vscode.TreeItemCollapsibleState.Expanded
          : vscode.TreeItemCollapsibleState.Collapsed
        : vscode.TreeItemCollapsibleState.None
    );
    this.contextValue = kind;
    this.iconPath = icon;

    if (kind === 'project' && project) {
      this.tooltip = `${project.name}\n${project.path}\n分组：${project.group || DEFAULT_GROUP}`;
      this.description = path.basename(project.path);
      this.command = {
        command: 'pm.openProject',
        title: '打开',
        arguments: [project],
      };
      if (missing) {
        this.description = `${path.basename(project.path)}（目录不存在）`;
        this.iconPath = new vscode.ThemeIcon(
          'warning',
          new vscode.ThemeColor('list.warningForeground')
        );
        this.tooltip += '\n⚠ 目录不存在或已被移动';
      }
    }
  }
}

class ProjectProvider implements vscode.TreeDataProvider<ProjectItem> {
  private readonly _emitter = new vscode.EventEmitter<ProjectItem | undefined | void>();
  readonly onDidChangeTreeData = this._emitter.event;

  private projects: ManagedProject[] = [];
  private meta: Meta = { groups: {}, projects: {}, extraGroups: [] };
  private readonly dataFile: vscode.Uri;
  private readonly metaFile: vscode.Uri;
  private loaded = false;
  private dataError = false;
  private metaError = false;
  private lastGroup?: string;
  private expandAll = false;
  private treeNonce = 0;
  private changeTimer?: ReturnType<typeof setTimeout>;

  constructor(private readonly ctx: vscode.ExtensionContext) {
    this.dataFile = vscode.Uri.joinPath(ctx.globalStorageUri, 'projects.json');
    this.metaFile = vscode.Uri.joinPath(ctx.globalStorageUri, 'meta.json');
  }

  refresh(): void {
    this.loaded = false;
    this._emitter.fire();
  }

  onFilesChanged(uri: vscode.Uri): void {
    const base = uri.path.split('/').pop();
    if (base !== 'projects.json' && base !== 'meta.json') return;
    clearTimeout(this.changeTimer);
    this.changeTimer = setTimeout(() => {
      this.loaded = false;
      this._emitter.fire();
    }, 150);
  }

  dispose(): void {
    clearTimeout(this.changeTimer);
  }

  private async reloadFromDisk(): Promise<void> {
    this.loaded = false;
    await this.ensureLoaded();
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      const bytes = await vscode.workspace.fs.readFile(this.dataFile);
      try {
        this.projects = JSON.parse(new TextDecoder().decode(bytes)) as ManagedProject[];
        this.dataError = false;
      } catch {
        this.projects = [];
        this.dataError = true;
      }
    } catch {
      this.projects = [];
      this.dataError = false;
      // 仅首次运行时创建空数据文件；文件存在但内容损坏时保留原文件供用户修复
      try {
        await vscode.workspace.fs.stat(this.dataFile);
      } catch {
        await this.writeData();
      }
    }
    try {
      let bytes: Uint8Array;
      try {
        bytes = await vscode.workspace.fs.readFile(this.metaFile);
      } catch {
        // 旧版本把颜色存在 colors.json，做一次兼容读取
        bytes = await vscode.workspace.fs.readFile(
          vscode.Uri.joinPath(this.ctx.globalStorageUri, 'colors.json')
        );
      }
      try {
        const raw = JSON.parse(new TextDecoder().decode(bytes)) as Partial<Meta>;
        const groups: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw.groups ?? {})) {
          groups[k] = LEGACY_COLORS[v] ?? v;
        }
        const projects: Record<string, string> = {};
        for (const [k, v] of Object.entries(raw.projects ?? {})) {
          projects[k] = LEGACY_COLORS[v] ?? v;
        }
        this.meta = { groups, projects, extraGroups: raw.extraGroups ?? [] };
        this.metaError = false;
      } catch {
        this.meta = { groups: {}, projects: {}, extraGroups: [] };
        this.metaError = true;
      }
    } catch {
      this.meta = { groups: {}, projects: {}, extraGroups: [] };
      this.metaError = false;
    }
    this.loaded = true;
  }

  private guardWritable(file: vscode.Uri, label: string, broken: boolean): boolean {
    if (!broken) return true;
    vscode.window
      .showErrorMessage(
        `${label} 内容损坏，已暂停写入以避免覆盖数据。请修复 JSON 后点刷新。`,
        '打开文件'
      )
      .then((choice) => {
        if (choice === '打开文件') {
          vscode.workspace.openTextDocument(file).then((doc) =>
            vscode.window.showTextDocument(doc)
          );
        }
      });
    return false;
  }

  private async writeData(): Promise<void> {
    await vscode.workspace.fs.createDirectory(this.ctx.globalStorageUri);
    await vscode.workspace.fs.writeFile(
      this.dataFile,
      new TextEncoder().encode(JSON.stringify(this.projects, null, 2))
    );
  }

  private async writeMeta(): Promise<void> {
    await vscode.workspace.fs.createDirectory(this.ctx.globalStorageUri);
    await vscode.workspace.fs.writeFile(
      this.metaFile,
      new TextEncoder().encode(JSON.stringify(this.meta, null, 2))
    );
  }

  private groupPathOf(p: ManagedProject): string[] {
    const segs = (p.group || DEFAULT_GROUP)
      .split(GROUP_SEP)
      .map((s) => s.trim())
      .filter(Boolean);
    return segs.length > 0 ? segs : [DEFAULT_GROUP];
  }

  private startsWith(pathArr: string[], prefix: string[]): boolean {
    if (pathArr.length < prefix.length) return false;
    return prefix.every((seg, i) => pathArr[i] === seg);
  }

  /** 全部分组路径（含仅存在于 extraGroups 的空分组，自动补齐父级） */
  private allGroupPaths(): string[] {
    const set = new Set<string>();
    const add = (segs: string[]) => {
      for (let i = 1; i <= segs.length; i++) set.add(segs.slice(0, i).join(GROUP_SEP));
    };
    for (const p of this.projects) add(this.groupPathOf(p));
    for (const g of this.meta.extraGroups) {
      add(g.split(GROUP_SEP).map((s) => s.trim()).filter(Boolean));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh'));
  }

  /** 有颜色 → 实心彩色文件夹图片；无颜色 → 主题文件夹图标 */
  private async dirExists(fsPath: string): Promise<boolean> {
    try {
      await vscode.workspace.fs.stat(vscode.Uri.file(fsPath));
      return true;
    } catch {
      return false;
    }
  }

  private async iconFor(
    color: string | undefined,
    isGroup: boolean,
    deep: boolean
  ): Promise<vscode.TreeItem['iconPath']> {
    if (!color) {
      return new vscode.ThemeIcon(isGroup ? (deep ? 'folder-library' : 'folder-opened') : 'folder');
    }
    const hex = color.replace('#', '').toLowerCase();
    let file: vscode.Uri;
    if (PRESET_HEX.includes(hex)) {
      file = vscode.Uri.joinPath(this.ctx.extensionUri, 'assets', `folder-${hex}.svg`);
    } else {
      const dir = vscode.Uri.joinPath(this.ctx.globalStorageUri, 'icons');
      file = vscode.Uri.joinPath(dir, `folder-${hex}.svg`);
      try {
        await vscode.workspace.fs.stat(file);
      } catch {
        await vscode.workspace.fs.createDirectory(dir);
        await vscode.workspace.fs.writeFile(
          file,
          new TextEncoder().encode(folderSvg(`#${hex}`))
        );
      }
    }
    return { light: file, dark: file };
  }

  getTreeItem(el: ProjectItem): vscode.TreeItem {
    return el;
  }

  async getChildren(el?: ProjectItem): Promise<ProjectItem[]> {
    await this.ensureLoaded();

    if (!el) {
      if (this.dataError) {
        return [new ProjectItem('数据文件损坏，请修复后点刷新', 'placeholder')];
      }
      const roots = Array.from(
        new Set(this.allGroupPaths().map((g) => g.split(GROUP_SEP)[0]))
      ).sort((a, b) => a.localeCompare(b, 'zh'));
      if (roots.length === 0) {
        return [new ProjectItem('（暂无分组，右键此行或点上方 + 新建）', 'placeholder')];
      }
      return Promise.all(roots.map((r) => this.makeGroupItem([r])));
    }

    if (el.kind !== 'group' || !el.groupPath) return [];

    const prefix = el.groupPath;
    const all = this.allGroupPaths();
    const childGroupNames = Array.from(
      new Set(
        all
          .filter((g) => g.startsWith(`${prefix.join(GROUP_SEP)}${GROUP_SEP}`))
          .map((g) => g.split(GROUP_SEP)[prefix.length])
          .filter((s): s is string => Boolean(s))
      )
    ).sort((a, b) => a.localeCompare(b, 'zh'));

    const ownProjects = this.projects
      .filter((p) => this.groupPathOf(p).join(GROUP_SEP) === prefix.join(GROUP_SEP))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh'));

    const childGroups = await Promise.all(
      childGroupNames.map((name) => this.makeGroupItem([...prefix, name]))
    );
    const projectItems = await Promise.all(
      ownProjects.map(async (p) => {
        const missing = !(await this.dirExists(p.path));
        return new ProjectItem(
          p.name,
          'project',
          p,
          undefined,
          await this.iconFor(this.meta.projects[p.id], false, false),
          false,
          missing
        );
      })
    );

    return [...childGroups, ...projectItems];
  }

  private async makeGroupItem(groupPath: string[]): Promise<ProjectItem> {
    const key = groupPath.join(GROUP_SEP);
    const count = this.projects.filter((p) =>
      this.startsWith(this.groupPathOf(p), groupPath)
    ).length;
    const label = `${groupPath[groupPath.length - 1]}  (${count})`;
    const item = new ProjectItem(
      label,
      'group',
      undefined,
      groupPath,
      await this.iconFor(this.meta.groups[key], true, groupPath.length > 1),
      this.expandAll
    );
    // id 带序号：切换展开状态时让树重建节点，从而强制应用展开/折叠
    item.id = `g:${key}@${this.treeNonce}`;
    return item;
  }

  /** 一键展开 / 折叠全部 */
  toggleExpandAll(): void {
    this.expandAll = !this.expandAll;
    this.treeNonce++;
    this._emitter.fire();
    vscode.window.setStatusBarMessage(
      this.expandAll ? '项目分组：已展开全部' : '项目分组：已折叠全部',
      2000
    );
  }

  private async pickGroup(placeHolder: string, defaultGroup?: string): Promise<string | undefined> {
    const NEW = '＋ 新建分组（可用 / 建多级）...';
    const existing = this.allGroupPaths();
    const ordered = defaultGroup
      ? [defaultGroup, ...existing.filter((g) => g !== defaultGroup)]
      : existing;
    const items: (vscode.QuickPickItem & { value?: string })[] = ordered.map((p) => ({
      label: p,
      description: p === defaultGroup ? '当前分组（回车直接选）' : p === this.lastGroup ? '上次使用' : '',
      value: p,
    }));
    items.push({ label: NEW, description: '新建独立分组（可输 父组/子组）', value: NEW });

    const picked = await vscode.window.showQuickPick(items, { placeHolder });
    if (!picked?.value) return undefined;
    if (picked.value !== NEW) return picked.value;
    return this.askGroupName(undefined, '新建独立分组');
  }

  /** 新建分组输入：子分组禁止 /；独立分组允许用 / 建多级 */
  private async askGroupName(base?: string[], title = '新建分组'): Promise<string | undefined> {
    const name = await vscode.window.showInputBox({
      prompt: base?.length ? `${title}（在「${base.join(' / ')}」下）` : `${title}（可用 / 分隔多级）`,
      placeHolder: base?.length ? '输入分组名称' : '例如：独立项目 或 工作/前端',
      validateInput: (v) => {
        const t = v.trim();
        if (!t) return '不能为空';
        if (base?.length && t.includes(GROUP_SEP)) return '子分组名称里不要包含 /';
        const segs = t.split(GROUP_SEP).map((s) => s.trim());
        if (segs.some((s) => !s)) return '分组层级之间不能有空名称';
        return undefined;
      },
    });
    if (!name?.trim()) return undefined;
    const segs = name.split(GROUP_SEP).map((s) => s.trim()).filter(Boolean);
    return base?.length ? segs[0] : segs.join(GROUP_SEP);
  }

  /** 顶部 + 的添加入口 */
  async addProject(item?: ProjectItem): Promise<void> {
    await this.ensureLoaded();
    const presetGroup = item?.kind === 'group' ? item.groupPath?.join(GROUP_SEP) : undefined;

    const options: { label: string; description: string; run: () => Promise<void> }[] = [
      {
        label: '$(folder-library) 新建分组',
        description: '创建独立分组（可用 / 建多级）',
        run: () => this.newGroup(item?.kind === 'group' ? item : undefined),
      },
      {
        label: '$(folder-opened) 添加已有文件夹',
        description: '浏览磁盘，选一个已有目录',
        run: () => this.addExistingFolder(presetGroup),
      },
    ];
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length) {
      options.push({
        label: '$(window) 添加当前打开的项目',
        description: folders.map((f) => f.name).join('、'),
        run: () => this.addCurrentWorkspace(presetGroup),
      });
    }

    const picked = await vscode.window.showQuickPick(options, {
      placeHolder: '添加项目 / 新建分组',
    });
    if (!picked) return;
    await picked.run();
  }

  private async addExistingFolder(presetGroup?: string): Promise<void> {
    const chosen = await vscode.window.showOpenDialog({
      canSelectFolders: true,
      canSelectFiles: false,
      canSelectMany: false,
      openLabel: '添加此文件夹',
    });
    if (!chosen?.length) return;
    await this.register(chosen[0].fsPath, undefined, presetGroup);
  }

  private async addCurrentWorkspace(presetGroup?: string): Promise<void> {
    const folders = vscode.workspace.workspaceFolders ?? [];
    if (folders.length === 0) {
      vscode.window.showWarningMessage('当前没有打开的项目文件夹');
      return;
    }
    let target = folders[0];
    if (folders.length > 1) {
      const pick = await vscode.window.showQuickPick(
        folders.map((f) => ({ label: f.name, description: f.uri.fsPath, folder: f })),
        { placeHolder: '选择要添加的项目文件夹' }
      );
      if (!pick) return;
      target = pick.folder;
    }
    await this.register(target.uri.fsPath, undefined, presetGroup);
  }

  private async register(
    realPath: string,
    defaultName?: string,
    presetGroup?: string
  ): Promise<void> {
    if (this.projects.some((p) => p.path.toLowerCase() === realPath.toLowerCase())) {
      vscode.window.showWarningMessage('该项目已在列表中');
      return;
    }

    const name = await vscode.window.showInputBox({
      prompt: '输入项目中文名称',
      value: defaultName ?? path.basename(realPath),
    });
    if (!name?.trim()) return;

    const group = await this.pickGroup(
      presetGroup ? `选择分组（当前：${presetGroup}）` : '选择分组（可选已有或新建分组）',
      presetGroup
    );
    if (!group) return;

    await this.reloadFromDisk();
    if (!this.guardWritable(this.dataFile, 'projects.json', this.dataError)) return;

    this.projects.push({
      id: randomUUID(),
      name: name.trim(),
      path: realPath,
      group,
    });
    this.lastGroup = group;
    await this.writeData();
    this.refresh();
    vscode.window.showInformationMessage(`已添加：${name.trim()} → ${group}`);
  }

  /** 新建分组：在右键所在分组下创建子分组，顶层则建一级分组 */
  async newGroup(item?: ProjectItem): Promise<void> {
    await this.reloadFromDisk();
    if (!this.guardWritable(this.metaFile, 'meta.json', this.metaError)) return;
    const base = item?.kind === 'group' ? item.groupPath : undefined;
    const name = await this.askGroupName(base, base?.length ? '新建子分组' : '新建分组');
    if (!name) return;

    const full = base?.length ? [...base, name].join(GROUP_SEP) : name;
    if (!this.meta.extraGroups.includes(full)) {
      this.meta.extraGroups.push(full);
      await this.writeMeta();
    }
    this.refresh();
  }

  /** 删除分组（含非空分组）：移除该分组、全部子分组及其中所有项目记录（不删磁盘文件） */
  async removeGroup(item?: ProjectItem): Promise<void> {
    if (item?.kind !== 'group' || !item.groupPath) return;
    await this.reloadFromDisk();
    const groupPath = item.groupPath;
    const key = groupPath.join(GROUP_SEP);
    const removedProjects = this.projects.filter((p) =>
      this.startsWith(this.groupPathOf(p), groupPath)
    );
    const count = removedProjects.length;

    const ok = await vscode.window.showWarningMessage(
      count > 0
        ? `谨慎操作：删除分组「${key}」将同时移除其中全部 ${count} 个项目（含所有子分组下的项目记录），不会删除磁盘真实文件，请确认操作！`
        : `确定删除分组「${key}」吗？（不会删除真实文件）`,
      { modal: true },
      '确认删除分组'
    );
    if (ok !== '确认删除分组') return;

    if (
      !this.guardWritable(this.metaFile, 'meta.json', this.metaError) ||
      (count > 0 && !this.guardWritable(this.dataFile, 'projects.json', this.dataError))
    ) {
      return;
    }

    const removedIds = new Set(removedProjects.map((p) => p.id));
    this.projects = this.projects.filter((p) => !removedIds.has(p.id));
    for (const id of removedIds) {
      delete this.meta.projects[id];
    }
    this.meta.extraGroups = this.meta.extraGroups.filter(
      (g) => g !== key && !g.startsWith(`${key}${GROUP_SEP}`)
    );
    for (const g of Object.keys(this.meta.groups)) {
      if (g === key || g.startsWith(`${key}${GROUP_SEP}`)) {
        delete this.meta.groups[g];
      }
    }

    if (count > 0) await this.writeData();
    await this.writeMeta();
    this.refresh();
    vscode.window.setStatusBarMessage(
      `项目分组：已移除分组「${key}」及 ${count} 个项目记录`,
      3000
    );
  }

  async moveProjects(ids: string[], group: string): Promise<void> {
    await this.reloadFromDisk();
    if (!this.guardWritable(this.dataFile, 'projects.json', this.dataError)) return;
    let moved = 0;
    for (const p of this.projects) {
      if (ids.includes(p.id)) {
        p.group = group;
        moved++;
      }
    }
    if (moved === 0) return;
    await this.writeData();
    this.refresh();
  }

  async setColor(item?: ProjectItem): Promise<void> {
    if (!item) return;
    await this.reloadFromDisk();
    if (!this.guardWritable(this.metaFile, 'meta.json', this.metaError)) return;

    const isGroup = item.kind === 'group';
    const current = isGroup
      ? item.groupPath
        ? this.meta.groups[item.groupPath.join(GROUP_SEP)]
        : undefined
      : item.project
        ? this.meta.projects[item.project.id]
        : undefined;

    type ColorPick = vscode.QuickPickItem & { hex?: string; custom?: boolean };
    const items: ColorPick[] = [
      { label: '默认（无颜色）' },
      ...PRESET_COLORS.map((c) => ({
        label: `$(circle-filled) ${c.label}`,
        description: `${c.hex}${c.hex.toLowerCase() === current?.toLowerCase() ? '  当前' : ''}`,
        hex: c.hex,
      })),
      { label: '$(edit) 自定义颜色...', description: '手动输入 #RRGGBB', custom: true },
    ];

    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: `设置颜色：${isGroup ? item.groupPath?.join(GROUP_SEP) : item.project?.name}`,
    });
    if (!picked) return;

    let hex: string | undefined = picked.hex;
    if (picked.custom) {
      const input = await vscode.window.showInputBox({
        prompt: '输入颜色，支持 #RRGGBB 或 #RGB',
        placeHolder: '#4B8BF5',
        value: current ?? '',
        validateInput: (v) => {
          const t = v.trim().replace(/^#/, '');
          if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t)) return '请输入合法的十六进制颜色';
          return undefined;
        },
      });
      if (!input?.trim()) return;
      let t = input.trim().replace(/^#/, '');
      if (t.length === 3) t = t.split('').map((c) => c + c).join('');
      hex = `#${t.toUpperCase()}`;
    }

    if (isGroup && item.groupPath) {
      const key = item.groupPath.join(GROUP_SEP);
      if (hex) this.meta.groups[key] = hex;
      else delete this.meta.groups[key];
    } else if (item.project) {
      if (hex) this.meta.projects[item.project.id] = hex;
      else delete this.meta.projects[item.project.id];
    }
    await this.writeMeta();
    this.refresh();
  }

  async openProject(p?: ManagedProject, newWindow = true): Promise<void> {
    if (!p) return;
    if (!(await this.dirExists(p.path))) {
      const choice = await vscode.window.showWarningMessage(
        `目录不存在：${p.path}`,
        { modal: true },
        '从列表移除',
        '取消'
      );
      if (choice === '从列表移除') {
        await this.reloadFromDisk();
        if (
          this.guardWritable(this.dataFile, 'projects.json', this.dataError) &&
          this.guardWritable(this.metaFile, 'meta.json', this.metaError)
        ) {
          await this.deleteProjectEntry(p);
        }
      }
      return;
    }
    await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(p.path), {
      forceNewWindow: newWindow,
      forceReuseWindow: !newWindow,
    });
  }

  private async deleteProjectEntry(project: ManagedProject): Promise<void> {
    this.projects = this.projects.filter((p) => p.id !== project.id);
    delete this.meta.projects[project.id];
    await this.writeData();
    await this.writeMeta();
    this.refresh();
  }

  async revealProject(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    if (!(await this.dirExists(item.project.path))) {
      vscode.window.showWarningMessage('目录不存在，无法定位');
      return;
    }
    await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(item.project.path));
  }

  async rename(item?: ProjectItem): Promise<void> {
    if (!item) return;
    await this.reloadFromDisk();

    if (item.kind === 'group' && item.groupPath) {
      if (
        !this.guardWritable(this.dataFile, 'projects.json', this.dataError) ||
        !this.guardWritable(this.metaFile, 'meta.json', this.metaError)
      ) {
        return;
      }
      const oldSegs = item.groupPath;
      const newName = await vscode.window.showInputBox({
        prompt: '修改分组名称',
        value: oldSegs[oldSegs.length - 1],
      });
      if (!newName?.trim()) return;

      const newSeg = newName.trim();
      const oldKey = oldSegs.join(GROUP_SEP);
      const newPath = [...oldSegs.slice(0, -1), newSeg].join(GROUP_SEP);

      for (const p of this.projects) {
        const segs = this.groupPathOf(p);
        if (!this.startsWith(segs, oldSegs)) continue;
        const rest = segs.slice(oldSegs.length);
        p.group = [...oldSegs.slice(0, -1), newSeg, ...rest].join(GROUP_SEP);
      }

      for (const key of Object.keys(this.meta.groups)) {
        if (key === oldKey) {
          this.meta.groups[newPath] = this.meta.groups[key];
          delete this.meta.groups[key];
        } else if (key.startsWith(`${oldKey}${GROUP_SEP}`)) {
          this.meta.groups[newPath + key.slice(oldKey.length)] = this.meta.groups[key];
          delete this.meta.groups[key];
        }
      }

      this.meta.extraGroups = this.meta.extraGroups.map((g) => {
        if (g === oldKey) return newPath;
        if (g.startsWith(`${oldKey}${GROUP_SEP}`)) return newPath + g.slice(oldKey.length);
        return g;
      });

      await this.writeData();
      await this.writeMeta();
      this.refresh();
      return;
    }

    if (!item.project) return;
    if (!this.guardWritable(this.dataFile, 'projects.json', this.dataError)) return;
    const name = await vscode.window.showInputBox({
      prompt: '修改中文名称',
      value: item.project.name,
    });
    if (!name?.trim()) return;
    const target = this.projects.find((p) => p.id === item.project!.id);
    if (!target) {
      vscode.window.showWarningMessage('该项目已不在列表中');
      return;
    }
    target.name = name.trim();
    await this.writeData();
    this.refresh();
  }

  async changeGroup(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    await this.reloadFromDisk();
    if (!this.guardWritable(this.dataFile, 'projects.json', this.dataError)) return;
    const group = await this.pickGroup('移动到分组');
    if (!group) return;
    const target = this.projects.find((p) => p.id === item.project!.id);
    if (!target) {
      vscode.window.showWarningMessage('该项目已不在列表中');
      return;
    }
    target.group = group;
    await this.writeData();
    this.refresh();
  }

  async remove(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    await this.reloadFromDisk();
    if (!this.guardWritable(this.dataFile, 'projects.json', this.dataError)) return;
    const project = item.project;
    const ok = await vscode.window.showWarningMessage(
      `确认从列表移除「${project.name}」？（不会删除真实文件）`,
      { modal: true },
      '确认移除'
    );
    if (ok !== '确认移除') return;
    await this.deleteProjectEntry(project);
  }

  async openDataFile(): Promise<void> {
    await this.ensureLoaded();
    const doc = await vscode.workspace.openTextDocument(this.dataFile);
    await vscode.window.showTextDocument(doc);
  }

  async exportData(): Promise<void> {
    await this.ensureLoaded();
    const chosen = await vscode.window.showOpenDialog({
      canSelectFolders: true,
      canSelectFiles: false,
      canSelectMany: false,
      openLabel: '导出到此目录',
    });
    const dir = chosen?.[0]?.fsPath;
    if (!dir) return;
    const destDir = vscode.Uri.file(dir);

    let dataBytes: Uint8Array;
    try {
      dataBytes = await vscode.workspace.fs.readFile(this.dataFile);
    } catch {
      dataBytes = new TextEncoder().encode(JSON.stringify(this.projects, null, 2));
    }
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(destDir, 'projects.json'),
      dataBytes
    );

    try {
      const metaBytes = await vscode.workspace.fs.readFile(this.metaFile);
      await vscode.workspace.fs.writeFile(
        vscode.Uri.joinPath(destDir, 'meta.json'),
        metaBytes
      );
    } catch {
      // meta.json 不存在则跳过
    }
    vscode.window.showInformationMessage(`已导出到 ${dir}`);
  }

  async importData(): Promise<void> {
    await this.reloadFromDisk();
    if (
      !this.guardWritable(this.dataFile, 'projects.json', this.dataError) ||
      !this.guardWritable(this.metaFile, 'meta.json', this.metaError)
    ) {
      return;
    }

    const chosen = await vscode.window.showOpenDialog({
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      filters: { JSON: ['json'] },
      openLabel: '选择 projects.json 备份',
    });
    if (!chosen?.length) return;
    const sourceFile = chosen[0];

    let imported: unknown;
    try {
      const bytes = await vscode.workspace.fs.readFile(sourceFile);
      imported = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      vscode.window.showErrorMessage('备份文件格式不正确，未做任何修改');
      return;
    }
    if (!Array.isArray(imported)) {
      vscode.window.showErrorMessage('备份文件格式不正确，未做任何修改');
      return;
    }

    let backupMeta: Partial<Meta> | undefined;
    try {
      const metaUri = vscode.Uri.file(
        path.join(path.dirname(sourceFile.fsPath), 'meta.json')
      );
      const metaBytes = await vscode.workspace.fs.readFile(metaUri);
      const parsed = JSON.parse(new TextDecoder().decode(metaBytes)) as Partial<Meta> | null;
      if (parsed && typeof parsed === 'object') backupMeta = parsed;
    } catch {
      // meta.json 不存在或解析失败只跳过 meta 合并
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupDir = vscode.Uri.joinPath(
      this.ctx.globalStorageUri,
      'backups',
      stamp
    );
    await vscode.workspace.fs.createDirectory(backupDir);
    for (const [src, name] of [
      [this.dataFile, 'projects.json'],
      [this.metaFile, 'meta.json'],
    ] as const) {
      try {
        const bytes = await vscode.workspace.fs.readFile(src);
        await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(backupDir, name), bytes);
      } catch {
        // 原文件不存在则跳过对应备份
      }
    }

    const existingPaths = new Set(this.projects.map((p) => p.path.toLowerCase()));
    const usedIds = new Set(this.projects.map((p) => p.id));
    const keptIds: string[] = [];
    let added = 0;
    let skipped = 0;

    for (const item of imported as Partial<ManagedProject>[]) {
      if (!item || typeof item.path !== 'string' || !item.path) {
        skipped++;
        continue;
      }
      const key = item.path.toLowerCase();
      if (existingPaths.has(key)) {
        skipped++;
        continue;
      }
      existingPaths.add(key);

      const origId = typeof item.id === 'string' ? item.id : '';
      const id = origId && !usedIds.has(origId) ? origId : randomUUID();
      usedIds.add(id);
      if (id === origId) keptIds.push(origId);

      this.projects.push({
        id,
        name: typeof item.name === 'string' && item.name ? item.name : path.basename(item.path),
        path: item.path,
        group: typeof item.group === 'string' && item.group ? item.group : DEFAULT_GROUP,
      });
      added++;
    }

    if (backupMeta) {
      if (Array.isArray(backupMeta.extraGroups)) {
        for (const g of backupMeta.extraGroups) {
          if (typeof g === 'string' && !this.meta.extraGroups.includes(g)) {
            this.meta.extraGroups.push(g);
          }
        }
      }
      if (backupMeta.groups && typeof backupMeta.groups === 'object') {
        for (const [k, v] of Object.entries(backupMeta.groups)) {
          if (!(k in this.meta.groups) && typeof v === 'string') {
            this.meta.groups[k] = LEGACY_COLORS[v] ?? v;
          }
        }
      }
      if (backupMeta.projects && typeof backupMeta.projects === 'object') {
        for (const id of keptIds) {
          const color = backupMeta.projects[id];
          if (typeof color === 'string') {
            this.meta.projects[id] = LEGACY_COLORS[color] ?? color;
          }
        }
      }
    }

    await this.writeData();
    await this.writeMeta();
    this.refresh();
    vscode.window.showInformationMessage(
      `已导入 ${added} 个项目（跳过 ${skipped} 个重复），旧数据已备份到 backups/`
    );
  }
}

/** 拖拽：项目拖到分组上 = 移动分组；拖到项目上 = 跟随目标项目所在分组 */
class ProjectDragAndDrop implements vscode.TreeDragAndDropController<ProjectItem> {
  readonly dropMimeTypes = [MIME];
  readonly dragMimeTypes = [MIME];

  constructor(private readonly provider: ProjectProvider) {}

  handleDrag(source: readonly ProjectItem[], dataTransfer: vscode.DataTransfer): void {
    const ids = source
      .filter((s) => s.kind === 'project' && s.project)
      .map((s) => s.project!.id);
    if (ids.length) {
      dataTransfer.set(MIME, new vscode.DataTransferItem(ids));
    }
  }

  async handleDrop(
    target: ProjectItem | undefined,
    dataTransfer: vscode.DataTransfer
  ): Promise<void> {
    const raw = dataTransfer.get(MIME)?.value as string[] | undefined;
    if (!raw?.length) return;

    let group: string | undefined;
    if (target?.kind === 'group' && target.groupPath) {
      group = target.groupPath.join(GROUP_SEP);
    } else if (target?.kind === 'project' && target.project) {
      group = target.project.group;
    }
    if (!group) return;

    await this.provider.moveProjects(raw, group);
  }
}

export function activate(ctx: vscode.ExtensionContext): void {
  const provider = new ProjectProvider(ctx);
  const dnd = new ProjectDragAndDrop(provider);
  const treeView = vscode.window.createTreeView('pm.projects', {
    treeDataProvider: provider,
    showCollapseAll: true,
    dragAndDropController: dnd,
  });

  const watcher = vscode.workspace.createFileSystemWatcher(
    new vscode.RelativePattern(ctx.globalStorageUri, '*.json')
  );
  watcher.onDidChange((u) => provider.onFilesChanged(u));
  watcher.onDidCreate((u) => provider.onFilesChanged(u));
  watcher.onDidDelete((u) => provider.onFilesChanged(u));
  ctx.subscriptions.push(watcher, provider);

  ctx.subscriptions.push(
    treeView,
    vscode.commands.registerCommand('pm.addProject', (i?: ProjectItem) => provider.addProject(i)),
    vscode.commands.registerCommand('pm.newGroup', (i?: ProjectItem) => provider.newGroup(i)),
    vscode.commands.registerCommand('pm.removeGroup', (i?: ProjectItem) => provider.removeGroup(i)),
    vscode.commands.registerCommand('pm.toggleExpand', () => provider.toggleExpandAll()),
    vscode.commands.registerCommand('pm.refresh', () => provider.refresh()),
    vscode.commands.registerCommand('pm.openProject', (p?: ManagedProject | ProjectItem) =>
      provider.openProject(p instanceof ProjectItem ? p.project : p)
    ),
    vscode.commands.registerCommand(
      'pm.openProjectCurrentWindow',
      (item?: ManagedProject | ProjectItem) =>
        provider.openProject(item instanceof ProjectItem ? item.project : item, false)
    ),
    vscode.commands.registerCommand('pm.revealProject', (i?: ProjectItem) =>
      provider.revealProject(i)
    ),
    vscode.commands.registerCommand('pm.setColor', (i?: ProjectItem) => provider.setColor(i)),
    vscode.commands.registerCommand('pm.rename', (i?: ProjectItem) => provider.rename(i)),
    vscode.commands.registerCommand('pm.changeGroup', (i?: ProjectItem) => provider.changeGroup(i)),
    vscode.commands.registerCommand('pm.remove', (i?: ProjectItem) => provider.remove(i)),
    vscode.commands.registerCommand('pm.openDataFile', () => provider.openDataFile()),
    vscode.commands.registerCommand('pm.exportData', () => provider.exportData()),
    vscode.commands.registerCommand('pm.importData', () => provider.importData())
  );
}

export function deactivate(): void {}
