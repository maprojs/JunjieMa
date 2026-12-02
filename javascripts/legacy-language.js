(() => {
  const target = new URL(document.getElementById('language-redirect').href);
  target.search = location.search;
  target.searchParams.set('lang', 'zh');
  target.hash = location.hash;
  location.replace(target);
})();
