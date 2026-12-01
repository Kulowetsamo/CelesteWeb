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