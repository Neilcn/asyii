/* ASYII_PRODUCT_CARDS_V4 - live price + UTM fallback, isolated from legacy attribution script. */
(function () {
  'use strict';
  var DC = document;

  function buildUrl(base, campaign, content) {
    try {
      var u = new URL(base, location.href);
      u.searchParams.set('utm_source', 'asyii');
      u.searchParams.set('utm_medium', 'onsite');
      u.searchParams.set('utm_campaign', campaign);
      u.searchParams.set('utm_content', content);
      return u.href;
    } catch (e) {
      return base;
    }
  }

  function money(n, currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency }).format(n / 100);
    } catch (e) {
      return (n / 100).toFixed(2) + ' ' + currency;
    }
  }

  function campaignFor(path) {
    return 'blog-' + ((path || '').split('/blogs/')[1] || 'page').split('/').pop();
  }

  function handleFrom(href) {
    return ((href || '').split('/products/')[1] || '').split(/[?#]/)[0];
  }

  var campaign = campaignFor(location.pathname);

  // Morning Refill carousel: live price in current market currency + consistent UTM.
  var mrCards = DC.querySelectorAll('a.mr-card');
  mrCards.forEach(function (card) {
    if (card.dataset.asyiiPcV4 === '1') return;
    card.dataset.asyiiPcV4 = '1';
    var link = card.getAttribute('href') || '';
    var handle = handleFrom(link);
    if (!handle) return;
    card.setAttribute('href', buildUrl(link, campaign, handle));
    fetch('/products/' + encodeURIComponent(handle) + '.js', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || d.price == null) return;
        var cur = d.currency || (window.Shopify && Shopify.currency && Shopify.currency.active) || 'GBP';
        var pe = card.querySelector('.mr-pp') || card.querySelector('.asyii-card__price');
        if (!pe) return;
        pe.textContent = '';
        if (d.compare_at_price && d.compare_at_price > d.price) {
          var s = DC.createElement('s');
          s.style.cssText = 'margin-right:8px;opacity:.6';
          s.textContent = money(d.compare_at_price, cur);
          pe.appendChild(s);
        }
        pe.appendChild(DC.createTextNode(money(d.price, cur)));
      })
      .catch(function () { /* keep static price as fallback */ });
  });

  // Global fallback: any product link without UTM gets onsite attribution.
  var allProductLinks = DC.querySelectorAll('a[href*="/products/"]');
  allProductLinks.forEach(function (a) {
    var href = a.getAttribute('href') || '';
    if (href.indexOf('utm_') !== -1) return;
    var handle = handleFrom(href);
    if (!handle) return;
    a.setAttribute('href', buildUrl(href, campaign, handle));
  });
})();
