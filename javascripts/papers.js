// Every tie ends at the immutable source position, never the last rendered order.
function comparePaperRecords(a, b, mode) {
  const chronological = () => b.year - a.year
    || Number(a.language === 'cnkiPapers') - Number(b.language === 'cnkiPapers')
    || (a.language === 'pubmedPapers' ? b.pmid - a.pmid : 0)
    || a.index - b.index;
  if (mode === 'default') return a.index - b.index;
  if (mode === 'impact' || mode === 'citations') {
    const key = mode === 'impact' ? 'impact' : 'citations';
    const validA = Number.isFinite(a[key]) && a[key] >= 0;
    const validB = Number.isFinite(b[key]) && b[key] >= 0;
    if (validA !== validB) return validA ? -1 : 1;
    if (validA && a[key] !== b[key]) return b[key] - a[key];
  }
  return chronological();
}

function initializePaperPagination() {
  // Keep journal metrics editable as plain <jif>IF=5.5, Q1</jif> in HTML.
  document.querySelectorAll('.research-page :is(#pubmedPapers, #cnkiPapers) .research-card jif').forEach(badge => {
    if (badge.classList.contains('journal-metrics')) return;
    const metrics = badge.textContent.trim().match(/^(IF\s*=\s*\d+(?:\.\d+)?),\s*(Q[1-4]|N\/A)$/i);
    if (!metrics) return;

    const impact = document.createElement('span');
    impact.className = 'journal-impact';
    impact.textContent = metrics[1].replace(/\s/g, '').toUpperCase();

    const quartile = document.createElement('span');
    quartile.className = 'journal-quartile';
    quartile.dataset.quartile = metrics[2].toUpperCase();
    quartile.textContent = quartile.dataset.quartile;

    badge.classList.add('journal-metrics');
    badge.replaceChildren(impact, document.createTextNode(' '), quartile);
  });

  const sections = ['pubmedPapers', 'cnkiPapers'].map(id => document.getElementById(id));
  if (sections.some(section => !section)) return;
  const papers = sections.flatMap(section => [...section.querySelectorAll('.research-card')]);
  const records = new Map(papers.map((paper, index) => {
    const bibliography = paper.querySelector('jt, cjt')?.closest('p');
    const year = Number(bibliography?.querySelector('b')?.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0] || 0);
    const impact = bibliography?.querySelector('jif')?.textContent.match(/IF\s*=\s*(\d+(?:\.\d+)?)/i);
    const pmid = paper.querySelector('a[href*="pubmed.ncbi.nlm.nih.gov/"]')?.getAttribute('href').match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)?.[1];
    return [paper, { index, year, impact: impact ? Number(impact[1]) : null,
      pmid: Number(pmid || 0), language: paper.dataset.paperLanguage }];
  }));
  let matches = papers;
  let page = 1;
  let size = 10;
  let restoring = false;

  const pagination = document.createElement('nav');
  pagination.className = 'papers-pagination';
  pagination.setAttribute('aria-label', researchText('Paper pagination'));
  const sizeMenu = document.createElement('details');
  sizeMenu.className = 'papers-page-size';
  const sizeToggle = document.createElement('summary');
  sizeToggle.setAttribute('aria-label', researchText('Papers per page'));
  const options = document.createElement('div');
  options.className = 'papers-page-options';
  [10, 20, 30, 50, 'all'].forEach(value => {
    const option = document.createElement('button');
    option.type = 'button';
    option.dataset.size = String(value);
    option.textContent = value === 'all' ? researchText('All') : String(value);
    option.addEventListener('click', () => {
      size = value;
      page = 1;
      sizeMenu.open = false;
      render(true, 'push');
      sizeToggle.focus({ preventScroll: true });
    });
    options.append(option);
  });
  sizeMenu.append(sizeToggle, options);
  const pages = document.createElement('div');
  pages.className = 'papers-page-buttons';
  pagination.append(sizeMenu, pages);
  sections[1].after(pagination);

  function render(scroll = false, historyMode = null) {
    const mode = document.querySelector('[data-paper-sort][aria-pressed="true"]').dataset.paperSort;
    papers.forEach(paper => {
      const text = paper.querySelector('.cited[data-doi]')?.textContent.trim();
      records.get(paper).citations = /^\d+$/.test(text || '') ? Number(text) : null;
    });
    const ordered = [...papers].sort((a, b) => comparePaperRecords(records.get(a), records.get(b), mode));
    const matching = new Set(matches);
    matches = ordered.filter(paper => matching.has(paper));
    // A shared container permits true cross-language ordering. Language is kept
    // in immutable metadata, so filters keep working after cards move.
    ordered.forEach(paper => {
      const section = mode === 'default' ? document.getElementById(records.get(paper).language) : sections[0];
      section.append(paper);
    });
    const perPage = size === 'all' ? Math.max(1, matches.length) : size;
    const totalPages = Math.max(1, Math.ceil(matches.length / perPage));
    page = Math.max(1, Math.min(page, totalPages));
    const start = (page - 1) * perPage;
    const visible = new Set(matches.slice(start, start + perPage));
    papers.forEach(paper => { paper.style.display = visible.has(paper) ? '' : 'none'; });
    sections.forEach(section => {
      section.style.display = [...visible].some(paper => section.contains(paper)) ? '' : 'none';
    });
    pagination.hidden = matches.length === 0;
    if (size === 'all') {
      sizeToggle.textContent = researchText('Show all ▾');
    } else {
      const label = document.createElement('span');
      label.className = 'papers-per-page-label';
      label.textContent = researchText('page');
      // Offset only "page", keeping the number, slash and arrow in place.
      sizeToggle.replaceChildren(document.createTextNode(`${size}\u00a0/\u00a0`), label, document.createTextNode('\u00a0▾'));
    }
    options.querySelectorAll('button').forEach(option => {
      option.setAttribute('aria-pressed', String(option.dataset.size === String(size)));
    });
    pages.replaceChildren();
    pages.hidden = totalPages <= 1;
    const addPage = (label, number, disabled = false) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'papers-page-button';
      button.textContent = label;
      button.disabled = disabled;
      button.dataset.page = String(number);
      if (/^\d+$/.test(label)) {
        button.setAttribute('aria-label', researchText('Page {number}').replace('{number}', number));
        if (number === page) button.setAttribute('aria-current', 'page');
      }
      button.addEventListener('click', () => {
        if (number === page) return;
        page = number;
        render(true, 'push');
        pages.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
      });
      pages.append(button);
    };
    addPage(researchText('Previous'), page - 1, page === 1);
    // Keep the first, last and current pages reachable without a long row.
    const numbers = totalPages <= 5 ? Array.from({ length: totalPages }, (_, i) => i + 1)
      : [...new Set([1, 2, page, totalPages - 1, totalPages])].sort((a, b) => a - b);
    numbers.forEach((number, index) => {
      if (index && number - numbers[index - 1] > 1) {
        const ellipsis = document.createElement('span');
        ellipsis.textContent = '…';
        ellipsis.setAttribute('aria-hidden', 'true');
        pages.append(ellipsis);
      }
      addPage(String(number), number);
    });
    addPage(researchText('Next'), page + 1, page === totalPages);
    if (historyMode && !restoring) {
      const language = document.querySelector('[data-paper-section][aria-pressed="true"]').dataset.paperSection;
      const role = document.querySelector('[data-paper-role][aria-pressed="true"]').dataset.paperRole;
      window.researchQuery.write({
        language: { all: 'all', pubmedPapers: 'english', cnkiPapers: 'chinese' }[language],
        role, sort: mode, page, size
      }, historyMode);
    }
    if (scroll) document.getElementById('firstAuthorCount')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start'
    });
  }

  document.addEventListener('papers:filtered', event => {
    matches = event.detail;
    page = 1;
    render(false, 'push');
  });
  document.addEventListener('papers:citations-updated', () => {
    if (document.querySelector('[data-paper-sort][aria-pressed="true"]').dataset.paperSort === 'citations') {
      render();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!sizeMenu.contains(event.target)) sizeMenu.open = false;
  });
  sizeMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      sizeMenu.open = false;
      sizeToggle.focus();
    }
  });
  sizeMenu.addEventListener('focusout', event => {
    if (event.relatedTarget && !sizeMenu.contains(event.relatedTarget)) sizeMenu.open = false;
  });
  function restoreQuery() {
    const state = window.researchQuery.read();
    restoring = true;
    const selections = {
      section: { all: 'all', english: 'pubmedPapers', chinese: 'cnkiPapers' }[state.language],
      role: state.role, sort: state.sort
    };
    for (const [kind, value] of Object.entries(selections)) {
      document.querySelectorAll(`[data-paper-${kind}]`).forEach(option => {
        option.setAttribute('aria-pressed', String(option.dataset[`paper${kind[0].toUpperCase()}${kind.slice(1)}`] === value));
      });
    }
    const selectedSort = document.querySelector('[data-paper-sort][aria-pressed="true"]');
    const sortTrigger = selectedSort.closest('.paper-control').querySelector('.paper-control-button');
    sortTrigger.textContent = selectedSort.textContent;
    sortTrigger.setAttribute('aria-label', `${researchText('Sort: ')}${selectedSort.textContent}`);
    size = state.size === 'all' ? 'all' : Number(state.size);
    applyPaperFilters();
    page = Number(state.page);
    render();
    restoring = false;
    // Canonicalize out-of-range pages after filtering without creating history.
    window.researchQuery.write({ page }, 'replace');
  }
  document.addEventListener('research:restore', restoreQuery);
  restoreQuery();
}
