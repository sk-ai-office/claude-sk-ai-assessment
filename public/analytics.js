/* Vercel Web Analytics. Public pageviews only; never form contents or query strings. */
(() => {
  if (location.protocol !== 'https:' || window.parent !== window || window.__submissionAnalytics) return;
  window.__submissionAnalytics = true;
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', event => {
    if (event.type !== 'pageview') return null;
    try {
      const url = new URL(event.url);
      url.search = ''; url.hash = '';
      return {...event, url: url.toString()};
    } catch { return null; }
  });
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.appendChild(script);
})();
