// Keep translated interface text with the shared research content and controls.
window.researchChinese = new Map([
  ['Paper browsing options', '论文浏览选项'],
  ['Language', '论文语种'],
  ['Language: ', '论文语种：'],
  ['Language: All languages', '论文语种：全部语种'],
  ['All languages', '全部语种'],
  ['All', '全部'],
  ['English', '英文'],
  ['Chinese', '中文'],
  ['Role', '作者身份'],
  ['Role: ', '作者身份：'],
  ['Role: All authors', '作者身份：全部作者'],
  ['All authors', '全部作者'],
  ['First author', '第一作者'],
  ['Corresponding', '通讯作者'],
  ['Sort', '排序方式'],
  ['Sort: ', '排序方式：'],
  ['Sort: Default order', '排序方式：默认顺序'],
  ['Default order', '默认顺序'],
  ['Publication date', '发表日期'],
  ['Impact factor', '影响因子'],
  ['Citation count', '引用次数'],
  ['Total papers: {count}', '共 {count} 篇论文'],
  ['Paper pagination', '论文分页'],
  ['Papers per page', '每页论文数'],
  ['Show all ▾', '显示全部 ▾'],
  ['page', '页'],
  ['Page {number}', '第 {number} 页'],
  ['Previous', '上一页'],
  ['Next', '下一页'],
  [': ', '：'],
  ['View index calculation scope', '查看指数计算范围'],
  ['Calculated using papers in the current filters with available Crossref citation counts, including zero citations. Papers with missing citation counts are excluded. Each DOI is counted once.', '根据当前筛选结果中有 Crossref 引用数据的论文计算，计入引用量为零的论文。每个 DOI 只计一次。'],
  ['Papers included:', '纳入计算的论文数：'],
  ['Note:', '说明：'],
  ['Co-first author,', '共同第一作者，'],
  ['Corresponding author.', '通讯作者。'],
  ['Citation data', '引用数据'],
  ['Citations from', '引用数据来自'],
  ['Snapshot:', '快照：'],
  ['Snapshot: ', '快照：'],
  ['Citation updates are scheduled daily at 00:00 UTC (', '引用数据每天于 UTC 00:00 更新（'],
  ['loading your local time…', '正在加载本地时间…'],
  ['{time} in {zone}', '{zone} {time}'],
  [').', '）。'],
  ['Latest update:', '最近更新：'],
  ['Reload the latest daily snapshot, bypassing the browser cache', '跳过浏览器缓存，重新加载最新快照'],
  ['Force update', '刷新快照'],
  ['Fetch current citation counts directly from Crossref', '直接从 Crossref 获取当前引用次数'],
  ['Fetch online', '在线查询'],
  ['Fetching online: {progress}…', '正在查询引用次数：{progress}…'],
  ['Loading…', '正在加载…'],
  ['Loading daily snapshot…', '正在加载每日快照…'],
  ['Update failed; displayed counts are unchanged. Try again or fetch online.', '更新失败，当前显示的引用次数未变。请重试或在线查询。'],
  ['Snapshot unavailable', '快照不可用'],
  ['Live counts · Snapshot: ', '实时引用 · 快照：'],
  ['Loading content…', '正在加载内容…'],
  ['Content could not be loaded.', '无法加载内容。'],
  ['Retry', '重试'],
  ['Expand', '展开'],
  ['Collapse', '折叠']
]);

window.localizeResearchFragment = root => {
  // Both versions display publication records directly from the shared fragment.
  const publications = '#pubmedPapers, #cnkiPapers';
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode;
    if (node.parentElement?.closest(publications)) continue;
    const source = node.data.trim();
    const translation = window.researchChinese.get(source);
    if (translation) node.data = node.data.replace(source, translation);
  }
  for (const element of root.querySelectorAll('[aria-label], [title], [alt]')) {
    if (element.closest(publications)) continue;
    for (const attribute of ['aria-label', 'title', 'alt']) {
      const translation = window.researchChinese.get(element.getAttribute(attribute));
      if (translation) element.setAttribute(attribute, translation);
    }
  }
  // Sort moves papers between containers, so tag each record before sorting.
  for (const [id, language] of [['pubmedPapers', 'en'], ['cnkiPapers', 'zh-Hans']]) {
    for (const entry of root.querySelectorAll(`#${id} :is(h3, author, jt, cjt)`)) {
      entry.lang = language;
    }
  }
};
