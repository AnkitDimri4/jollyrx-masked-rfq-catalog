/* JollyRx – RFQ overlay for Zoho Commerce product pages
 * - Hides price / cart controls (CSS does most of it, this catches late renders)
 * - Reads the masked Node ID from the page
 * - Opens an RFQ form and posts it to a Zoho Creator Custom API
 *
 * No OAuth token, client secret or refresh token lives here. The only value is the
 * Custom API public key, which can do exactly one thing: create an RFQ row after
 * server-side validation. See SETUP.md, "Why the public key is safe enough".
 */
(function () {
  'use strict';

  var CONFIG = {
    // India data centre (zoho.in), same as the Creator app.
    endpoint: 'https://www.zohoapis.in/creator/custom/OWNER_NAME/submit_rfq',
    publicKey: 'PASTE_PUBLIC_KEY_HERE',

    // 'cors'    : read Creator's JSON reply (needs Creator to send CORS headers; test first)
    // 'no-cors' : fire-and-forget; request still reaches Creator, reply can't be read
    // 'iframe'  : skip the API and open a published Creator form with Node ID prefilled
    mode: 'cors',
    // Only used in 'iframe' mode. Creator > Publish > the RFQ form's public URL.
    publishedFormUrl: 'https://creatorapp.zohopublic.in/OWNER_NAME/jollyrx-vault/form-perma/RFQ_Requests/PUBLISHED_KEY',

    nodeIdPattern: /NODE-[A-Z]{2}-\d{2,3}/,
    // Where the Node ID may live, checked in order. GUESS on the Zoho hooks.
    nodeIdSources: [
      '[data-node-id]',
      '[data-zs-product-sku]',
      '.theme-product-sku',
      '[data-zs-product-name]',
      '.theme-product-name',
      'h1'
    ],
    // Where to put the "Request a Quote" button. First match wins.
    buttonAnchors: [
      '[data-zs-add-to-cart]',
      '.theme-cart-button',
      '.theme-product-detail-add-to-cart',
      '[data-zs-product-name]',
      '.theme-product-name',
      'h1'
    ],
    hideSelectors: [
      '[data-zs-selling-price]', '[data-zs-label-price]', '[data-zs-product-price]',
      '[data-zs-add-to-cart]', '[data-zs-buy-now]', '[data-zs-quantity]',
      '.theme-product-price', '.theme-cart-button', '.theme-buy-now-button',
      '.theme-product-quantity'
    ]
  };

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function firstMatch(list) {
    for (var i = 0; i < list.length; i++) {
      var el = $(list[i]);
      if (el) return el;
    }
    return null;
  }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  /* ---------- 1. Node ID ---------- */
  function findNodeId() {
    var re = CONFIG.nodeIdPattern;
    for (var i = 0; i < CONFIG.nodeIdSources.length; i++) {
      var node = $(CONFIG.nodeIdSources[i]);
      if (!node) continue;
      var raw = node.getAttribute('data-node-id') || node.getAttribute('data-zs-product-sku') || node.textContent || '';
      var m = raw.toUpperCase().match(re);
      if (m) return m[0];
    }
    var fromTitle = (document.title || '').toUpperCase().match(re);
    if (fromTitle) return fromTitle[0];
    var fromUrl = decodeURIComponent(location.pathname).toUpperCase().match(re);
    return fromUrl ? fromUrl[0] : null;
  }

  /* ---------- 2. Hide commerce controls ---------- */
  function hideCommerceBits() {
    CONFIG.hideSelectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (n) {
        n.style.setProperty('display', 'none', 'important');
        n.setAttribute('aria-hidden', 'true');
        if ('disabled' in n) n.disabled = true;
      });
    });
  }

  /* ---------- 3. Overlay ---------- */
  var overlay, form, msg, submitBtn, lastFocus, currentNodeId;

  function buildOverlay() {
    msg = el('p', { class: 'jrx-rfq-msg', role: 'status', 'aria-live': 'polite' });
    submitBtn = el('button', { type: 'submit', class: 'jrx-rfq-btn jrx-rfq-submit', text: 'Send RFQ' });

    form = el('form', { novalidate: 'novalidate' }, [
      el('div', { class: 'jrx-rfq-field' }, [
        el('label', { for: 'jrx-name', text: 'Your name' }),
        el('input', { id: 'jrx-name', name: 'buyer_name', type: 'text', autocomplete: 'name', required: 'required', maxlength: '100' })
      ]),
      el('div', { class: 'jrx-rfq-field' }, [
        el('label', { for: 'jrx-email', text: 'Work email' }),
        el('input', { id: 'jrx-email', name: 'buyer_email', type: 'email', autocomplete: 'email', required: 'required', maxlength: '150' })
      ]),
      el('div', { class: 'jrx-rfq-field' }, [
        el('label', { for: 'jrx-qty', text: 'Target quantity (units)' }),
        el('input', { id: 'jrx-qty', name: 'target_qty', type: 'number', inputmode: 'numeric', min: '1', step: '1', required: 'required' })
      ]),
      // honeypot: humans never see or fill it
      el('div', { class: 'jrx-rfq-hp', 'aria-hidden': 'true' }, [
        el('label', { for: 'jrx-website', text: 'Website' }),
        el('input', { id: 'jrx-website', name: 'website', type: 'text', tabindex: '-1', autocomplete: 'off' })
      ]),
      msg,
      submitBtn,
      el('p', { class: 'jrx-rfq-privacy', text: 'We share your request only with the JollyRx sourcing team. Manufacturer identity is disclosed after NDA.' })
    ]);
    form.addEventListener('submit', onSubmit);

    var closeBtn = el('button', { type: 'button', class: 'jrx-rfq-close', 'aria-label': 'Close', text: '×' });
    closeBtn.addEventListener('click', closeOverlay);

    var dialog = el('div', { class: 'jrx-rfq-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'jrx-rfq-title' }, [
      closeBtn,
      el('h2', { id: 'jrx-rfq-title', text: 'Request a quote' }),
      el('span', { class: 'jrx-rfq-node', id: 'jrx-rfq-node' }),
      form
    ]);

    overlay = el('div', { class: 'jrx-rfq-backdrop' }, [dialog]);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) closeOverlay(); });
    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeOverlay();
      if (e.key === 'Tab') trapFocus(e, dialog);
    });
    document.body.appendChild(overlay);
  }

  function trapFocus(e, root) {
    var f = root.querySelectorAll('button, input:not([tabindex="-1"]), select');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function openOverlay() {
    currentNodeId = findNodeId();
    if (!currentNodeId) {
      alertLike('This product is missing its Node ID. Please contact us directly.');
      return;
    }
    if (CONFIG.mode === 'iframe') {
      var url = CONFIG.publishedFormUrl + '?Node_ID=' + encodeURIComponent(currentNodeId) +
        '&Source_Page=' + encodeURIComponent(location.href);
      window.open(url, '_blank', 'noopener');
      return;
    }
    if (!overlay) buildOverlay();
    $('#jrx-rfq-node').textContent = currentNodeId;
    setMsg('', '');
    form.hidden = false;
    lastFocus = document.activeElement;
    overlay.classList.add('is-open');
    document.body.classList.add('jrx-rfq-locked');
    $('#jrx-name').focus();
  }

  function closeOverlay() {
    overlay.classList.remove('is-open');
    document.body.classList.remove('jrx-rfq-locked');
    if (lastFocus) lastFocus.focus();
  }

  function alertLike(text) {
    // no window.alert: keeps the page usable and screen-reader friendly
    var b = $('.jrx-rfq-btn');
    var n = el('p', { class: 'jrx-rfq-note', role: 'alert', text: text });
    if (b && b.parentNode) b.parentNode.insertBefore(n, b.nextSibling);
  }

  function setMsg(text, kind) {
    msg.textContent = text;
    msg.className = 'jrx-rfq-msg' + (kind ? ' is-' + kind : '');
  }

  /* ---------- 4. Validate + submit ---------- */
  function validate(data) {
    var bad = [];
    if (data.buyer_name.length < 2) bad.push('jrx-name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.buyer_email)) bad.push('jrx-email');
    var q = Number(data.target_qty);
    if (!Number.isInteger(q) || q < 1 || q > 100000000) bad.push('jrx-qty');
    ['jrx-name', 'jrx-email', 'jrx-qty'].forEach(function (id) {
      $('#' + id).setAttribute('aria-invalid', bad.indexOf(id) > -1 ? 'true' : 'false');
    });
    return bad;
  }

  function onSubmit(e) {
    e.preventDefault();
    var data = {
      node_id: currentNodeId,
      buyer_name: form.buyer_name.value.trim(),
      buyer_email: form.buyer_email.value.trim(),
      target_qty: form.target_qty.value.trim(),
      source_url: location.origin + location.pathname, // no query string
      website: form.website.value
    };
    var bad = validate(data);
    if (bad.length) {
      setMsg('Please check the highlighted fields.', 'error');
      $('#' + bad[0]).focus();
      return;
    }

    // A GET with query parameters is a "simple" CORS request (no preflight).
    // Creator's Custom API rejected multipart POSTs from the browser with a generic
    // error (code 2930) during setup, while GET worked, so the API is configured as GET.
    var params = new URLSearchParams(data);
    params.set('publickey', CONFIG.publicKey);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    setMsg('', '');

    var url = CONFIG.endpoint + '?' + params.toString();
    var opts = { method: 'GET', mode: CONFIG.mode === 'no-cors' ? 'no-cors' : 'cors', credentials: 'omit', cache: 'no-store' };

    fetch(url, opts)
      .then(function (res) {
        if (CONFIG.mode === 'no-cors') return { ok: true }; // opaque reply, assume accepted
        return res.json().then(function (j) {
          // GUESS: Creator may wrap the function's map, e.g. { code: 3000, result: {...} }
          return j && j.result ? j.result : j;
        });
      })
      .then(function (r) {
        if (r && r.ok) {
          form.reset();
          form.hidden = true;
          setMsg('Thanks! Your RFQ for ' + currentNodeId + ' is in' +
            (r.reference ? ' (ref ' + r.reference + ')' : '') + '. We will reply by email within 1 business day.', 'ok');
          window.dispatchEvent(new CustomEvent('jrx:rfq-submitted', { detail: { nodeId: currentNodeId } }));
        } else {
          var err = (r && r.error) || 'unknown';
          var text = {
            validation: 'Please check your details and try again.',
            unknown_product: 'This product is no longer taking quotes.',
            rate_limited: 'You have sent several requests recently. Please try again in an hour.'
          }[err] || 'Something went wrong. Please try again.';
          setMsg(text, 'error');
        }
      })
      .catch(function () {
        setMsg('Could not reach our server. Please try again, or email sourcing@jollyrx.example.', 'error');
      })
      .then(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send RFQ';
      });
  }

  /* ---------- 5. Mount ---------- */
  function mountButton() {
    if ($('.jrx-rfq-btn[data-jrx-trigger]')) return;
    if (!findNodeId()) return; // not a product page with a Node ID
    var anchor = firstMatch(CONFIG.buttonAnchors);
    if (!anchor || !anchor.parentNode) return;
    var btn = el('button', { type: 'button', class: 'jrx-rfq-btn', 'data-jrx-trigger': '1', text: 'Request a Quote' });
    btn.addEventListener('click', openOverlay);
    var note = el('p', { class: 'jrx-rfq-note', text: 'Pricing is shared on request, based on volume and destination market.' });
    anchor.parentNode.insertBefore(note, anchor.nextSibling);
    anchor.parentNode.insertBefore(btn, note);
  }

  function run() {
    hideCommerceBits();
    mountButton();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  // Commerce re-renders parts of the page (variants, quick view), so re-apply.
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; run(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
