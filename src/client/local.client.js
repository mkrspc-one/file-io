// The files on this computer, opened in place. In the desktop app they come through window.desktop.files once the person
// has agreed in the app's own dialog; in Chrome and Edge, through folders the person picks with the File System Access
// API, which the browser itself asks about. Nothing here talks to the Filesystem One server: a local file reaches the
// server only when the page uploads it with fileService.

const bridge = () => (typeof window !== 'undefined' ? window.desktop?.files || null : null);
const canPick = () => typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
const CHUNK = 4 * 1024 * 1024;
const DB_NAME = 'fsone-local';
const STORE = 'folders';

const plainError = (error) => {
  const message = String(error?.message || error || 'Something went wrong.').replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  const plain = new Error(message);
  plain.notAllowed = /may not open the files/.test(message);
  return plain;
};
const asked = async (work) => {
  try { return await work(); } catch (error) { throw plainError(error); }
};

let desktopState = null;
const stateOf = async () => {
  if (!desktopState) desktopState = await asked(() => bridge().state());
  return desktopState;
};

// ─── Folders picked in the browser, kept in this browser only ──────────────

const openDb = () => new Promise((resolve, reject) => {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
const inStore = async (mode, work) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const store = db.transaction(STORE, mode).objectStore(STORE);
    const request = work(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};
const pickedFolders = () => inStore('readonly', (store) => store.getAll());

const handleAt = async (localPath, kind = 'any') => {
  const [id, ...parts] = localPath.split('/').filter(Boolean);
  const root = await inStore('readonly', (store) => store.get(id));
  if (!root) throw new Error('That folder is no longer chosen in this browser.');
  if ((await root.handle.queryPermission({ mode: 'readwrite' })) !== 'granted') {
    const error = new Error(`Allow this browser to open "${root.name}" again.`);
    error.notAllowed = true;
    throw error;
  }
  let handle = root.handle;
  for (let at = 0; at < parts.length; at += 1) {
    const last = at === parts.length - 1;
    if (last && kind !== 'directory') {
      try { handle = await handle.getFileHandle(parts[at]); continue; } catch (error) { if (kind === 'file') throw error; }
    }
    handle = await handle.getDirectoryHandle(parts[at]);
  }
  return handle;
};

const browserEntry = async (handle, localPath) => {
  if (handle.kind === 'directory') return { name: handle.name, path: localPath, dir: true, size: 0, modified: null };
  const file = await handle.getFile();
  return { name: handle.name, path: localPath, dir: false, size: file.size, modified: new Date(file.lastModified).toISOString() };
};

const copyHandle = async (handle, folder, name) => {
  if (handle.kind === 'file') {
    const target = await folder.getFileHandle(name, { create: true });
    const writable = await target.createWritable();
    await writable.write(await handle.getFile());
    await writable.close();
    return;
  }
  const target = await folder.getDirectoryHandle(name, { create: true });
  for await (const [childName, child] of handle.entries()) await copyHandle(child, target, childName);
};

const exists = async (folder, name) => {
  try { await folder.getFileHandle(name); return true; } catch { /* not a file */ }
  try { await folder.getDirectoryHandle(name); return true; } catch { return false; }
};

const freeName = async (folder, name) => {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let count = 2; ; count += 1) {
    const candidate = `${stem} (${count})${ext}`;
    if (!(await exists(folder, candidate))) return candidate;
  }
};

// ─── Paths ───────────────────────────────────────────────────────────────────

const isWindows = () => (desktopState ? desktopState.platform === 'win32' : /Windows/.test(navigator.userAgent));

const localFiles = {
  // 'desktop' in the desktop app, 'browser' where folders can be picked, otherwise null.
  mode() {
    if (bridge()) return 'desktop';
    if (canPick()) return 'browser';
    return null;
  },

  async state() {
    const mode = this.mode();
    if (mode === 'desktop') {
      desktopState = null;
      return { mode, ...(await stateOf()) };
    }
    if (mode === 'browser') {
      const folders = await pickedFolders().catch(() => []);
      return { mode, allowed: folders.length > 0, folders: folders.map(({ id, name }) => ({ id, name })) };
    }
    return { mode: null, allowed: false };
  },

  // Desktop: the app asks in its own dialog. Browser: the person picks a folder, which the browser asks about.
  async allow() {
    if (this.mode() === 'desktop') {
      const allowed = await asked(() => bridge().allow());
      desktopState = null;
      return allowed;
    }
    return Boolean(await this.pickFolder());
  },

  async withdraw() {
    if (this.mode() === 'desktop') {
      await asked(() => bridge().withdraw());
      desktopState = null;
      return false;
    }
    const folders = await pickedFolders().catch(() => []);
    for (const folder of folders) await inStore('readwrite', (store) => store.delete(folder.id));
    return false;
  },

  async pickFolder() {
    let handle;
    try {
      handle = await window.showDirectoryPicker({ id: 'fsone-local', mode: 'readwrite' });
    } catch (error) {
      if (error?.name === 'AbortError') return null;
      throw error;
    }
    const folders = await pickedFolders();
    for (const folder of folders) if (await folder.handle.isSameEntry(handle)) return folder.id;
    const taken = new Set(folders.map((folder) => folder.id));
    const base = handle.name.replace(/[/\\]/g, '-') || 'Folder';
    let id = base;
    for (let count = 2; taken.has(id); count += 1) id = `${base} (${count})`;
    await inStore('readwrite', (store) => store.put({ id, name: handle.name, handle }));
    return id;
  },

  async forgetFolder(id) {
    await inStore('readwrite', (store) => store.delete(id));
  },

  // A browser folder the browser has stopped allowing is allowed again here; it must follow a click.
  async allowAgain(localPath) {
    const id = localPath.split('/').filter(Boolean)[0];
    const root = await inStore('readonly', (store) => store.get(id));
    return root ? (await root.handle.requestPermission({ mode: 'readwrite' })) === 'granted' : false;
  },

  // The part of the page's address after /computer for a path, and back.
  toUrl(localPath) {
    if (this.mode() !== 'desktop') return '/computer/' + localPath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
    if (isWindows()) return '/computer/' + localPath.replace(/\\+$/, '').split('\\').filter(Boolean).map((part, at) => (at === 0 ? part : encodeURIComponent(part))).join('/');
    return '/computer/_' + localPath.split('/').filter(Boolean).map((part) => '/' + encodeURIComponent(part)).join('');
  },

  fromUrl(pathname) {
    const rest = pathname.replace(/^\/computer\/?/, '').replace(/\/+$/, '');
    if (!rest) return null;
    const parts = rest.split('/').map((part) => decodeURIComponent(part));
    if (this.mode() !== 'desktop') return parts.join('/');
    if (isWindows()) return parts.length === 1 ? parts[0] + '\\' : parts.join('\\');
    return '/' + parts.slice(1).join('/');
  },

  separator() {
    return this.mode() === 'desktop' && isWindows() ? '\\' : '/';
  },

  nameOf(localPath) {
    const parts = localPath.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] || localPath;
  },

  join(folder, name) {
    const sep = this.separator();
    return folder.endsWith(sep) || folder.endsWith('/') ? folder + name : folder + sep + name;
  },

  parentOf(localPath) {
    if (this.mode() !== 'desktop') {
      const parts = localPath.split('/').filter(Boolean);
      return parts.length > 1 ? parts.slice(0, -1).join('/') : null;
    }
    if (isWindows()) {
      const parts = localPath.replace(/\\+$/, '').split('\\');
      if (parts.length <= 1) return null;
      return parts.length === 2 ? parts[0] + '\\' : parts.slice(0, -1).join('\\');
    }
    if (localPath === '/') return null;
    return localPath.replace(/\/[^/]+\/?$/, '') || '/';
  },

  // ─── Reading ───────────────────────────────────────────────────────────────

  // Drives and home folders in the desktop app; the picked folders in the browser.
  async roots() {
    if (this.mode() === 'desktop') return asked(() => bridge().roots());
    const folders = await pickedFolders();
    return Promise.all(folders.map(async ({ id, name, handle }) => ({
      name, path: id, kind: 'folder',
      allowed: (await handle.queryPermission({ mode: 'readwrite' })) === 'granted'
    })));
  },

  async list(folder) {
    if (this.mode() === 'desktop') return asked(() => bridge().list(folder));
    const handle = await handleAt(folder, 'directory');
    const entries = [];
    for await (const [name, child] of handle.entries()) entries.push(await browserEntry(child, folder + '/' + name).catch(() => null));
    return entries.filter(Boolean);
  },

  async stat(localPath) {
    if (this.mode() === 'desktop') return asked(() => bridge().stat(localPath));
    if (!localPath.includes('/')) {
      const root = await inStore('readonly', (store) => store.get(localPath));
      if (!root) throw new Error('That folder is no longer chosen in this browser.');
      return { name: root.name, path: localPath, dir: true, size: 0, modified: null };
    }
    return browserEntry(await handleAt(localPath), localPath);
  },

  // An address the page's own viewers can read the file from; in the desktop app it streams and answers ranges.
  async urlOf(localPath) {
    if (this.mode() === 'desktop') return (await stateOf()).base + encodeURIComponent(localPath);
    return URL.createObjectURL(await (await handleAt(localPath, 'file')).getFile());
  },

  async readBlob(localPath) {
    if (this.mode() === 'desktop') {
      const response = await fetch((await stateOf()).base + encodeURIComponent(localPath));
      if (!response.ok) throw new Error(response.status === 403 ? 'Filesystem One may not open this file.' : 'The file could not be read.');
      return response.blob();
    }
    return (await handleAt(localPath, 'file')).getFile();
  },

  async readText(localPath) {
    if (this.mode() === 'desktop') return asked(() => bridge().readText(localPath));
    return (await (await handleAt(localPath, 'file')).getFile()).text();
  },

  // ─── Writing ───────────────────────────────────────────────────────────────

  // Each write answers { conflict: true } when a file is already there, unless overwrite is set.
  async writeText(localPath, text, { overwrite = true } = {}) {
    if (this.mode() === 'desktop') return asked(() => bridge().writeText(localPath, text, { overwrite }));
    return this.writeBlob(localPath, new Blob([text], { type: 'text/plain' }), { overwrite });
  },

  async writeBlob(localPath, blob, { overwrite = true, onProgress = null } = {}) {
    if (this.mode() === 'desktop') {
      const open = await asked(() => bridge().writeOpen(localPath, { overwrite }));
      if (open.conflict) return open;
      try {
        for (let at = 0; at < blob.size; at += CHUNK) {
          await asked(() => blob.slice(at, at + CHUNK).arrayBuffer().then((chunk) => bridge().writeChunk(open.id, chunk)));
          onProgress?.(Math.min(100, Math.round(((at + CHUNK) / blob.size) * 100)));
        }
        return await asked(() => bridge().writeClose(open.id, true));
      } catch (error) {
        await bridge().writeClose(open.id, false).catch(() => {});
        throw error;
      }
    }
    const folder = await handleAt(this.parentOf(localPath), 'directory');
    const name = this.nameOf(localPath);
    if (!overwrite && (await exists(folder, name))) return { conflict: true, path: localPath };
    const handle = await folder.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    onProgress?.(100);
    return browserEntry(handle, localPath);
  },

  // A Word document is written from the editor's HTML; only the desktop app can make the .docx.
  canWriteDocx() {
    return this.mode() === 'desktop';
  },

  async writeDocx(localPath, html) {
    return asked(() => bridge().writeDocx(localPath, html, { overwrite: true }));
  },

  async mkdir(folder, name) {
    if (this.mode() === 'desktop') return asked(() => bridge().mkdir(folder, name));
    const parent = await handleAt(folder, 'directory');
    if (await exists(parent, name)) return { conflict: true };
    await parent.getDirectoryHandle(name, { create: true });
    return { name, path: folder + '/' + name, dir: true };
  },

  // Rename, move and copy take onConflict: 'keepBoth' or 'replace'; without it a name already there is a conflict.
  async rename(localPath, name, options = {}) {
    if (this.mode() === 'desktop') return asked(() => bridge().rename(localPath, name, options));
    return this.move(localPath, this.parentOf(localPath), { ...options, name });
  },

  async move(localPath, toFolder, options = {}) {
    if (this.mode() === 'desktop') return asked(() => bridge().move(localPath, toFolder, options));
    const result = await this.copy(localPath, toFolder, options);
    if (result.conflict) return result;
    const parent = await handleAt(this.parentOf(localPath), 'directory');
    await parent.removeEntry(this.nameOf(localPath), { recursive: true });
    return result;
  },

  async copy(localPath, toFolder, { onConflict, name: wanted } = {}) {
    if (this.mode() === 'desktop') return asked(() => bridge().copy(localPath, toFolder, { onConflict, name: wanted }));
    if ((toFolder + '/').startsWith(localPath + '/')) throw new Error('A folder cannot be copied into itself.');
    const handle = await handleAt(localPath);
    const folder = await handleAt(toFolder, 'directory');
    let name = wanted || this.nameOf(localPath);
    if (await exists(folder, name)) {
      if (onConflict === 'keepBoth') name = await freeName(folder, name);
      else if (onConflict !== 'replace') return { conflict: true };
      else await folder.removeEntry(name, { recursive: true });
    }
    await copyHandle(handle, folder, name);
    return { path: toFolder + '/' + name };
  },

  // Deleting sends an item to the Recycle Bin or Trash. A browser has no bin and deletes for good, so it is not offered there.
  canTrash() {
    return this.mode() === 'desktop';
  },

  async trash(localPath) {
    if (this.mode() !== 'desktop') throw new Error('Deleting files on this computer needs the desktop app.');
    return asked(() => bridge().trash(localPath));
  },

  // ─── Watching and the system ─────────────────────────────────────────────

  // Calls back when something in the folder changes. A browser without FileSystemObserver looks again every few seconds.
  watch(folder, onChange) {
    if (this.mode() === 'desktop') {
      let id = null;
      let stopped = false;
      const stopListening = bridge().onChanged((change) => { if (change.id === id) onChange(); });
      bridge().watch(folder).then((watchId) => {
        id = watchId;
        if (stopped) bridge().unwatch(watchId).catch(() => {});
      }).catch(() => {});
      return () => {
        stopped = true;
        stopListening();
        if (id) bridge().unwatch(id).catch(() => {});
      };
    }
    let last = null;
    const look = async () => {
      if (document.hidden) return;
      const entries = await this.list(folder).catch(() => null);
      if (!entries) return;
      const now = entries.map((entry) => `${entry.name}:${entry.size}:${entry.modified}`).sort().join('|');
      if (last !== null && now !== last) onChange();
      last = now;
    };
    look();
    const timer = setInterval(look, 4000);
    return () => clearInterval(timer);
  },

  canUseSystem() {
    return this.mode() === 'desktop';
  },

  reveal(localPath) {
    return asked(() => bridge().reveal(localPath));
  },

  openWithSystem(localPath) {
    return asked(() => bridge().openWithSystem(localPath));
  },

  // Files the system handed to the desktop app (double-click, Open with), each opened in place.
  takeOpened() {
    return bridge() ? asked(() => bridge().takeOpened()) : Promise.resolve([]);
  },

  onOpened(listener) {
    return bridge()?.onOpened ? bridge().onOpened(listener) : () => {};
  },

  // The path of a file dragged in from File Explorer or Finder (desktop app only).
  pathOfDropped(file) {
    return bridge()?.pathOf ? bridge().pathOf(file) : null;
  }
};

export default localFiles;
