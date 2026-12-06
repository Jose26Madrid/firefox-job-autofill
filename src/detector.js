globalThis.jobFieldDetector = (() => {
  const selector = 'input, select, textarea';
  const inspectableTypes = new Set(['text', 'email', 'tel', 'number', 'url', 'date', 'radio']);
  const definitions = {
    firstName: ['given-name', 'nombre', 'first name', 'given name', 'forename'],
    lastName: ['family-name', 'apellido', 'apellidos', 'apellido(s)', 'last name', 'surname', 'family name'],
    fullName: ['name', 'nombre completo', 'full name'],
    email: ['email', 'correo electrónico', 'correo', 'email address', 'e-mail'],
    phone: ['tel', 'teléfono', 'móvil', 'phone', 'phone number', 'mobile', 'telephone'],
    phonePrefix: ['tel-country-code', 'prefijo telefónico', 'phone country code', 'dial code'],
    city: ['address-level2', 'ciudad', 'city', 'localidad', 'town'],
    country: ['country', 'country-name', 'país', 'country of residence'],
    postalCode: ['postal-code', 'código postal', 'postal code', 'zip code', 'postcode'],
    address: ['street-address', 'address-line1', 'calle', 'dirección', 'street', 'street address', 'address line 1'],
    linkedin: ['linkedin', 'perfil de linkedin', 'url del perfil de linkedin', 'linkedin profile', 'linkedin url', 'linkedin profile url', 'urls linkedin'],
    company: ['current company', 'empresa actual'],
    location: ['current location', 'ubicación actual', 'localización actual'],
  };

  function normalize(value) {
    return (value ?? '').replace(/linkedin/gi, 'linkedin')
      .replace(/([a-z])([A-Z])/g, '$1 $2').normalize('NFD')
      .replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  const aliases = new Map(Object.entries(definitions).flatMap(([key, terms]) =>
    terms.map((term) => [normalize(term), key])));
  const sensitive = /\b(?:iban|bic|swift|routing|aba|banco|bancari[oa]s?|bank(?:ing)?|cuenta|account|card|tarjeta|payment|pago|payment details|account number|card number|sort code|cvv|cvc|password|credential|credencial|contrasena|otp|pin|captcha|consent|consentimiento|privacidad|privacy|rgpd|gdpr|credit|debit|security code|codigo de seguridad|one time code|national insurance|social security|passport|pasaporte|dni|nie)\b/;

  const talentFormFields = new Map([
    ['talent_community_sign[name]', 'firstName'],
    ['talent_community_sign[lastName]', 'lastName'],
    ['talent_community_sign[phone]', 'phone'],
    ['talent_community_sign[linkedin]', 'linkedin'],
    ['talent_community_sign[address][postalCode]', 'postalCode'],
    ['talent_community_sign[address][address]', 'address'],
  ]);

  function nearbyLabels(field) {
    const labels = [];
    let item = field;
    // A row with several controls cannot safely supply a shared label.
    for (let depth = 0; depth < 3; depth += 1) {
      const row = item.parentElement;
      if (!row || row.matches('form, fieldset, body')
          || row.querySelectorAll('input:not([type="hidden"]), select, textarea').length !== 1) break;

      for (let text = item.previousSibling; text; text = text.previousSibling) {
        if (text.nodeType === Node.ELEMENT_NODE) {
          if (text.matches('label[for], script, style, button')
              || text.querySelector('label[for], input, select, textarea, button')) break;
          if (!text.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        } else if (text.nodeType !== Node.TEXT_NODE) {
          continue;
        }

        const label = normalize(text.nodeType === Node.TEXT_NODE ? text.textContent : text.innerText);
        if (label && label.length <= 240) labels.push(label);
      }
      if (labels.length) break;
      item = row;
    }
    return labels;
  }

  function labelText(label) {
    const copy = label.cloneNode(true);
    for (const control of copy.querySelectorAll(selector)) control.remove();
    return copy.textContent;
  }

  function signals(field) {
    const references = (field.getAttribute('aria-labelledby') ?? '').trim().split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent).filter(Boolean).join(' ');
    const labels = Array.from(field.labels ?? [], labelText);
    return {
      visible: [references, field.getAttribute('aria-label'), ...labels].map(normalize).filter(Boolean),
      nearby: nearbyLabels(field),
      technical: [field.name, field.id, field.getAttribute('placeholder')].map(normalize).filter(Boolean),
      autocomplete: normalize(field.autocomplete?.trim().split(/\s+/).at(-1)),
    };
  }

  function identify(field, { visible, nearby, technical, autocomplete }) {
    if (['number', 'date', 'radio', 'select-multiple', 'textarea'].includes(field.type)) return null;
    const labels = visible.length ? visible : nearby.filter((label) => aliases.has(label));
    const named = new Set(labels.map((text) => aliases.get(text) ?? (text === 'name' ? 'fullName' : null)).filter(Boolean));
    const standard = aliases.get(autocomplete);
    if (standard) named.add(standard);
    if (field.type === 'email') named.add('email');
    if (named.size === 1) return [...named][0];
    if (labels.length || named.size) return null;
    const fallback = new Set(technical.map((text) => aliases.get(text)).filter(Boolean));
    const structured = talentFormFields.get(field.name);
    if (structured) fallback.add(structured);
    return fallback.size === 1 ? [...fallback][0] : null;
  }

  function identifyQuestion(field, hints) {
    if (['radio', 'select-multiple'].includes(field.type)) return null;
    const labels = hints.visible.length ? hints.visible : hints.nearby;
    const [label, ...otherLabels] = new Set(labels.length ? labels : [normalize(field.placeholder)]);
    if (!label || label.length > 240 || otherLabels.length) return null;
    const identifier = field.name || field.id || '';
    if (identifier.length > 240) return null;
    return JSON.stringify([field.type, identifier, label]);
  }

  function scan() {
    const candidates = [];
    for (const field of document.querySelectorAll(selector)) {
      if (field.matches(':disabled, [readonly]') || field.closest('[inert], [aria-hidden="true"]')) continue;
      if (field instanceof HTMLInputElement && !inspectableTypes.has(field.type)) continue;
      if (!field.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          || !Array.from(field.getClientRects()).some(({ width, height }) => width > 0 && height > 0)) continue;
      const hints = signals(field);
      if (hints.autocomplete.startsWith('cc ')
          || [hints.autocomplete, ...hints.visible, ...hints.nearby, ...hints.technical].some((text) => sensitive.test(text))) continue;
      const key = identify(field, hints);
      candidates.push({ field, key, question: key ? null : identifyQuestion(field, hints) });
    }
    const counts = new Map();
    for (const { question } of candidates) {
      if (question) counts.set(question, (counts.get(question) ?? 0) + 1);
    }
    const forms = new Set(candidates.filter(({ key, question }) => key || question).map(({ field }) => field.form));
    return candidates.filter(({ field }) => forms.has(field.form)).map((candidate) => ({
      ...candidate, question: counts.get(candidate.question) === 1 ? candidate.question : null,
    }));
  }

  function looksLikeCard(value) {
    if (!/^[\d -]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return false;
    const checksum = Array.from(digits).reverse().reduce((sum, digit, index) => {
      const amount = Number(digit) * (index % 2 ? 2 : 1);
      return sum + (amount > 9 ? amount - 9 : amount);
    }, 0);
    return checksum % 10 === 0;
  }

  function safeQuestionValue(value) {
    if (!value || value.length > 4000) return false;
    const compact = value.replace(/[\s-]/g, '');
    if (sensitive.test(normalize(value))
        || /\b[A-Z]{2}\s*\d{2}(?:[\s-]*[A-Z0-9]){11,30}\b/i.test(value)
        || /\d{12,}/.test(compact)
        || looksLikeCard(value)) return false;
    return true;
  }

  function safeValue(key, value) {
    if (value && looksLikeCard(value)) return false;
    if (!value || value.length > 200 || /\b[A-Z]{2}\s*\d{2}(?:[\s-]*[A-Z0-9]){11,30}\b/i.test(value)) return false;
    if (key === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (key === 'linkedin') {
      try {
        const url = new URL(value);
        return url.protocol === 'https:' && ['linkedin.com', 'www.linkedin.com'].includes(url.hostname)
          && !url.username && !url.password && /^\/in\/[^/]+\/?$/.test(url.pathname) && !url.search && !url.hash;
      } catch {
        return false;
      }
    }
    if (key === 'phone' || key === 'phonePrefix') {
      const digits = value.replace(/\D/g, '').length;
      return /^\+?[\d ().-]+$/.test(value) && (key === 'phone' ? digits >= 7 && digits <= 15 : digits <= 4 && digits > 0);
    }
    if (key === 'postalCode') return /^[\p{L}\d][\p{L}\d -]{1,11}$/u.test(value);
    return /\p{L}/u.test(value) && (value.match(/\d/g) ?? []).length < 8;
  }

  function fieldValue(field) {
    if (field instanceof HTMLSelectElement) {
      const option = field.selectedOptions[0];
      return option?.value && !option.matches(':disabled') ? option.label.trim() : '';
    }
    if (field.type === 'radio') return field.checked ? 'checked' : '';
    return field.value.trim();
  }

  function matchingOption(field, answer) {
    const options = Array.from(field.options).filter((option) => option.value && !option.matches(':disabled')
      && (normalize(option.label) === normalize(answer) || normalize(option.value) === normalize(answer)));
    return options.length === 1 ? options[0] : null;
  }

  function resolve(field, key, answer) {
    if (!(key ? safeValue(key, answer) : safeQuestionValue(answer))) return null;
    if (field instanceof HTMLSelectElement) return matchingOption(field, answer)?.value ?? null;
    if ((field.maxLength >= 0 && answer.length > field.maxLength) || answer.length < field.minLength) return null;
    const sample = field.cloneNode();
    sample.value = answer;
    return sample.value === answer && sample.validity.valid ? answer : null;
  }

  function fill(field, value) {
    const prototype = field instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }

  return { scan, safeValue, safeQuestionValue, fieldValue, resolve, fill };
})();
