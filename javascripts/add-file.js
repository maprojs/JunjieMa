// Include trusted HTML fragments in place. A filepath may end with #id to select one element.
(() => {
  const siteRoot = new URL('../', document.currentScript.src);
  const selector = 'add-file, addfile';
  const pending = new WeakMap();

  function readFile(element) {
    if (pending.has(element)) return pending.get(element);
    const request = (async () => {
      const filepath = element.getAttribute('filepath')?.trim();
      if (!filepath) throw new Error('add-file requires a filepath');
      const url = new URL(filepath, document.baseURI);
      const id = decodeURIComponent(url.hash.slice(1));
      url.hash = '';
      const response = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`${filepath}: HTTP ${response.status}`);
      const template = document.createElement('template');
      template.innerHTML = await response.text();
      // Shared fragments use /files/ for paths within this site's directory.
      for (const attribute of ['href', 'src', 'data-modal-file']) {
        for (const target of template.content.querySelectorAll(`[${attribute}^="/files/"]`)) {
          target.setAttribute(attribute, new URL(target.getAttribute(attribute).slice(1), siteRoot).href);
        }
      }
      if (!id) return template.content;
      const fragment = template.content.getElementById(id);
      if (!fragment) throw new Error(`Element "#${id}" not found in ${filepath}`);
      return fragment;
    })();
    pending.set(element, request);
    request.finally(() => pending.delete(element)).catch(() => {});
    return request;
  }

  window.loadAddFiles = async (root = document, { prepare, automatic = false } = {}) => {
    const elements = [
      ...(root.matches?.(selector) ? [root] : []),
      ...root.querySelectorAll(selector)
    ].filter(element => !automatic || !element.hasAttribute('data-manual'));
    elements.forEach(element => element.setAttribute('aria-busy', 'true'));
    try {
      const fragments = await Promise.all(elements.map(readFile));
      await window.siteI18n.ready;
      fragments.forEach(fragment => window.siteI18n.apply(fragment));
      if (prepare) fragments.forEach((fragment, index) => prepare(fragment, elements[index]));
      elements.forEach((element, index) => element.replaceWith(fragments[index]));
      return elements.length;
    } finally {
      elements.forEach(element => element.removeAttribute('aria-busy'));
    }
  };

  async function autoLoad() {
    try {
      await window.loadAddFiles(document, { automatic: true });
    } catch (error) {
      console.error('Failed to include HTML:', error);
      document.querySelectorAll(selector).forEach(element => {
        if (element.hasAttribute('data-manual')) return;
        const message = document.createElement('span');
        window.siteI18n.bind(message, 'Content could not be loaded.');
        const retry = document.createElement('button');
        retry.type = 'button';
        window.siteI18n.bind(retry, 'Retry');
        retry.addEventListener('click', autoLoad, { once: true });
        element.replaceChildren(message, ' ', retry);
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoLoad);
  else autoLoad();
})();
