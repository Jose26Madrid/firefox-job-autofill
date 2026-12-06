const status = document.querySelector('#status');
const button = document.querySelector('#activate');

async function initialize() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined || !tab.url) return;
  const url = new URL(tab.url);
  if (!['http:', 'https:'].includes(url.protocol)) return;
  const hostPattern = url.protocol + '//' + url.hostname + '/*';
  const page = url.origin + url.pathname;
  const key = 'application:v1:' + page;
  const settings = await browser.storage.local.get(null);
  const hasSavedFields = Object.keys(settings).some((entry) => entry.startsWith('profile:v1:') || entry.startsWith('answer:v1:'));
  if (settings[key] && hasSavedFields
      && await browser.permissions.contains({ origins: [hostPattern] })) {
    const filled = await browser.runtime.sendMessage({ action: 'fill-current', tabId: tab.id, page });
    if (filled) {
      window.close();
      return;
    }
  }

  status.textContent = 'Activa esta página si contiene una candidatura. La extensión guardará los campos compatibles ya escritos y rellenará los vacíos con respuestas guardadas.';
  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!await browser.permissions.request({ origins: [hostPattern] })) {
        status.textContent = 'Firefox no ha concedido acceso a esta página.';
        return;
      }
      const { saved, filled } = await browser.runtime.sendMessage({
        action: 'activate', tabId: tab.id, page,
      });
      status.textContent = saved || filled
        ? 'Candidatura activada. Guardados: ' + saved + ' · Rellenados: ' + filled + '.'
        : 'Candidatura activada. Escribe un valor y sal del campo para guardarlo.';
    } catch (error) {
      status.textContent = 'No se pudo activar esta página. ' + error.message;
    } finally {
      button.disabled = false;
    }
  });
}

initialize().catch(() => {
  status.textContent = 'No se pudo leer la pestaña activa.';
});
