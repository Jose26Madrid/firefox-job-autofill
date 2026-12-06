(() => {
  if (globalThis.jobApplicationActive) return;
  globalThis.jobApplicationActive = true;
  const detector = globalThis.jobFieldDetector;
  const pagePrefix = 'application:v1:';
  const profilePrefix = 'profile:v1:';
  const keyForPage = () => pagePrefix + location.origin + location.pathname;
  let timer;
  let currentState;
  const answerKey = (pageKey, { key, question }) => key ? profilePrefix + key
    : question ? 'answer:v1:' + JSON.stringify([pageKey, question]) : null;

  function readAnswer({ field, key }) {
    if (!field.validity.valid) return null;
    const value = detector.fieldValue(field);
    return (key ? detector.safeValue(key, value) : detector.safeQuestionValue(value)) ? value : null;
  }

  function storedAnswer(settings, storageKey, key) {
    if (settings[storageKey] || key !== 'fullName') return settings[storageKey];
    const first = settings[profilePrefix + 'firstName'];
    const last = settings[profilePrefix + 'lastName'];
    return first && last ? first + ' ' + last : null;
  }

  async function evaluate(autofill = false, expectedPage) {
    const pageKey = keyForPage();
    if (expectedPage !== undefined && expectedPage !== pageKey) return 0;
    const settings = await browser.storage.local.get(null);
    let filled = 0;
    if (pageKey !== keyForPage()) return 0;
    let state = 'inactive';
    if (settings[pageKey]) {
      const fields = detector.scan();
      if (fields.length) {
        let ready = true;
        for (const item of fields) {
          const { field, key } = item;
          if (!field.isConnected) continue;
          if (detector.fieldValue(field)) {
            ready &&= field.validity.valid;
            continue;
          }
          if (field.type === 'radio' && fields.some(({ field: option }) =>
            option.type === 'radio' && option.name && option.name === field.name
              && option.form === field.form && option.checked)) continue;
          const storageKey = answerKey(pageKey, item);
          const value = storageKey ? detector.resolve(field, key, storedAnswer(settings, storageKey, key)) : null;
          if (value === null) {
            ready = false;
          } else if (autofill) {
            detector.fill(field, value);
            if (field.isConnected && field.value === value && field.validity.valid) filled += 1;
          }
        }
        state = ready ? 'ready' : 'pending';
      }
    }
    if (state !== currentState) {
      await browser.runtime.sendMessage({ action: 'state', state });
      currentState = state;
    }
    return filled;
  }

  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => evaluate().catch(() => {}), 100);
  }

  async function learn(event) {
    if (!event.isTrusted) return;
    const pageKey = keyForPage();
    if (!(await browser.storage.local.get(pageKey))[pageKey] || pageKey !== keyForPage()) return;
    const item = detector.scan().find(({ field }) => field === event.target);
    const storageKey = item && answerKey(pageKey, item);
    if (storageKey) {
      const answer = readAnswer(item);
      if (answer !== null) await browser.storage.local.set({ [storageKey]: answer });
    }
    refresh();
  }

  async function capture(pageKey) {
    if (pageKey !== keyForPage() || !(await browser.storage.local.get(pageKey))[pageKey]
        || pageKey !== keyForPage()) return 0;
    const answers = new Map();
    const conflicts = new Set();
    for (const item of detector.scan()) {
      const storageKey = answerKey(pageKey, item);
      if (!storageKey) continue;
      const answer = readAnswer(item);
      if (answer === null) continue;
      if (answers.has(storageKey) && answers.get(storageKey) !== answer) conflicts.add(storageKey);
      answers.set(storageKey, answer);
    }
    const saved = [...answers].filter(([key]) => !conflicts.has(key));
    if (saved.length) {
      await browser.storage.local.set(Object.fromEntries(saved));
    }
    refresh();
    return saved.length;
  }

  document.addEventListener('change', (event) => learn(event).catch(() => {}), true);
  document.addEventListener('input', refresh, true);
  browser.storage.onChanged.addListener(refresh);
  const observer = new MutationObserver(refresh);
  observer.observe(document.documentElement, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'disabled', 'readonly', 'aria-hidden', 'aria-label', 'aria-labelledby', 'inert', 'name', 'id', 'type', 'placeholder', 'autocomplete'],
  });
  browser.runtime.onMessage.addListener((message) => {
    if (message?.action === 'capture') return capture(message.page);
    if (message?.action === 'fill') {
      return evaluate(true, message.page).then((filled) => {
        refresh();
        return filled;
      });
    }
  });
  window.addEventListener('pageshow', () => { currentState = undefined; refresh(); });
  window.addEventListener('popstate', refresh);
  refresh();
})();
