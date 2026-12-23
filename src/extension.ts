import * as vscode from 'vscode';
import * as path from 'path';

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
    expanded = false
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
  private lastGroup?: string;
  private expandAll = false;
  private treeNonce = 0;

  constructor(private readonly ctx: vscode.ExtensionContext) {
    this.dataFile = vscode.Uri.joinPath(ctx.globalStorageUri, 'projects.json');
    this.metaFile = vscode.Uri.joinPath(ctx.globalStorageUri, 'meta.json');
  }

  refresh(): void {
    this.loaded = false;
    this._emitter.fire();
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    try {
      const bytes = await vscode.workspace.fs.readFile(this.dataFile);
      this.projects = JSON.parse(new TextDecoder().decode(bytes)) as ManagedProject[];
    } catch {
      this.projects = [];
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
    } catch {
      this.meta = { groups: {}, projects: {}, extraGroups: [] };
    }
    this.loaded = true;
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
      const roots = Array.from(
        new Set(this.allGroupPaths().map((g) => g.split(GROUP_SEP)[0]))
      ).sort((a, b) => a.localeCompare(b, 'zh'));
      if (roots.length === 0) {
        return [new ProjectItem('（暂无分组，右键或点 + 新建）', 'placeholder')];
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
      ownProjects.map(async (p) =>
        new ProjectItem(
          p.name,
          'project',
          p,
          undefined,
          await this.iconFor(this.meta.projects[p.id], false, false)
        )
      )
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
      this.expandAll ? '项目管理器：已展开全部' : '项目管理器：已折叠全部',
      2000
    );
  }

  private async resolveBaseDir(): Promise<string | undefined> {
    const dirs = Array.from(new Set(this.projects.map((p) => path.dirname(p.path))));
    if (dirs.length === 1) return dirs[0];
    if (dirs.length === 0) {
      return (
        vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ??
        this.ctx.globalStorageUri.fsPath
      );
    }

    const items: (vscode.QuickPickItem & { dir?: string })[] = dirs.slice(0, 10).map((d) => ({
      label: d,
      dir: d,
    }));
    items.push({ label: '$(folder) 选择其他目录...' });

    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: '新文件夹建在哪个目录下？',
    });
    if (!picked) return undefined;
    if (picked.dir) return picked.dir;

    const chosen = await vscode.window.showOpenDialog({
      canSelectFolders: true,
      canSelectFiles: false,
      canSelectMany: false,
      openLabel: '选此目录',
    });
    return chosen?.[0]?.fsPath;
  }

  private async pickGroup(placeHolder: string): Promise<string | undefined> {
    const NEW = '＋ 新建分组（可用 / 建多级）...';
    const items: (vscode.QuickPickItem & { value?: string })[] = this.allGroupPaths().map(
      (p) => ({
        label: p,
        description: p === this.lastGroup ? '上次使用' : '',
        value: p,
      })
    );
    items.push({ label: NEW, value: NEW });

    const picked = await vscode.window.showQuickPick(items, { placeHolder });
    if (!picked?.value) return undefined;
    if (picked.value !== NEW) return picked.value;
    return this.askGroupName();
  }

  /** 只输入一个名字，挂到 base 分组下（不涉及斜杠写法） */
  private async askGroupName(base?: string[], title = '新建分组'): Promise<string | undefined> {
    const name = await vscode.window.showInputBox({
      prompt: base?.length ? `${title}（在「${base.join(' / ')}」下）` : title,
      placeHolder: '输入分组名称',
      validateInput: (v) => {
        const t = v.trim();
        if (!t) return '不能为空';
        if (t.includes(GROUP_SEP)) return '名称里不要包含 /';
        return undefined;
      },
    });
    return name?.trim() || undefined;
  }

  /** 顶部 + 的添加入口 */
  async addProject(item?: ProjectItem): Promise<void> {
    await this.ensureLoaded();
    const presetGroup = item?.groupPath?.join(GROUP_SEP);

    const options: { label: string; description: string; run: () => Promise<void> }[] = [
      {
        label: '$(new-folder) 新建项目文件夹',
        description: '创建一个真实目录，并加入列表',
        run: () => this.newProjectFolder(presetGroup),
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

    const picked = await vscode.window.showQuickPick(options, { placeHolder: '添加项目' });
    if (!picked) return;
    await picked.run();
  }

  private async newProjectFolder(presetGroup?: string): Promise<void> {
    const baseDir = await this.resolveBaseDir();
    if (!baseDir) return;

    const folderName = await vscode.window.showInputBox({
      prompt: `新文件夹将创建在 ${baseDir}`,
      placeHolder: '输入目录名，例如 my-new-project',
      validateInput: (v) => {
        const t = v.trim();
        if (!t) return '不能为空';
        if (/[\\:*?"<>|]/.test(t)) return '不能包含 \\ : * ? " < > |';
        return undefined;
      },
    });
    if (!folderName?.trim()) return;

    // 允许一次建多级真实目录，如 2026/12/demo
    const rel = folderName.trim().replace(/\//g, path.sep);
    const newPath = path.join(baseDir, rel);
    try {
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(newPath));
    } catch (e) {
      vscode.window.showErrorMessage(`创建文件夹失败：${String(e)}`);
      return;
    }
    await this.register(newPath, path.basename(newPath), presetGroup);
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

    const group = presetGroup ?? (await this.pickGroup('选择分组'));
    if (!group) return;

    this.projects.push({
      id: Date.now().toString(),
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
    await this.ensureLoaded();
    const base = item?.groupPath;
    const name = await this.askGroupName(base, base?.length ? '新建子分组' : '新建分组');
    if (!name) return;

    const full = base?.length ? [...base, name].join(GROUP_SEP) : name;
    if (!this.meta.extraGroups.includes(full)) {
      this.meta.extraGroups.push(full);
      await this.writeMeta();
    }
    this.refresh();
  }

  async removeGroup(item?: ProjectItem): Promise<void> {
    if (item?.kind !== 'group' || !item.groupPath) return;
    await this.ensureLoaded();
    const key = item.groupPath.join(GROUP_SEP);
    const count = this.projects.filter((p) =>
      this.startsWith(this.groupPathOf(p), item.groupPath!)
    ).length;
    if (count > 0) {
      vscode.window.showWarningMessage(`该分组下还有 ${count} 个项目，请先移走`);
      return;
    }
    const ok = await vscode.window.showWarningMessage(
      `删除空分组「${key}」？`,
      { modal: true },
      '删除'
    );
    if (ok !== '删除') return;

    this.meta.extraGroups = this.meta.extraGroups.filter(
      (g) => g !== key && !g.startsWith(`${key}${GROUP_SEP}`)
    );
    delete this.meta.groups[key];
    await this.writeMeta();
    this.refresh();
  }

  async moveProjects(ids: string[], group: string): Promise<void> {
    await this.ensureLoaded();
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
    await this.ensureLoaded();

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

  async openProject(p?: ManagedProject): Promise<void> {
    if (!p) return;
    await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(p.path), true);
  }

  async revealProject(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(item.project.path));
  }

  async rename(item?: ProjectItem): Promise<void> {
    if (!item) return;

    if (item.kind === 'group' && item.groupPath) {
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
    const name = await vscode.window.showInputBox({
      prompt: '修改中文名称',
      value: item.project.name,
    });
    if (!name?.trim()) return;
    item.project.name = name.trim();
    await this.writeData();
    this.refresh();
  }

  async changeGroup(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    await this.ensureLoaded();
    const group = await this.pickGroup('移动到分组');
    if (!group) return;
    item.project.group = group;
    await this.writeData();
    this.refresh();
  }

  async remove(item?: ProjectItem): Promise<void> {
    if (!item?.project) return;
    const project = item.project;
    const ok = await vscode.window.showWarningMessage(
      `确认从列表移除「${project.name}」？（不会删除真实文件）`,
      { modal: true },
      '确认移除'
    );
    if (ok !== '确认移除') return;
    this.projects = this.projects.filter((p) => p.id !== project.id);
    delete this.meta.projects[project.id];
    await this.writeData();
    await this.writeMeta();
    this.refresh();
  }

  async openDataFile(): Promise<void> {
    await this.ensureLoaded();
    const doc = await vscode.workspace.openTextDocument(this.dataFile);
    await vscode.window.showTextDocument(doc);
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

  ctx.subscriptions.push(
    treeView,
    vscode.commands.registerCommand('pm.addProject', (i?: ProjectItem) => provider.addProject(i)),
    vscode.commands.registerCommand('pm.newGroup', (i?: ProjectItem) => provider.newGroup(i)),
    vscode.commands.registerCommand('pm.removeGroup', (i?: ProjectItem) => provider.removeGroup(i)),
    vscode.commands.registerCommand('pm.toggleExpand', () => provider.toggleExpandAll()),
    vscode.commands.registerCommand('pm.refresh', () => provider.refresh()),
    vscode.commands.registerCommand('pm.openProject', (p?: ManagedProject) =>
      provider.openProject(p)
    ),
    vscode.commands.registerCommand('pm.revealProject', (i?: ProjectItem) =>
      provider.revealProject(i)
    ),
    vscode.commands.registerCommand('pm.setColor', (i?: ProjectItem) => provider.setColor(i)),
    vscode.commands.registerCommand('pm.rename', (i?: ProjectItem) => provider.rename(i)),
    vscode.commands.registerCommand('pm.changeGroup', (i?: ProjectItem) => provider.changeGroup(i)),
    vscode.commands.registerCommand('pm.remove', (i?: ProjectItem) => provider.remove(i)),
    vscode.commands.registerCommand('pm.openDataFile', () => provider.openDataFile())
  );
}

export function deactivate(): void {}
