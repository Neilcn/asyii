/* ASYII_PRODUCT_CARDS_V5 - live price + UTM for all card structures, including inline ASYII_PRODUCT_CARD blocks. */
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
    if (card.dataset.asyiiPcV5 === '1') return;
    card.dataset.asyiiPcV5 = '1';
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

  // Legacy inline product cards: <!-- ASYII_PRODUCT_CARD --> followed by a styled div.
  // These have no .asyii-card class, so the legacy attribution script cannot see them.
  try {
    var walker = DC.createTreeWalker(DC.body, NodeFilter.SHOW_COMMENT, null, false);
    var node;
    while ((node = walker.nextNode())) {
      if ((node.nodeValue || '').trim() !== 'ASYII_PRODUCT_CARD') continue;
      var box = node.nextElementSibling;
      if (!box || box.dataset.asyiiInlineCard === '1') continue;
      box.dataset.asyiiInlineCard = '1';

      var links = box.querySelectorAll('a[href*="/products/"]');
      if (!links.length) continue;
      var handle = handleFrom(links[0].getAttribute('href') || '');
      if (!handle) continue;

      links.forEach(function (a) {
        var href = a.getAttribute('href') || '';
        if (href.indexOf('utm_') === -1) a.setAttribute('href', buildUrl(href, campaign, handle));
      });

      fetch('/products/' + encodeURIComponent(handle) + '.js', { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || d.price == null) return;
          var cur = d.currency || (window.Shopify && Shopify.currency && Shopify.currency.active) || 'GBP';
          var price = money(d.price, cur);
          var cmp = d.compare_at_price && d.compare_at_price > d.price ? money(d.compare_at_price, cur) : null;

          // The visible price block: a <s> inside the card (e.g. £79.00 £55.30).
          var oldS = box.querySelector('s');
          var priceBox = oldS ? oldS.parentNode : null;
          if (priceBox) {
            priceBox.textContent = '';
            if (cmp) {
              var ns = DC.createElement('s');
              ns.style.cssText = 'color:#9A8C6E;font-size:15px;margin-right:8px';
              ns.textContent = cmp;
              priceBox.appendChild(ns);
            }
            priceBox.appendChild(DC.createTextNode(price));
          }

          // The descriptive line also repeats the price: "Was £79.00, now £55.30".
          var divs = box.querySelectorAll('div');
          for (var i = 0; i < divs.length; i++) {
            var t = divs[i].textContent || '';
            if (!/Was\s+[^,]+,\s*now\s+[^—]+/i.test(t)) continue;
            var replacement = cmp ? ('Was ' + cmp + ', now ' + price) : price;
            divs[i].textContent = t.replace(/Was\s+[^,]+,\s*now\s+[^—]+/i, replacement);
            break;
          }
        })
        .catch(function () { /* keep static price as fallback */ });
    }
  } catch (e) {}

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
