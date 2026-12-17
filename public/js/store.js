/* VOLT SUPPLY shared store — cart, wishlist, money, toasts.
   Cart and wishlist persist in localStorage so every page stays in sync. */
(function () {
  'use strict';

  var CART_KEY = 'voltsupply.cart.v1';
  var WISH_KEY = 'voltsupply.wish.v1';

  var cart = new Map();
  var saved = new Set();
  var listeners = [];

  try {
    var storedCart = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    Object.keys(storedCart).forEach(function (id) {
      var qty = Number(storedCart[id]);
      if (qty > 0) cart.set(id, qty);
    });
  } catch (err) {}

  try {
    var storedWish = JSON.parse(localStorage.getItem(WISH_KEY) || '[]');
    if (Array.isArray(storedWish)) storedWish.forEach(function (id) { saved.add(id); });
  } catch (err) {}

  function persist() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart)));
      localStorage.setItem(WISH_KEY, JSON.stringify(Array.from(saved)));
    } catch (err) {}
  }

  function catalogue() { return Array.isArray(window.PRODUCTS) ? window.PRODUCTS : []; }
  function find(id) { return catalogue().filter(function (p) { return p.id === id; })[0]; }
  function money(n) {
    if (n === null || n === undefined || isNaN(n)) return '';
    return '৳' + Number(n).toLocaleString('en-US');
  }
  function count() {
    var total = 0;
    cart.forEach(function (qty) { total += qty; });
    return total;
  }
  function subtotal() {
    var total = 0;
    cart.forEach(function (qty, id) {
      var p = find(id);
      if (p) total += p.price * qty;
    });
    return total;
  }
  function entries() {
    var list = [];
    cart.forEach(function (qty, id) {
      var p = find(id);
      if (p) list.push(Object.assign({}, p, { qty: qty }));
    });
    return list;
  }

  function notify() {
    listeners.forEach(function (fn) { fn(); });
    renderCartUI();
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._toastTimer);
    el._toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function add(id, qty) {
    var p = find(id);
    if (!p) return;
    qty = qty || 1;
    cart.set(id, (cart.get(id) || 0) + qty);
    persist();
    notify();
    toast(p.title + ' added to bag');
  }

  function setQty(id, qty) {
    if (qty <= 0) cart.delete(id); else cart.set(id, qty);
    persist();
    notify();
  }

  function removeItem(id) {
    cart.delete(id);
    persist();
    notify();
  }

  function clearCart() {
    cart.clear();
    persist();
    notify();
  }

  function isSaved(id) { return saved.has(id); }

  function toggleWish(id) {
    var added;
    if (saved.has(id)) { saved.delete(id); added = false; }
    else { saved.add(id); added = true; }
    persist();
    syncWish();
    toast(added ? 'Saved to wishlist' : 'Removed from wishlist');
    return added;
  }

  function syncWish() {
    document.querySelectorAll('[data-wish-badge]').forEach(function (badge) {
      badge.textContent = saved.size;
      badge.classList.toggle('hidden', saved.size === 0);
    });
    document.querySelectorAll('[data-wish]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', saved.has(btn.getAttribute('data-wish')) ? 'true' : 'false');
    });
  }

  function rowHTML(p) {
    return '' +
      '<div class="flex gap-3 border-b-2 border-ink py-4 last:border-0">' +
        '<img src="' + p.img + '" alt="' + p.title + '" class="h-[84px] w-[68px] border-2 border-ink object-cover">' +
        '<div class="min-w-0 flex-1">' +
          '<div class="flex items-start justify-between gap-2">' +
            '<div class="min-w-0">' +
              '<p class="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">' + p.brand + '</p>' +
              '<p class="mt-1 truncate text-[12px] font-semibold uppercase tracking-[0.04em]">' + p.title + '</p>' +
            '</div>' +
            '<button type="button" data-remove="' + p.id + '" aria-label="Remove ' + p.title + '" class="grid h-7 w-7 shrink-0 place-items-center border-2 border-ink transition hover:bg-ink hover:text-volt">' +
              '<i data-lucide="x" class="h-3 w-3"></i>' +
            '</button>' +
          '</div>' +
          '<div class="mt-2.5 flex items-center justify-between">' +
            '<div class="flex items-stretch border-2 border-ink">' +
              '<button type="button" data-dec="' + p.id + '" aria-label="Decrease quantity" class="grid h-7 w-7 place-items-center transition hover:bg-ink hover:text-volt"><i data-lucide="minus" class="h-3 w-3"></i></button>' +
              '<span class="grid w-8 place-items-center border-x-2 border-ink font-mono text-[11px] font-semibold">' + p.qty + '</span>' +
              '<button type="button" data-inc="' + p.id + '" aria-label="Increase quantity" class="grid h-7 w-7 place-items-center transition hover:bg-ink hover:text-volt"><i data-lucide="plus" class="h-3 w-3"></i></button>' +
            '</div>' +
            '<span class="font-mono text-[12px] font-semibold">' + money(p.price * p.qty) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  var EMPTY_HTML = '' +
    '<div class="flex h-full flex-col items-center justify-center py-16 text-center">' +
      '<span class="grid h-16 w-16 place-items-center border-2 border-ink bg-volt"><i data-lucide="shopping-bag" class="h-7 w-7"></i></span>' +
      '<p class="mt-5 font-display text-[26px] uppercase leading-none">Bag is empty</p>' +
      '<p class="mt-2 max-w-[26ch] font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Nothing in here yet. The drop is waiting.</p>' +
      '<a href="/#shop" class="mt-6 border-2 border-ink bg-ink px-5 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-volt transition hover:bg-volt hover:text-ink">Shop the drop</a>' +
    '</div>';

  function renderCartUI() {
    var itemsEl = document.getElementById('cart-items');
    if (!itemsEl) return;

    var list = entries();
    var total = subtotal();
    var bagCount = count();

    var badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = bagCount;
      badge.classList.toggle('hidden', bagCount === 0);
    }

    var titleCount = document.getElementById('cart-title-count');
    if (titleCount) titleCount.textContent = '(' + bagCount + ')';

    itemsEl.innerHTML = list.length ? list.map(rowHTML).join('') : EMPTY_HTML;

    var subtotalEl = document.getElementById('cart-subtotal');
    if (subtotalEl) subtotalEl.textContent = money(total);

    var shipMsg = document.getElementById('ship-msg');
    if (shipMsg) {
      shipMsg.innerHTML = 'DELIVERY: <span class="font-semibold text-ink">৳60</span> DHAKA / <span class="font-semibold text-ink">৳120</span> OUTSIDE';
    }

    var footer = document.getElementById('cart-footer');
    if (footer) footer.classList.toggle('hidden', list.length === 0);

    syncWish();
    if (window.lucide) lucide.createIcons();
  }

  document.addEventListener('click', function (e) {
    var addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      e.preventDefault();
      add(addBtn.getAttribute('data-add'), 1);
      if (addBtn.classList.contains('add-btn')) {
        if (!addBtn.dataset.label) addBtn.dataset.label = addBtn.innerHTML;
        addBtn.classList.add('is-added');
        addBtn.innerHTML = '<i data-lucide="check" class="h-3.5 w-3.5"></i> Added';
        if (window.lucide) lucide.createIcons();
        clearTimeout(addBtn._addedTimer);
        addBtn._addedTimer = setTimeout(function () {
          addBtn.classList.remove('is-added');
          addBtn.innerHTML = addBtn.dataset.label;
          if (window.lucide) lucide.createIcons();
        }, 1600);
      }
      return;
    }

    var wishBtn = e.target.closest('[data-wish]');
    if (wishBtn) {
      e.preventDefault();
      toggleWish(wishBtn.getAttribute('data-wish'));
      return;
    }

    var inc = e.target.closest('[data-inc]');
    if (inc) {
      var incId = inc.getAttribute('data-inc');
      setQty(incId, (cart.get(incId) || 0) + 1);
      return;
    }

    var dec = e.target.closest('[data-dec]');
    if (dec) {
      var decId = dec.getAttribute('data-dec');
      setQty(decId, (cart.get(decId) || 0) - 1);
      return;
    }

    var rem = e.target.closest('[data-remove]');
    if (rem) {
      removeItem(rem.getAttribute('data-remove'));
      return;
    }
  });

  window.Shopkhana = {
    money: money,
    add: add,
    setQty: setQty,
    remove: removeItem,
    clearCart: clearCart,
    toggleWish: toggleWish,
    isSaved: isSaved,
    syncWish: syncWish,
    count: count,
    subtotal: subtotal,
    entries: entries,
    toast: toast,
    renderCartUI: renderCartUI,
    onChange: function (fn) { listeners.push(fn); }
  };

  document.addEventListener('DOMContentLoaded', function () {
    renderCartUI();
    syncWish();
  });
})();
