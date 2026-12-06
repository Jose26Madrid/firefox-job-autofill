const contentFiles = ['src/detector.js', 'src/application.js'];
const enableMenu = 'enable-application';
const disableMenu = 'disable-application';
const activationPopup = 'popup/activate.html';

function applicationUrl(tabUrl) {
  const url = new URL(tabUrl);
  return ['http:', 'https:'].includes(url.protocol) ? url : null;
}

function pageKey(url) {
  return 'application:v1:' + url.origin + url.pathname;
}

async function scriptId(key) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return 'application-' + Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function createMenus() {
  await browser.menus.removeAll();
  for (const [id, title] of [
    [enableMenu, 'Guardar campos compatibles de esta página'],
    [disableMenu, 'Desactivar esta página de candidatura'],
  ]) {
    browser.menus.create({ id, title, contexts: ['action'] }, () => {
      if (browser.runtime.lastError) console.error(browser.runtime.lastError.message);
    });
  }
}

function registerMenus() {
  createMenus().catch((error) => console.error(error));
}

browser.runtime.onInstalled.addListener(registerMenus);
browser.runtime.onStartup.addListener(registerMenus);

browser.menus.onClicked.addListener(async (info, tab) => {
  const url = applicationUrl(tab?.url ?? 'about:blank');
  if (!url || tab?.id === undefined) return;

  try {
    const key = pageKey(url);
    const host = url.protocol + '//' + url.hostname;
    if (info.menuItemId === enableMenu) {
      // Firefox requires this request to occur directly in the user gesture.
      if (!await browser.permissions.request({ origins: [host + '/*'] })) return;
      const { saved } = await activatePage(tab.id, url);
      await browser.action.setTitle({
        tabId: tab.id,
        title: saved ? 'Firefox Job Autofill · Campos guardados: ' + saved : 'Firefox Job Autofill · No hay campos compatibles rellenados',
      });
    } else if (info.menuItemId === disableMenu) {
      await browser.storage.local.remove(key);
      const id = await scriptId(key);
      const registered = await browser.scripting.getRegisteredContentScripts({ ids: [id] });
      if (registered.length) await browser.scripting.unregisterContentScripts({ ids: [id] });
      const registrations = await browser.scripting.getRegisteredContentScripts();
      if (!registrations.some((entry) => entry.matches.some((match) => match.startsWith(host + '/')))) {
        await browser.permissions.remove({ origins: [host + '/*'] });
      }
      await setState(tab.id, 'inactive');
    }
  } catch {
    await browser.action.setTitle({ tabId: tab.id, title: 'Firefox Job Autofill · No se pudo cambiar la activación' }).catch(() => {});
  }
});

async function activatePage(tabId, url) {
  const key = pageKey(url);
  const host = url.protocol + '//' + url.hostname;
  const current = applicationUrl((await browser.tabs.get(tabId)).url ?? 'about:blank');
  if (!current || pageKey(current) !== key) throw new Error('La pestaña ha cambiado.');
  const id = await scriptId(key);
  const registered = await browser.scripting.getRegisteredContentScripts({ ids: [id] });
  if (!registered.length) {
    await browser.scripting.registerContentScripts([{
      id, matches: [host + url.pathname + '*'], js: contentFiles,
      runAt: 'document_idle', persistAcrossSessions: true,
    }]);
  }
  await browser.storage.local.set({ [key]: true });
  await browser.scripting.executeScript({ target: { tabId }, files: contentFiles });
  const saved = await browser.tabs.sendMessage(tabId, { action: 'capture', page: key }, { frameId: 0 });
  return { saved };
}

browser.action.onClicked.addListener(({ id }) => {
  if (id !== undefined) browser.tabs.sendMessage(id, { action: 'fill' }, { frameId: 0 }).catch(() => {});
});

async function fillExistingPage(tabId, url) {
  const key = pageKey(url);
  const current = applicationUrl((await browser.tabs.get(tabId)).url ?? 'about:blank');
  if (!current || pageKey(current) !== key || !(await browser.storage.local.get(key))[key]) return false;
  await browser.scripting.executeScript({ target: { tabId }, files: contentFiles });
  await browser.tabs.sendMessage(tabId, { action: 'fill', page: key }, { frameId: 0 });
  return true;
}

async function setState(tabId, state) {
  await browser.action.setPopup({ tabId, popup: state === 'inactive' ? activationPopup : '' });
  if (state === 'inactive') {
    await browser.action.setIcon({ tabId, path: 'icons/circle.svg' });
  } else {
    const imageData = {};
    for (const size of [16, 32]) {
      const canvas = new OffscreenCanvas(size, size);
      const context = canvas.getContext('2d');
      context.beginPath();
      context.arc(size / 2, size / 2, size * 0.41, 0, Math.PI * 2);
      context.fillStyle = state === 'ready' ? '#15803d' : '#dc2626';
      context.fill();
      context.strokeStyle = '#fff';
      context.lineWidth = size / 20;
      context.stroke();
      imageData[size] = context.getImageData(0, 0, size, size);
    }
    await browser.action.setIcon({ tabId, imageData });
  }
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (['activate', 'fill-current'].includes(message?.action) && sender.url === browser.runtime.getURL(activationPopup)) {
    const url = applicationUrl(message.page ?? 'about:blank');
    if (!url || !Number.isInteger(message.tabId)) return;
    if (message.action === 'activate') {
      return activatePage(message.tabId, url).then(async ({ saved }) => {
        const filled = await browser.tabs.sendMessage(message.tabId, {
          action: 'fill', page: pageKey(url),
        }, { frameId: 0 });
        return { saved, filled };
      });
    }
    return fillExistingPage(message.tabId, url);
  }
  if (sender.tab?.id === undefined || sender.frameId !== 0 || message?.action !== 'state') return;
  if (['inactive', 'ready', 'pending'].includes(message.state)) {
    return setState(sender.tab.id, message.state).catch(() => {});
  }
});
