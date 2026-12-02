import * as sdk from './celeste/celeste.sdk.js';
const NS = 'celeste';
async function staged() {
  try {
    const r = await navigator.storage.getDirectory();
    const d = await (await r.getDirectoryHandle(NS)).getDirectoryHandle('Celeste');
    await d.getFileHandle('staged.json');
    return true;
  } catch { return false; }
}
(async () => {
  if (await staged()) return;
  const res = await fetch('https://pub-1b1256107a7546d291af221c75db982d.r2.dev/0f331cb809ea262c239592c566943f233c4bb83ab80258d0.tar');
  if (!res.ok || !res.body) return;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;padding:12px;background:#1a1a40;color:#fff;font:14px monospace;z-index:99999';
  document.body.appendChild(box);
  box.textContent = 'Installing Celeste from server...';
  try {
    await sdk.importInstall(res.body, {
      namespace: NS,
      onProgress: (f, b) => { box.textContent = `Installing Celeste: ${f} files, ${(b / 1048576).toFixed(0)} MB`; },
    });
    box.textContent = 'Installed. Reloading...';
    location.reload();
  } catch (e) { box.textContent = 'Install failed: ' + e.message; }
})();
// Keep the launcher's Start button enabled whenever an install is in storage.
(async () => {
  if (!(await staged())) return;
  const fix = () => {
    const b = document.querySelector('.launch-btn');
    if (b && b.disabled) b.disabled = false;
  };
  new MutationObserver(fix).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
  fix();
})();
// R2 is the only install route: hide the manual folder pick and zip drop.
(() => {
  const s = document.createElement('style');
  s.textContent = '#pick-folder, .drop-grid { display: none !important; }';
  document.head.appendChild(s);
})();
// Cloud saves through the Cloudflare Worker. Open the site once per browser with #k=YOUR_KEY.
(() => {
  const API = 'https://celeste-saves.aliyevnihadtlb.workers.dev/';
  const NSP = 'celeste';
  const K = { key: 'celeste-sync-key', mark: 'celeste-sync-mark', hash: 'celeste-sync-hash' };
  const m = location.hash.match(/[#&]k=([0-9a-f]+)/i);
  if (m) {
    localStorage.setItem(K.key, m[1]);
    history.replaceState(null, '', location.pathname + location.search);
  }
  const key = localStorage.getItem(K.key);
  if (!key) return;
  const auth = { Authorization: 'Bearer ' + key };
  const hex = async (blob) =>
    [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))]
      .map((b) => b.toString(16).padStart(2, '0')).join('');
  const local = async () => new Response(await sdk.exportSaves({ namespace: NSP })).blob();
  const get = () => fetch(API, { headers: auth, cache: 'no-store' });

  async function push() {
    try {
      const blob = await local();
      if (blob.size < 100) return;
      const h = await hex(blob);
      if (h === localStorage.getItem(K.hash)) return;
      const r = await fetch(API, { method: 'PUT', headers: auth, body: blob });
      if (!r.ok) return console.warn('cloud save upload failed', r.status);
      const g = await get();
      localStorage.setItem(K.hash, h);
      if (g.ok) localStorage.setItem(K.mark, g.headers.get('X-Updated'));
    } catch (e) { console.warn('cloud save upload error', e); }
  }

  async function pull() {
    try {
      const r = await get();
      if (r.status === 403) return console.warn('cloud saves: wrong key');
      if (!r.ok) return;
      const stamp = r.headers.get('X-Updated');
      if (stamp === localStorage.getItem(K.mark)) return;
      const blob = await r.blob();
      const mine = await local();
      const changedLocal = mine.size >= 100 && (await hex(mine)) !== localStorage.getItem(K.hash);
      if (changedLocal && !confirm('This browser and the cloud both have save changes.\n\nOK = use the cloud save\nCancel = keep this browser and overwrite the cloud')) {
        localStorage.setItem(K.mark, stamp);
        localStorage.removeItem(K.hash);
        return;
      }
      await sdk.importSaves(blob, NSP);
      localStorage.setItem(K.mark, stamp);
      localStorage.setItem(K.hash, await hex(await local()));
    } catch (e) { console.warn('cloud save download error', e); }
  }

  (async () => {
    if (await staged()) await pull();
    setInterval(push, 300000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
    addEventListener('pagehide', push);
  })();
})();