/* ASYII_DYNAMIC_PRICE_V3 */
/* asyii v20261204b dynamic-price+utm */
(function () {
  'use strict';
  var DC = document;

  // Black 'Add to cart' style for blog cards (double-class beats article CSS)
  if (!DC.getElementById('asyii-addtocart-style')) {
    var st = DC.createElement('style');
    st.id = 'asyii-addtocart-style';
    st.textContent = '.asyii-card .asyii-card__cta.add-to-cart{display:block;width:100%;padding:12px 16px;background:#111;color:#fff;border:0;font:600 13px/1 -apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;letter-spacing:.03em;text-align:center;cursor:pointer;margin-top:.4rem;transition:background .15s}'
      + '.asyii-card .asyii-card__cta.add-to-cart:hover{background:#000}';
    DC.head.appendChild(st);
  }

  function buildUrl(base, campaign, content) {
    var u = new URL(base, location.href);
    u.searchParams.set('utm_source', 'asyii');
    u.searchParams.set('utm_medium', 'onsite');
    u.searchParams.set('utm_campaign', campaign);
    u.searchParams.set('utm_content', content);
    return u.href;
  }

  function money(n, currency) {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency }).format(n / 100); }
    catch (e) { return (n / 100).toFixed(2) + ' ' + currency; }
  }

  function pushGA4(campaign, content, variantId) {
    if (window.dataLayer) window.dataLayer.push({
      event: 'add_to_cart',
      ecommerce: { items: [{ item_id: String(variantId) }] },
      attribution_campaign: campaign,
      attribution_content: content
    });
    try {
      if (typeof window.gtag !== 'function') {
        // gtag.js loads async via the Shopify Google channel but may not have
        // exposed window.gtag yet - create the official dataLayer shim so the
        // command is queued and processed when the library is ready.
        window.gtag = function () { (window.dataLayer = window.dataLayer || []).push(arguments); };
      }
      if (!window.__asyiiGAConfigured) {
        window.__asyiiGAConfigured = true;
        window.gtag('config', 'G-4FZL0684CZ', { send_page_view: false });
      }
      window.gtag('event', 'add_to_cart', {
        send_to: 'G-4FZL0684CZ',
        attribution_campaign: campaign,
        attribution_content: content,
        item_id: String(variantId)
      });
    } catch (e) {}
  }

  function refreshCartAndOpenDrawer() {
    fetch('/cart.js', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (cart) {
        try {
          DC.dispatchEvent(new CustomEvent('cart:update', { bubbles: true, detail: {
            resource: cart, sourceId: 'asyii-attribution', data: { source: 'asyii-attribution' }
          } }));
        } catch (e) {}
        var drawer = DC.querySelector('cart-drawer-component');
        if (drawer && typeof drawer.open === 'function') drawer.open();
      })
      .catch(function () {
        var drawer = DC.querySelector('cart-drawer-component');
        if (drawer && typeof drawer.open === 'function') drawer.open();
      });
  }

  function addToCart(variantId, campaign, content) {
    return fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ id: Number(variantId), quantity: 1, properties: {
        _attribution_campaign: campaign,
        _attribution_content: content
      } })
    })
      .then(function (r) { return r.json(); })
      .then(function () {
        pushGA4(campaign, content, variantId);
        refreshCartAndOpenDrawer();
      })
      .catch(function (err) { console.error('asyii add-to-cart failed', err); });
  }

  // Single delegated listener: covers decision-page buttons AND blog card CTAs.
  DC.addEventListener('click', function (e) {
    var b = e.target.closest('.add-to-cart');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (b.dataset.busy === '1') return;
    b.dataset.busy = '1';
    addToCart(b.dataset.variantId, b.dataset.utmCampaign, b.dataset.utmContent)
      .then(function () { b.dataset.busy = '0'; });
  });

  // ---- holiday-post legacy product cards (table cells: div.asyii-product-card) ----
  var legacy = DC.querySelectorAll('.asyii-product-card');
  legacy.forEach(function (card) {
    var firstLink = card.querySelector('a[href*="/products/"]');
    if (!firstLink || card.dataset.asyiiUpgraded) return;
    card.dataset.asyiiUpgraded = '1';
    var handle = (firstLink.getAttribute('href').split('/products/')[1] || '').split(/[?#]/)[0];
    if (!handle) return;
    var lcamp = 'blog-' + (location.pathname.split('/blogs/')[1] || 'article').split('/').pop();
    // UTM on every product link in this card
    card.querySelectorAll('a[href*="/products/"]').forEach(function (a) {
      a.setAttribute('href', buildUrl(a.getAttribute('href'), lcamp, handle));
    });
    fetch('/products/' + encodeURIComponent(handle) + '.js', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        var lcur = (d.currency) || (window.Shopify && Shopify.currency && Shopify.currency.active) || 'GBP';
        // legacy price = bare <span> right after the name link
        var nameEl = card.querySelector('a.asyii-card__name') || card.querySelector('a');
        var priceEl = nameEl ? nameEl.nextElementSibling : null;
        if (priceEl && priceEl.tagName === 'SPAN' && d.price != null) {
          priceEl.textContent = money(d.price, lcur);
          if (d.compare_at_price && d.compare_at_price > d.price) {
            var ls = DC.createElement('s');
            ls.style.marginRight = '8px';
            ls.style.opacity = '.6';
            ls.textContent = money(d.compare_at_price, lcur);
            priceEl.insertBefore(ls, priceEl.firstChild);
            var lpct = Math.round((1 - d.price / d.compare_at_price) * 100);
            var loff = DC.createElement('span');
            loff.style.color = '#a4442e';
            loff.style.fontWeight = '600';
            loff.style.marginLeft = '8px';
            loff.textContent = '-' + lpct + '%';
            priceEl.appendChild(loff);
          }
        }
        var lvid = d.variants && d.variants.length ? d.variants[0].id : null;
        if (!lvid) return;
        var lbtn = DC.createElement('button');
        lbtn.type = 'button';
        lbtn.className = 'add-to-cart';
        lbtn.style.cssText = 'display:block;width:100%;margin-top:10px;padding:12px 16px;background:#111;color:#fff;border:0;font:600 13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:.03em;text-align:center;cursor:pointer;border-radius:4px;';
        lbtn.textContent = 'Add to cart';
        lbtn.setAttribute('data-variant-id', lvid);
        lbtn.setAttribute('data-utm-campaign', lcamp);
        lbtn.setAttribute('data-utm-content', handle);
        card.appendChild(lbtn);
      })
      .catch(function () { /* keep static card as fallback */ });
  });

  // ---- mobile product carousel: swipe + snap + peek (all card structures) ----
  if (!DC.getElementById('asyii-carousel-style')) {
    var cs = DC.createElement('style');
    cs.id = 'asyii-carousel-style';
    cs.textContent = '@media (max-width:700px){'
      + '.asyii-swipe-hint{display:block;text-align:center;font:600 10px/1.4 -apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;letter-spacing:.1em;color:#8a8578;margin:2px 0 10px;text-transform:uppercase}'
      + '.asyii-cards__grid,.shopguide .products{display:flex!important;flex-wrap:nowrap!important;gap:12px!important;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory!important;-webkit-overflow-scrolling:touch!important;padding:2px 0 14px!important;grid-template-columns:none!important}'
      + '.asyii-cards__grid>a.asyii-card,.shopguide .products>*{flex:0 0 82vw!important;min-width:82vw!important;max-width:82vw!important;scroll-snap-align:center!important;box-sizing:border-box!important}'
      + 'table.asyii-card-row{display:block!important;width:100%!important;overflow-x:auto!important;overflow-y:hidden!important;scroll-snap-type:x mandatory!important;-webkit-overflow-scrolling:touch!important;border-spacing:0!important;padding-bottom:14px!important}'
      + 'table.asyii-card-row tbody,table.asyii-card-row tr{display:flex!important;flex-wrap:nowrap!important;gap:12px!important;width:max-content!important}'
      + 'table.asyii-card-row td.asyii-product-cell{display:block!important;flex:0 0 82vw!important;width:82vw!important;min-width:82vw!important;max-width:82vw!important;box-sizing:border-box!important;scroll-snap-align:center!important}'
      + '}'
      + '@media (min-width:701px){.asyii-swipe-hint{display:none!important}}';
    DC.head.appendChild(cs);
  }
  try {
    var crows = DC.querySelectorAll('.asyii-cards__grid, table.asyii-card-row, .shopguide .products');
    crows.forEach(function (r) {
      if (r.dataset.swipeHint) return;
      r.dataset.swipeHint = '1';
      var hint = DC.createElement('div');
      hint.className = 'asyii-swipe-hint';
      hint.textContent = '\u2190 SWIPE TO EXPLORE \u2192';
      if (r.parentNode) r.parentNode.insertBefore(hint, r);
    });
  } catch (e) {}

  // ---- blog product cards: UTM + live price + Add to cart ----
  var cards = DC.querySelectorAll('a.asyii-card');
  if (!cards.length) return;
  cards.forEach(function (card) {
    var link = card.getAttribute('href') || '';
    var handle = (link.split('/products/')[1] || '').split(/[?#]/)[0];
    if (!handle) return;
    var campaign = 'blog-' + (location.pathname.split('/blogs/')[1] || 'article').split('/').pop();
    // 1) UTM on whole-card link
    card.setAttribute('href', buildUrl(link, campaign, handle));
    // 2) live price + compare-at + Add to cart (from product JS, current currency)
    fetch('/products/' + encodeURIComponent(handle) + '.js', { headers: { 'Accept': 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        var cur = (d.currency) || (window.Shopify && Shopify.currency && Shopify.currency.active) || 'GBP';
        var priceEl = card.querySelector('.asyii-card__price');
        if (priceEl && d.price != null) {
          priceEl.textContent = money(d.price, cur);
          if (d.compare_at_price && d.compare_at_price > d.price) {
            var s = DC.createElement('s');
            s.style.marginRight = '8px';
            s.style.opacity = '.6';
            s.textContent = money(d.compare_at_price, cur);
            priceEl.insertBefore(s, priceEl.firstChild);
          }
        }
        var vid = d.variants && d.variants.length ? d.variants[0].id : null;
        if (!vid) return;
        var cta = card.querySelector('.asyii-card__cta');
        if (!cta) {
          cta = DC.createElement('span');
          cta.className = 'asyii-card__cta';
          var body = card.querySelector('.asyii-card__body') || card;
          body.appendChild(cta);
        }
        cta.setAttribute('data-variant-id', vid);
        cta.setAttribute('data-utm-campaign', campaign);
        cta.setAttribute('data-utm-content', handle);
        cta.classList.add('add-to-cart');
        cta.textContent = 'Add to cart';
      })
      .catch(function () { /* keep static card as fallback */ });
  });
})();


  // ---- Morning Refill carousel cards (.mr-card): UTM + live price (current market) ----
  try {
    var mrCards = DC.querySelectorAll('a.mr-card');
    mrCards.forEach(function (card) {
      if (card.dataset.asyiiLivePrice) return;
      card.dataset.asyiiLivePrice = '1';
      var link = card.getAttribute('href') || '';
      var handle = (link.split('/products/')[1] || '').split(/[?#]/)[0];
      if (!handle) return;
      var campaign = 'blog-' + (location.pathname.split('/blogs/')[1] || 'article').split('/').pop();
      card.setAttribute('href', buildUrl(link, campaign, handle));
      fetch('/products/' + encodeURIComponent(handle) + '.js', { headers: { 'Accept': 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || d.price == null) return;
          var cur = (d.currency) || (window.Shopify && Shopify.currency && Shopify.currency.active) || 'GBP';
          var pe = card.querySelector('.mr-pp');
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
        .catch(function () { /* keep static price */ });
    });
  } catch (e) {}


  // ---- global fallback: UTM on every /products/ link lacking one ----
  try {
    var campaign = 'blog-' + (location.pathname.split('/blogs/')[1] || 'page').split('/').pop();
    var allProductLinks = DC.querySelectorAll('a[href*="/products/"]');
    allProductLinks.forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (href.indexOf('utm_') !== -1) return;
      var handle = (href.split('/products/')[1] || '').split(/[?#]/)[0];
      if (!handle) return;
      a.setAttribute('href', buildUrl(href, campaign, handle));
    });
  } catch (e) {}
