/* VOLT SUPPLY checkout — collects the delivery address, saves it locally,
   then hands the whole order to WhatsApp. No server, no backend. */
(function () {
  'use strict';

  var WHATSAPP_NUMBER = '8801817807594';
  var ADDRESS_KEY = 'voltsupply.addresses.v1';
  var PROFILE_KEY = 'voltsupply.profile.v1';
  var ORDERS_KEY = 'voltsupply.orders.v1';

  var DISTRICTS = ['Dhaka', 'Chattogram', 'Sylhet', 'Khulna', 'Rajshahi', 'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla', 'Gazipur', 'Narayanganj', 'Other'];

  var money = function (n) { return window.Shopkhana ? window.Shopkhana.money(n) : '৳' + n; };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) {}
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var modalHTML =
    '<div id="checkout-modal" class="fixed inset-0 z-[97] hidden" role="dialog" aria-modal="true" aria-labelledby="checkout-title" aria-hidden="true">' +
      '<div class="absolute inset-0 bg-ink/80" data-checkout-close></div>' +
      '<div class="absolute inset-0 overflow-y-auto overscroll-contain p-3 sm:p-6">' +
        '<div class="mx-auto my-auto w-full max-w-[1000px] border-2 border-ink bg-white shadow-[10px_10px_0_0_#CBFF00]">' +

          '<header class="flex items-start justify-between gap-4 border-b-2 border-ink bg-ink px-5 py-4 text-white sm:px-7">' +
            '<div>' +
              '<p class="font-mono text-[9px] font-semibold uppercase tracking-[0.24em] text-volt">Checkout / 01</p>' +
              '<h2 id="checkout-title" class="mt-1 font-display text-[26px] uppercase leading-none tracking-[0.01em]">Where does it go?</h2>' +
            '</div>' +
            '<button type="button" id="checkout-close" aria-label="Close checkout" class="grid h-10 w-10 shrink-0 place-items-center border-2 border-white transition hover:bg-volt hover:text-ink hover:border-volt">' +
              '<i data-lucide="x" class="h-5 w-5"></i>' +
            '</button>' +
          '</header>' +

          '<div id="checkout-body">' +
            '<form id="checkout-form" novalidate>' +
              '<div class="grid lg:grid-cols-[1.15fr_0.85fr]">' +

                '<div class="space-y-5 px-5 py-5 sm:px-7">' +

                  '<div id="chk-saved-wrap" class="hidden">' +
                    '<p class="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">Saved addresses</p>' +
                    '<div id="chk-saved" class="mt-2.5 grid gap-2 sm:grid-cols-2"></div>' +
                  '</div>' +

                  '<div class="grid gap-4 sm:grid-cols-2">' +
                    '<div>' +
                      '<label for="chk-name" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Full name</label>' +
                      '<input id="chk-name" name="name" type="text" autocomplete="name" required placeholder="NUSRAT JAHAN" class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-3 font-mono text-[16px] uppercase tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                    '</div>' +
                    '<div>' +
                      '<label for="chk-phone" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Phone number</label>' +
                      '<input id="chk-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required pattern="[0-9+\\-\\s]{11,16}" title="Enter a valid phone number, for example 01712345678" placeholder="01712 345 678" class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-3 font-mono text-[16px] tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                    '</div>' +
                  '</div>' +

                  '<div>' +
                    '<label for="chk-email" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Email <span class="text-muted/60">(optional)</span></label>' +
                    '<input id="chk-email" name="email" type="email" autocomplete="email" placeholder="YOU@EXAMPLE.COM" class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-3 font-mono text-[16px] tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                  '</div>' +

                  '<div>' +
                    '<label for="chk-address" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Address</label>' +
                    '<textarea id="chk-address" name="address" rows="2" required autocomplete="street-address" placeholder="HOUSE 27, ROAD 11, BLOCK C" class="mt-1.5 w-full resize-none border-2 border-ink bg-white px-3 py-2.5 font-mono text-[16px] uppercase tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]"></textarea>' +
                  '</div>' +

                  '<div class="grid gap-4 sm:grid-cols-[1fr_1fr_110px]">' +
                    '<div>' +
                      '<label for="chk-area" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Area / thana</label>' +
                      '<input id="chk-area" name="area" type="text" required placeholder="BANANI" class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-3 font-mono text-[16px] uppercase tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                    '</div>' +
                    '<div>' +
                      '<label for="chk-city" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">District / city</label>' +
                      '<select id="chk-city" name="city" required class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-2 font-mono text-[16px] uppercase tracking-[0.06em] focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                        '<option value="" disabled selected>Choose one</option>' +
                        DISTRICTS.map(function (d) { return '<option value="' + d + '">' + d + '</option>'; }).join('') +
                      '</select>' +
                    '</div>' +
                    '<div>' +
                      '<label for="chk-postcode" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Postcode</label>' +
                      '<input id="chk-postcode" name="postcode" type="text" inputmode="numeric" autocomplete="postal-code" placeholder="1213" class="mt-1.5 h-11 w-full border-2 border-ink bg-white px-3 font-mono text-[16px] tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]">' +
                    '</div>' +
                  '</div>' +

                  '<div>' +
                    '<span class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Delivery area</span>' +
                    '<div class="mt-1.5 grid gap-2 sm:grid-cols-2" id="chk-zone">' +
                      '<label class="brutal-option is-picked flex cursor-pointer items-start gap-2.5 border-2 border-ink px-3 py-2.5" data-zone="inside">' +
                        '<input type="radio" name="zone" value="inside" class="sr-only" checked>' +
                        '<i data-lucide="building-2" class="mt-0.5 h-4 w-4 shrink-0"></i>' +
                        '<span><span class="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">Inside Dhaka</span><span class="opt-sub mt-0.5 block font-mono text-[9px] uppercase tracking-[0.08em] text-muted">৳60 / next day</span></span>' +
                      '</label>' +
                      '<label class="brutal-option flex cursor-pointer items-start gap-2.5 border-2 border-ink px-3 py-2.5" data-zone="outside">' +
                        '<input type="radio" name="zone" value="outside" class="sr-only">' +
                        '<i data-lucide="truck" class="mt-0.5 h-4 w-4 shrink-0"></i>' +
                        '<span><span class="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">Outside Dhaka</span><span class="opt-sub mt-0.5 block font-mono text-[9px] uppercase tracking-[0.08em] text-muted">৳120 / 2 to 4 days</span></span>' +
                      '</label>' +
                    '</div>' +
                  '</div>' +

                  '<div>' +
                    '<span class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Payment method</span>' +
                    '<div class="mt-1.5 grid gap-2 sm:grid-cols-3" id="chk-payment">' +
                      '<label class="brutal-option is-picked flex cursor-pointer items-center gap-2.5 border-2 border-ink px-3 py-2.5" data-pay="Cash on delivery">' +
                        '<input type="radio" name="payment" value="Cash on delivery" class="sr-only" checked>' +
                        '<i data-lucide="banknote" class="h-4 w-4 shrink-0"></i><span class="font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">Cash on delivery</span>' +
                      '</label>' +
                      '<label class="brutal-option flex cursor-pointer items-center gap-2.5 border-2 border-ink px-3 py-2.5" data-pay="bKash">' +
                        '<input type="radio" name="payment" value="bKash" class="sr-only">' +
                        '<i data-lucide="smartphone" class="h-4 w-4 shrink-0"></i><span class="font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">bKash</span>' +
                      '</label>' +
                      '<label class="brutal-option flex cursor-pointer items-center gap-2.5 border-2 border-ink px-3 py-2.5" data-pay="Nagad">' +
                        '<input type="radio" name="payment" value="Nagad" class="sr-only">' +
                        '<i data-lucide="wallet" class="h-4 w-4 shrink-0"></i><span class="font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">Nagad</span>' +
                      '</label>' +
                    '</div>' +
                  '</div>' +

                  '<div>' +
                    '<label for="chk-note" class="block font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Delivery note <span class="text-muted/60">(optional)</span></label>' +
                    '<textarea id="chk-note" name="note" rows="2" placeholder="CALL BEFORE DELIVERY, GIFT WRAP, LEAVE AT THE GATE" class="mt-1.5 w-full resize-none border-2 border-ink bg-white px-3 py-2.5 font-mono text-[16px] uppercase tracking-[0.06em] placeholder:text-muted/60 focus:bg-[#FBFFE8] focus:outline-none sm:text-[12px]"></textarea>' +
                  '</div>' +

                  '<label class="flex cursor-pointer items-start gap-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-ink/80">' +
                    '<input id="chk-save" type="checkbox" checked class="mt-0.5 h-4 w-4 rounded-none border-2 border-ink accent-[#CBFF00]">' +
                    '<span>Save this address on this device</span>' +
                  '</label>' +

                  '<p id="chk-error" class="hidden border-2 border-sale bg-sale/5 px-3 py-2.5 font-mono text-[10px] uppercase tracking-[0.06em] text-sale"></p>' +
                '</div>' +

                '<aside class="border-t-2 border-ink bg-paper px-5 py-5 sm:px-7 lg:border-l-2 lg:border-t-0">' +
                  '<p class="font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-muted">Your order</p>' +
                  '<div id="chk-items" class="mt-3"></div>' +
                  '<div class="mt-4 space-y-2 border-t-2 border-ink pt-3 font-mono text-[10px] uppercase tracking-[0.06em]">' +
                    '<div class="flex items-center justify-between"><span class="text-muted">Subtotal</span><span id="chk-subtotal" class="font-semibold"></span></div>' +
                    '<div class="flex items-center justify-between"><span class="text-muted" id="chk-ship-label">Delivery</span><span id="chk-ship" class="font-semibold"></span></div>' +
                    '<div class="flex items-center justify-between border-t-2 border-ink pt-2 text-[14px]"><span>Total</span><span id="chk-total" class="font-display text-[20px] tracking-[0.02em]"></span></div>' +
                  '</div>' +
                  '<p class="mt-4 border-2 border-ink bg-white p-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.06em] text-muted">Nothing is charged here. Your order goes to our WhatsApp and the team confirms stock, delivery and payment there.</p>' +
                '</aside>' +
              '</div>' +

              '<div class="border-t-2 border-ink px-5 py-4 sm:px-7">' +
                '<button type="submit" id="chk-send" class="flex w-full items-center justify-center gap-2.5 border-2 border-ink bg-volt px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-ink shadow-[4px_4px_0_0_#0A0A0A] transition hover:bg-ink hover:text-volt active:translate-x-[2px] active:translate-y-[2px] active:shadow-none">' +
                  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="h-5 w-5"><path d="M12.04 2c-5.5 0-9.96 4.46-9.96 9.96 0 1.76.46 3.45 1.33 4.95L2 22l5.2-1.36a9.9 9.9 0 0 0 4.84 1.25c5.5 0 9.96-4.46 9.96-9.96S17.54 2 12.04 2Zm0 18.13c-1.5 0-2.97-.4-4.25-1.16l-.3-.18-3.09.81.83-3.01-.2-.31a8.14 8.14 0 0 1-1.25-4.32c0-4.5 3.66-8.16 8.16-8.16 4.5 0 8.16 3.66 8.16 8.16 0 4.5-3.66 8.17-8.16 8.17Zm4.47-6.11c-.24-.12-1.45-.71-1.67-.79-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.52.06-.24-.12-1.03-.38-1.96-1.21-.72-.64-1.21-1.44-1.35-1.68-.14-.24-.02-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.75-1.82-.2-.48-.4-.41-.55-.42-.14-.01-.3-.01-.46-.01-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.69 2.58 4.1 3.62.57.25 1.02.4 1.37.51.58.18 1.1.16 1.51.1.46-.07 1.45-.59 1.65-1.17.2-.57.2-1.06.14-1.17-.06-.11-.22-.17-.46-.29Z"/></svg>' +
                  'Send order on WhatsApp' +
                '</button>' +
                '<p class="mt-2 text-center font-mono text-[9px] uppercase tracking-[0.08em] text-muted">We confirm stock before dispatch. By sending you agree to our <a href="/terms-conditions" target="_blank" class="underline decoration-ink underline-offset-2 hover:text-ink">terms</a> and <a href="/privacy-policy" target="_blank" class="underline decoration-ink underline-offset-2 hover:text-ink">privacy policy</a>.</p>' +
              '</div>' +
            '</form>' +
          '</div>' +

          '<div id="checkout-success" class="hidden px-6 py-12 text-center">' +
            '<span class="mx-auto grid h-16 w-16 place-items-center border-2 border-ink bg-volt"><i data-lucide="check" class="h-8 w-8"></i></span>' +
            '<h3 class="mt-5 font-display text-[30px] uppercase leading-none">Order sent</h3>' +
            '<p class="mx-auto mt-3 max-w-[44ch] font-mono text-[10px] uppercase leading-relaxed tracking-[0.06em] text-muted">Send the message in WhatsApp and the team will confirm. Order <span id="chk-order-id" class="font-semibold text-ink"></span>.</p>' +
            '<a id="chk-wa-link" href="#" target="_blank" rel="noopener" class="mt-6 inline-flex items-center gap-2 border-2 border-ink bg-ink px-6 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-volt shadow-[4px_4px_0_0_#CBFF00] transition hover:bg-volt hover:text-ink">' +
              '<i data-lucide="message-circle" class="h-4 w-4"></i> Open WhatsApp' +
            '</a>' +
            '<div class="mt-4">' +
              '<button type="button" id="chk-done" class="font-mono text-[10px] uppercase tracking-[0.1em] underline decoration-ink underline-offset-4 hover:text-muted">Continue shopping</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  var style = document.createElement('style');
  style.textContent =
    '#checkout-modal { opacity: 1; }' +
    '.brutal-option.is-picked { background: #0A0A0A; color: #CBFF00; }' +
    '.brutal-option.is-picked .opt-sub { color: #CBFF00; opacity: .75; }' +
    '.brutal-option.is-picked svg { color: #CBFF00; }' +
    '#checkout-form input[type="checkbox"] { accent-color: #0A0A0A; }';
  document.head.appendChild(style);

  document.body.insertAdjacentHTML('beforeend', modalHTML);

  var modal = document.getElementById('checkout-modal');
  var form = document.getElementById('checkout-form');
  var body = document.getElementById('checkout-body');
  var success = document.getElementById('checkout-success');
  var errorEl = document.getElementById('chk-error');
  var lastFocus = null;

  var fields = {
    name: document.getElementById('chk-name'),
    phone: document.getElementById('chk-phone'),
    email: document.getElementById('chk-email'),
    address: document.getElementById('chk-address'),
    area: document.getElementById('chk-area'),
    city: document.getElementById('chk-city'),
    postcode: document.getElementById('chk-postcode'),
    note: document.getElementById('chk-note')
  };

  function currentPayment() {
    var picked = document.querySelector('#chk-payment input[name="payment"]:checked');
    return picked ? picked.value : 'Cash on delivery';
  }

  function currentZone() {
    var picked = document.querySelector('#chk-zone input[name="zone"]:checked');
    return picked ? picked.value : 'inside';
  }

  function zoneLabel(zone) {
    return zone === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka';
  }

  function zoneFee(zone) {
    return zone === 'outside' ? 120 : 60;
  }

  function setPayment(value) {
    document.querySelectorAll('#chk-payment input[name="payment"]').forEach(function (input) {
      input.checked = input.value === value;
    });
    syncOptions();
  }

  function setZone(value) {
    document.querySelectorAll('#chk-zone input[name="zone"]').forEach(function (input) {
      input.checked = input.value === value;
    });
    syncOptions();
    renderSummary();
  }

  function syncOptions() {
    document.querySelectorAll('.brutal-option').forEach(function (label) {
      var input = label.querySelector('input');
      label.classList.toggle('is-picked', !!(input && input.checked));
    });
  }

  function fillForm(data) {
    Object.keys(fields).forEach(function (key) {
      if (data[key] !== undefined && fields[key]) fields[key].value = data[key];
    });
    if (data.payment) setPayment(data.payment);
    if (data.zone) setZone(data.zone);
  }

  function readForm() {
    return {
      name: fields.name.value.trim(),
      phone: fields.phone.value.trim(),
      email: fields.email.value.trim(),
      address: fields.address.value.trim(),
      area: fields.area.value.trim(),
      city: fields.city.value,
      postcode: fields.postcode.value.trim(),
      note: fields.note.value.trim(),
      payment: currentPayment(),
      zone: currentZone()
    };
  }

  function renderSummary() {
    var items = window.Shopkhana.entries();
    var subtotal = window.Shopkhana.subtotal();
    var zone = currentZone();
    var ship = zoneFee(zone);
    var total = subtotal + ship;

    document.getElementById('chk-items').innerHTML = items.map(function (p) {
      return '<div class="flex gap-3 border-b-2 border-ink py-3 first:pt-0 last:border-0 last:pb-0">' +
        '<img src="' + p.img + '" alt="' + esc(p.title) + '" class="h-[58px] w-[46px] border-2 border-ink object-cover">' +
        '<div class="min-w-0 flex-1">' +
          '<p class="truncate text-[11px] font-semibold uppercase tracking-[0.04em]">' + esc(p.title) + '</p>' +
          '<p class="mt-1 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">ID ' + esc(p.id) + ' / QTY ' + p.qty + '</p>' +
        '</div>' +
        '<span class="font-mono text-[11px] font-semibold">' + money(p.price * p.qty) + '</span>' +
      '</div>';
    }).join('');

    document.getElementById('chk-subtotal').textContent = money(subtotal);
    document.getElementById('chk-ship-label').textContent = 'Delivery (' + zoneLabel(zone) + ')';
    document.getElementById('chk-ship').textContent = ship === 0 ? 'Free' : money(ship);
    document.getElementById('chk-total').textContent = money(total);
  }

  function savedAddresses() { return read(ADDRESS_KEY, []); }

  function addressLabel(a) {
    return [a.address, a.area, a.city, a.postcode].filter(Boolean).join(', ');
  }

  function renderSaved() {
    var list = savedAddresses();
    var wrap = document.getElementById('chk-saved-wrap');
    var box = document.getElementById('chk-saved');

    if (!list.length) {
      wrap.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    wrap.classList.remove('hidden');
    box.innerHTML = list.map(function (a, index) {
      return '<div class="group relative">' +
        '<button type="button" data-use-address="' + index + '" class="w-full border-2 border-ink bg-white p-3 pr-9 text-left transition hover:bg-volt">' +
          '<span class="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">' + esc(a.name) + '</span>' +
          '<span class="mt-1 block font-mono text-[9px] uppercase tracking-[0.06em] text-muted">' + esc(a.phone) + '</span>' +
          '<span class="mt-1 block font-mono text-[9px] uppercase leading-snug tracking-[0.04em] text-muted">' + esc(addressLabel(a)) + '</span>' +
        '</button>' +
        '<button type="button" data-drop-address="' + index + '" aria-label="Remove saved address" class="absolute right-2 top-2 grid h-6 w-6 place-items-center border-2 border-ink bg-white text-ink opacity-0 transition hover:bg-sale hover:text-white group-hover:opacity-100 focus-visible:opacity-100">' +
          '<i data-lucide="x" class="h-3 w-3"></i>' +
        '</button>' +
      '</div>';
    }).join('');

    if (window.lucide) lucide.createIcons();
  }

  function saveAddress(data) {
    var prof = read(PROFILE_KEY, {});
    write(PROFILE_KEY, Object.assign({}, prof, data));

    var list = savedAddresses();
    var key = (data.phone + '|' + data.address).toLowerCase();
    var existing = -1;
    list.forEach(function (a, i) {
      if (((a.phone + '|' + a.address) || '').toLowerCase() === key) existing = i;
    });
    if (existing >= 0) list[existing] = data;
    else list.unshift(data);
    write(ADDRESS_KEY, list.slice(0, 6));
  }

  function saveOrder(order) {
    var list = read(ORDERS_KEY, []);
    list.unshift(order);
    write(ORDERS_KEY, list.slice(0, 20));
  }

  function buildMessage(order) {
    var lines = [];
    lines.push('Hello VOLT SUPPLY, I would like to place an order.');
    lines.push('');
    lines.push('Order ID: ' + order.id);
    lines.push('Name: ' + order.customer.name);
    lines.push('Phone: ' + order.customer.phone);
    if (order.customer.email) lines.push('Email: ' + order.customer.email);
    lines.push('Address: ' + order.customer.address);
    lines.push('Area: ' + order.customer.area);
    lines.push('District: ' + order.customer.city);
    if (order.customer.postcode) lines.push('Postcode: ' + order.customer.postcode);
    lines.push('Delivery area: ' + zoneLabel(order.customer.zone));
    lines.push('Payment: ' + order.customer.payment);
    if (order.customer.note) lines.push('Note: ' + order.customer.note);
    lines.push('');
    lines.push('Items:');
    order.items.forEach(function (p, i) {
      lines.push((i + 1) + '. ' + p.title + ' (ID ' + p.id + ') x' + p.qty + ' = ৳' + p.price * p.qty);
    });
    lines.push('');
    lines.push('Subtotal: ৳' + order.subtotal);
    lines.push('Delivery: ' + (order.shipping === 0 ? 'Free' : '৳' + order.shipping));
    lines.push('Total: ৳' + order.total);
    lines.push('');
    lines.push('Please confirm availability and the delivery time.');
    return lines.join('\n');
  }

  function whatsappURL(order) {
    var text = buildMessage(order);
    if (text.length > 1800) text = text.slice(0, 1800) + '...';
    return 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(text);
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
    errorEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function clearError() {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  }

  function openCheckout() {
    if (!window.Shopkhana || !window.Shopkhana.entries().length) {
      if (window.Shopkhana) window.Shopkhana.toast('Your bag is empty. Add something first.');
      return;
    }
    lastFocus = document.activeElement;

    var drawer = document.getElementById('cart-drawer');
    if (drawer && drawer.getAttribute('aria-hidden') === 'false') {
      var drawerClose = document.getElementById('cart-close');
      if (drawerClose) drawerClose.click();
    }

    body.classList.remove('hidden');
    success.classList.add('hidden');
    document.getElementById('checkout-title').textContent = 'Where does it go?';
    form.reset();
    fields.city.value = '';
    setPayment('Cash on delivery');
    setZone('inside');
    clearError();

    var profile = read(PROFILE_KEY, {});
    if (profile && profile.name) fillForm(profile);

    renderSaved();
    renderSummary();
    lucide.createIcons();

    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      document.getElementById('checkout-close').focus({ preventScroll: true });
    });
  }

  function restoreScroll() {
    var drawer = document.getElementById('cart-drawer');
    var nav = document.getElementById('nav-drawer');
    var drawerOpen = drawer && drawer.getAttribute('aria-hidden') === 'false';
    var navOpen = nav && nav.getAttribute('aria-hidden') === 'false';
    document.body.style.overflow = (drawerOpen || navOpen) ? 'hidden' : '';
  }

  function closeCheckout() {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
    restoreScroll();
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('#checkout') || e.target.closest('[data-checkout]')) {
      e.preventDefault();
      openCheckout();
      return;
    }
    if (e.target.closest('#checkout-close') || e.target.closest('[data-checkout-close]')) {
      closeCheckout();
      return;
    }
    var useBtn = e.target.closest('[data-use-address]');
    if (useBtn) {
      var list = savedAddresses();
      var picked = list[Number(useBtn.getAttribute('data-use-address'))];
      if (picked) {
        fillForm(picked);
        window.Shopkhana.toast('Address filled');
        document.getElementById('chk-name').focus();
      }
      return;
    }
    var dropBtn = e.target.closest('[data-drop-address]');
    if (dropBtn) {
      var index = Number(dropBtn.getAttribute('data-drop-address'));
      write(ADDRESS_KEY, savedAddresses().filter(function (_, i) { return i !== index; }));
      renderSaved();
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeCheckout();
  });

  document.getElementById('chk-payment').addEventListener('change', syncOptions);
  document.getElementById('chk-zone').addEventListener('change', function () {
    syncOptions();
    renderSummary();
  });
  fields.city.addEventListener('change', function () {
    setZone(fields.city.value === 'Dhaka' ? 'inside' : 'outside');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    clearError();

    if (!fields.name.value.trim()) { showError('Add a name for the parcel.'); fields.name.focus(); return; }
    if (!fields.phone.value.trim() || fields.phone.value.replace(/\D/g, '').length < 11) {
      showError('Add a valid phone number, for example 01712345678.');
      fields.phone.focus();
      return;
    }
    if (!fields.address.value.trim()) { showError('Add the delivery address.'); fields.address.focus(); return; }
    if (!fields.area.value.trim()) { showError('Add the area or thana.'); fields.area.focus(); return; }
    if (!fields.city.value) { showError('Choose a district.'); fields.city.focus(); return; }

    var items = window.Shopkhana.entries();
    if (!items.length) {
      showError('Your bag is empty. Add a product and try again.');
      return;
    }

    var data = readForm();
    var subtotal = window.Shopkhana.subtotal();
    var shipping = zoneFee(data.zone);
    var order = {
      id: 'VLT-' + Date.now().toString(36).toUpperCase().slice(-6),
      at: new Date().toISOString(),
      customer: data,
      items: items.map(function (p) { return { id: p.id, title: p.title, qty: p.qty, price: p.price }; }),
      subtotal: subtotal,
      shipping: shipping,
      total: subtotal + shipping,
      status: 'sent-to-whatsapp'
    };

    if (document.getElementById('chk-save').checked) saveAddress(data);
    else write(PROFILE_KEY, Object.assign({}, read(PROFILE_KEY, {}), data));

    saveOrder(order);

    var url = whatsappURL(order);
    var win = null;
    try { win = window.open(url, '_blank'); } catch (err) {}
    if (win) win.opener = null;

    document.getElementById('chk-order-id').textContent = order.id;
    document.getElementById('chk-wa-link').href = url;
    body.classList.add('hidden');
    success.classList.remove('hidden');
    document.getElementById('checkout-title').textContent = 'Order sent';
    lucide.createIcons();
    document.getElementById('chk-wa-link').focus({ preventScroll: true });

    window.Shopkhana.toast(win ? 'WhatsApp opened with your order' : 'Order ready. Tap Open WhatsApp.');
  });

  document.getElementById('chk-done').addEventListener('click', function () {
    if (window.Shopkhana) window.Shopkhana.clearCart();
    closeCheckout();
    window.Shopkhana.toast('Order sent. We will confirm on WhatsApp.');
  });

  if (window.lucide) lucide.createIcons();
})();
