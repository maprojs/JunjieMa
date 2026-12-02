(() => {
  const dictionaryUrl = new URL('../files/content/lang/zh.json', document.currentScript.src);
  const storageKey = 'junjie-ma-language';
  const languages = { en: 'en', zh: 'zh-Hans' };
  const toggle = document.querySelector('.language-switch');
  const skipped = 'script, style, template, noscript, .research-card :is(h3, author, cjt), :is(#pubmedPapers, #cnkiPapers) jt';
  const attributes = ['aria-label', 'title', 'alt', 'content', 'href', 'download', 'data-modal-title', 'data-pdf-title'];
  const originalTexts = new WeakMap();
  const originalAttributes = new WeakMap();
  const linkedParagraphs = new WeakMap();
  const bindings = new WeakMap();
  let language = 'en';
  let dictionary, trimmedDictionary, pendingDictionary;
  let scrollAnchorFrame;

  function supported(value) {
    return Object.hasOwn(languages, value) ? value : null;
  }

  function requestedLanguage() {
    const explicit = supported(new URL(location.href).searchParams.get('lang'));
    if (explicit) return explicit;
    try {
      const saved = supported(localStorage.getItem(storageKey));
      if (saved) return saved;
    } catch {
      // Browser language preferences remain available when storage is blocked.
    }
    const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const preference of preferences) {
      const match = supported(preference?.split('-')[0].toLowerCase());
      if (match) return match;
    }
    return 'en';
  }

  function translate(source, values = {}) {
    const message = language === 'zh' ? dictionary.get(source) ?? source : source;
    return message.replace(/\{(\w+)\}/g, (match, name) =>
      Object.hasOwn(values, name) ? String(values[name]) : match
    );
  }

  function translateLiteral(source) {
    if (language !== 'zh') return source;
    const exact = dictionary.get(source);
    if (exact !== undefined) return exact;
    const key = source.trim();
    const translation = trimmedDictionary.get(key);
    return translation === undefined ? source : source.replace(key, () => translation);
  }

  function write(element, attribute, message) {
    if (attribute === 'text') {
      if (element.textContent !== message) element.textContent = message;
    } else if (element.getAttribute(attribute) !== message) {
      element.setAttribute(attribute, message);
    }
  }

  function applyText(node) {
    const previous = originalTexts.get(node);
    const source = previous?.rendered === node.data ? previous.source : node.data;
    const rendered = translateLiteral(source);
    if (rendered !== node.data) node.data = rendered;
    if (source !== rendered) originalTexts.set(node, { source, rendered });
    else originalTexts.delete(node);
  }

  function applyAttributes(element, bound) {
    const saved = originalAttributes.get(element) ?? new Map();
    for (const attribute of attributes) {
      if (bound?.has(attribute)) continue;
      const current = element.getAttribute(attribute);
      if (current === null) continue;
      const previous = saved.get(attribute);
      const source = previous?.rendered === current ? previous.source : current;
      const rendered = translateLiteral(source);
      write(element, attribute, rendered);
      if (source !== rendered) saved.set(attribute, { source, rendered });
      else saved.delete(attribute);
    }
    if (saved.size) originalAttributes.set(element, saved);
    else originalAttributes.delete(element);
  }

  // A paragraph with links can match as a sentence. {1}, {2}, ... refer to its links in English order.
  function applyLinkedParagraph(element) {
    let paragraph = linkedParagraphs.get(element);
    if (!paragraph) {
      const links = [...element.children];
      if (!links.length || links.some(link => link.tagName !== 'A') || !dictionary) return;
      const nodes = [...element.childNodes];
      const source = nodes.map(node => node.nodeType === Node.TEXT_NODE
        ? node.data : '{' + (links.indexOf(node) + 1) + '}').join('').trim().replace(/\s+/g, ' ');
      if (!dictionary.has(source)) return;
      paragraph = { links, nodes, source, language: 'en' };
      linkedParagraphs.set(element, paragraph);
    }
    if (paragraph.language === language) return;
    const parts = translate(paragraph.source).split(/\{(\d+)\}/g);
    const slots = parts.filter((_, index) => index % 2);
    const valid = slots.length === paragraph.links.length
      && new Set(slots).size === slots.length
      && slots.every(slot => paragraph.links[Number(slot) - 1]);
    const children = language === 'zh' && valid
      ? parts.map((part, index) => index % 2 ? paragraph.links[Number(part) - 1] : part)
      : paragraph.nodes;
    const focused = element.contains(document.activeElement) ? document.activeElement : null;
    element.replaceChildren(...children);
    focused?.focus({ preventScroll: true });
    paragraph.language = language;
  }

  function apply(node = document) {
    if (node.nodeType === Node.TEXT_NODE) {
      applyText(node);
      return;
    }
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.matches(skipped)) return;
      const bound = bindings.get(node);
      if (node !== toggle) applyAttributes(node, bound);
      for (const [attribute, { source, values }] of bound ?? []) {
        write(node, attribute, translate(source, values));
      }
      if (bound?.has('text')) return;
      if (node.tagName === 'P') applyLinkedParagraph(node);
      if (node.hasAttribute('data-article')) {
        write(node, 'data-article-label', translate(node.dataset.article));
      }
    }
    node.childNodes.forEach(child => apply(child));
  }

  function sourceText(element) {
    return [...element.childNodes].map(node => originalTexts.get(node)?.source ?? node.textContent).join('').trim();
  }

  // Reformat a running message (such as citation progress) on language changes.
  function bind(element, source, values, attribute = 'text') {
    if (source === null) {
      const bound = bindings.get(element);
      bound?.delete(attribute);
      if (!bound?.size) bindings.delete(element);
    } else {
      if (!bindings.has(element)) bindings.set(element, new Map());
      bindings.get(element).set(attribute, { source, values });
    }
    write(element, attribute, source === null ? '' : translate(source, values));
  }

  function updateLinks() {
    const current = new URL(location.href);
    const explicit = supported(current.searchParams.get('lang'));
    for (const link of document.querySelectorAll('[data-site-link]')) {
      const target = new URL(link.href);
      if (explicit || language !== 'en') target.searchParams.set('lang', language);
      else target.searchParams.delete('lang');
      if (link.href !== target.href) link.href = target.href;
    }
    const next = language === 'en' ? 'zh' : 'en';
    current.searchParams.set('lang', next);
    toggle.href = current.href;
    toggle.lang = toggle.hreflang = languages[next];
    toggle.title = next === 'zh' ? '中文' : 'English';
    toggle.setAttribute('aria-label', next === 'zh' ? '切换到中文' : 'Switch to English');
  }

  function render(requested) {
    language = requested === 'zh' && dictionary ? 'zh' : 'en';
    document.documentElement.lang = languages[language];
    apply();
    updateLinks();
    document.dispatchEvent(new Event('site:language-changed'));
  }

  function loadDictionary() {
    if (dictionary) return Promise.resolve(true);
    if (!pendingDictionary) {
      pendingDictionary = fetch(dictionaryUrl, { signal: AbortSignal.timeout(8000) })
        .then(response => {
          if (!response.ok) throw new Error('HTTP ' + response.status);
          return response.json();
        })
        .then(messages => {
          const entries = Object.entries(messages);
          trimmedDictionary = new Map(entries.map(([source, target]) => [source.trim(), target.trim()]));
          dictionary = new Map(entries);
          return true;
        })
        .catch(error => {
          console.error('Could not load the Chinese site dictionary:', error);
          return false;
        })
        .finally(() => { pendingDictionary = null; });
    }
    return pendingDictionary;
  }

  const initial = requestedLanguage();
  const ready = (initial === 'zh' ? loadDictionary() : Promise.resolve()).then(() => render(initial));
  window.siteI18n = { apply, bind, sourceText, translate, ready };

  toggle.addEventListener('click', async event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    await ready;
    const next = language === 'en' ? 'zh' : 'en';
    if (next === 'zh' && !await loadDictionary()) return;
    const target = new URL(location.href);
    target.searchParams.set('lang', next);
    history.replaceState(history.state, '', target);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // The URL carries the selection when storage is unavailable.
    }
    const { scrollX, scrollY } = window;
    const root = document.documentElement;
    // Suspend automatic scroll anchoring while translated text changes height.
    root.classList.add('language-switching');
    render(next);
    window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
    cancelAnimationFrame(scrollAnchorFrame);
    scrollAnchorFrame = requestAnimationFrame(() => {
      scrollAnchorFrame = requestAnimationFrame(() => {
        // Finish laying out the translated content before restoring anchoring.
        void document.body.offsetHeight;
        root.classList.remove('language-switching');
      });
    });
  });
  window.addEventListener('popstate', async () => {
    await ready;
    const requested = requestedLanguage();
    if (requested === 'zh') await loadDictionary();
    if (requested !== language) render(requested);
    else updateLinks();
  });
  window.addEventListener('hashchange', updateLinks);
  document.addEventListener('research:query-updated', updateLinks);
})();
