/**
 * Banks Fresh Farms — main.js
 */

(function () {
  'use strict';

  /* ─── Global Cart ─────────────────────────────────────────────────── */
  var cart = { beef: [], eggs: null, beefPickup: { date: '', label: '' }, beefPickupLocation: 'atlanta' };

  /* ─── Egg Subscription Helpers ───────────────────────────────────────── */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* Pickup is the SECOND WEEKEND of each month — subscribers choose
     Saturday or Sunday and keep that day every month. */
  var EGG_PICKUP_DAYS = { sat: 6, sun: 0 };

  function secondWeekendDate(year, month, weekday) {
    var first  = new Date(year, month, 1);
    var offset = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + 7);   /* 2nd occurrence */
  }

  /* Both weekend days of the 2nd weekend, in date order. Beef pickups use
     the same run as the egg share, so a customer buying both collects
     everything on one trip. */
  function getPickupWeekendDates(count) {
    var today = new Date(); today.setHours(0,0,0,0);
    var earliest = new Date(today.getTime() + 5 * 86400000);
    var out = [], year = today.getFullYear(), month = today.getMonth();
    for (var m = 0; m < 24 && out.length < count; m++) {
      var y  = year + Math.floor((month + m) / 12);
      var mo = (month + m) % 12;
      ['sat', 'sun'].forEach(function (day) {
        if (out.length >= count) return;
        var d = secondWeekendDate(y, mo, EGG_PICKUP_DAYS[day]); d.setHours(0,0,0,0);
        if (d >= earliest) out.push({ date: d, day: day });
      });
    }
    return out;
  }

  function getEggSubDates(dayPref, count) {
    var weekday = EGG_PICKUP_DAYS[dayPref];
    if (weekday === undefined) return [];
    var today = new Date(); today.setHours(0,0,0,0);
    var earliest = new Date(today.getTime() + 5 * 86400000);   /* 5-day lead time */
    var results = [], year = today.getFullYear(), month = today.getMonth();
    for (var m = 0; m < 24 && results.length < count; m++) {
      var y  = year + Math.floor((month + m) / 12);
      var mo = (month + m) % 12;
      var d  = secondWeekendDate(y, mo, weekday); d.setHours(0,0,0,0);
      if (d >= earliest) results.push({ date: d });
    }
    return results;
  }

  /* The 6-month prepaid membership is not currently sold — its button is
     off the storefront. The plan stays known here so a cart saved while
     it was offered still renders and totals correctly instead of
     breaking. Re-adding the button is all it takes to bring it back. */
  var EGG_SUB_PLANS = ['monthly', '6-month-prepay'];

  /* Free-dozen promo — active only while configured on and not past endDate. */
  function promoActive() {
    var p = window.BFF_PROMO_FREE_DOZEN;
    if (!p || !p.active) return false;
    if (!p.endDate) return true;
    var parts = String(p.endDate).split('-');
    if (parts.length !== 3) return true;
    var end = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    end.setHours(23, 59, 59, 999);
    return new Date() <= end;
  }

  var FALLBACK_PRICING = {
    founding: { singleDozen: 5, monthlyTotal: 20, dozensPerMonth: 5, prepayTotal: 120, prepayMonths: 6 },
    upcoming: { singleDozen: 6, monthlyTotal: 25, dozensPerMonth: 5 }
  };

  /* Every egg figure the site shows, derived from one config block. */
  function eggPricing() {
    var cfg      = window.BFF_EGG_PRICING || {};
    var on       = promoActive();
    var founding = cfg.founding || FALLBACK_PRICING.founding;
    var upcoming = cfg.upcoming || FALLBACK_PRICING.upcoming;
    var live     = on ? founding : upcoming;
    var perMonth = live.dozensPerMonth || 5;
    var months   = founding.prepayMonths || 6;

    return {
      founding:      founding,
      upcoming:      upcoming,
      singleDozen:   live.singleDozen,
      monthlyTotal:  live.monthlyTotal,
      dozensPerMonth: perMonth,
      perDozen:      live.monthlyTotal / perMonth,
      prepayTotal:   founding.prepayTotal,
      prepayMonths:  months,
      prepayDozens:  perMonth * months,
      prepayPerDozen: founding.prepayTotal / (perMonth * months),
      /* Saving is measured against the upcoming monthly rate, never typed. */
      prepaySaving:  (upcoming.monthlyTotal * months) - founding.prepayTotal
    };
  }

  function money(n) { return '$' + (n % 1 ? n.toFixed(2) : n); }

  /* Paint every price and every offer sentence from that one source. */
  (function initPricing() {
    var on = promoActive();
    var p  = eggPricing();

    /* The subscription is a seasonal product. When enrollment closes,
       everything that sells it goes with it — price, features, offer and
       button — leaving a note explaining why rather than a silent gap. */
    ['eggPromoFlag', 'eggPromoBanner', 'packPriceBlock', 'packFeatures',
     'packMonthlyBtn', 'shopMembershipRow', 'packBestValueBadge'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = !on;
    });
    /* The same explanation on the shop card, not just inside the modal:
       without it the card is one price and a lot of nothing, and never
       says why the subscription people heard about is missing. */
    ['packClosedNote', 'eggClosedNote'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = on;
    });

    /* Single dozens do not collect on the second weekend the way the
       subscription and the beef do. Say which day, because nothing on
       the site books one. */
    var sdp = (typeof BFF_SINGLE_DOZEN_PICKUP === 'string')
            ? BFF_SINGLE_DOZEN_PICKUP.trim() : '';
    var eggDesc = document.getElementById('eggCardDesc');
    if (eggDesc && sdp) {
      eggDesc.textContent = 'Hand collected daily. Pick up in Savannah or Atlanta on the '
                          + sdp + '.';
    }

    /* A closed season is still a season people want to be told about.
       Rather than only apologising for the gap, the card collects the
       list for the reopening while the hens are off. */
    var reopens = (typeof BFF_PROMO_FREE_DOZEN === 'object' && BFF_PROMO_FREE_DOZEN &&
                   typeof BFF_PROMO_FREE_DOZEN.reopens === 'string')
                 ? BFF_PROMO_FREE_DOZEN.reopens.trim() : '';
    var reopenBtn = document.getElementById('eggReopenBtn');
    if (reopenBtn) {
      reopenBtn.hidden = on || !reopens;
      var lbl = document.getElementById('eggReopenLabel');
      if (lbl && reopens) lbl.textContent = 'Reopens in ' + reopens;
      if (!reopenBtn.dataset.wired) {
        reopenBtn.dataset.wired = '1';
        reopenBtn.addEventListener('click', function () {
          var planIn = document.getElementById('contactPlan');
          if (planIn) { planIn.value = 'egg-subscription-waitlist'; planIn.dataset.pickupDate = ''; }
          var contact = document.getElementById('contact');
          if (contact) contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setTimeout(function () {
            var inquiry = document.getElementById('contactInquiry');
            var message = document.getElementById('contactMessage');
            if (inquiry) {
              for (var i = 0; i < inquiry.options.length; i++) {
                if (inquiry.options[i].text === 'Poultry / Eggs Order') {
                  inquiry.selectedIndex = i; break;
                }
              }
            }
            if (message && !message.value) {
              message.value = 'Please add me to the list for the Family Subscription and let me '
                            + 'know when it reopens'
                            + (reopens ? ' in ' + reopens : '') + '.';
            }
          }, 80);
        });
      }
    }

    var txt = {
      shopSingleAmt:  money(p.singleDozen),
      shopMonthlyAmt: money(p.monthlyTotal),
      packSingleAmt:  money(p.singleDozen),
      packSingleLbl:  'per dozen · 12 eggs',
      packMonthlyLbl: money(p.monthlyTotal) + '/month · ' + p.dozensPerMonth + ' dozen',
      packMonthlyBtn: 'Start Monthly — ' + money(p.monthlyTotal) + '/mo',
      packFeatQty:    p.dozensPerMonth + ' dozen farm-fresh eggs each month',
      promoHead:      'Join while the hens are laying',
      promoBody:      'Our hens lay by daylight. The baskets are fullest in spring, ease off ' +
                      'through July, and drop sharply around the September equinox as the days ' +
                      'shorten. While the season holds, the Family Subscription is ' +
                      money(p.founding.monthlyTotal) + ' a month for ' + p.dozensPerMonth +
                      ' dozen, ' + money(p.founding.monthlyTotal / p.dozensPerMonth) +
                      ' a dozen. After September the share closes for the season and ' +
                      'single dozens go to ' + money(p.upcoming.singleDozen) + '.',
      promoUrgency:   'Enrollment closes at the end of September.'
    };
    Object.keys(txt).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = txt[id];
    });

    var perEl = document.getElementById('packMonthlyAmt');
    if (perEl) perEl.innerHTML = money(p.perDozen) + '<span class="pack-price-per">/dozen</span>';
  })();

  /* Several overlays lock page scrolling. Releasing it is only safe once
     they are ALL closed, so every close path goes through here rather
     than clearing the lock on its own and stranding whatever is still up. */
  function releaseScrollLock() {
    var stillOpen =
      document.querySelector('.cart-drawer--open') ||
      (document.getElementById('beefModal') && document.getElementById('beefModal').classList.contains('open')) ||
      (document.getElementById('packModal') && document.getElementById('packModal').classList.contains('open')) ||
      (document.getElementById('mobileNav') && document.getElementById('mobileNav').classList.contains('open')) ||
      (document.getElementById('photoZoom') && !document.getElementById('photoZoom').hidden);
    if (!stillOpen) document.body.style.overflow = '';
  }

  function saveCart() {
    try { localStorage.setItem('bff_cart', JSON.stringify(cart)); } catch (e) {}
  }

  (function loadCart() {
    try {
      var saved = localStorage.getItem('bff_cart');
      if (!saved) return;
      var p = JSON.parse(saved);
      if (!p || typeof p !== 'object') return;
      if (Array.isArray(p.beef)) cart.beef = p.beef;
      if (p.eggs !== undefined) {
        cart.eggs = p.eggs;
        if (cart.eggs && typeof cart.eggs === 'object') {
          if (!('cadence' in cart.eggs)) cart.eggs.cadence = '';
          /* Old carts stored a 1st/15th cadence; pickup is now a weekend day. */
          if (cart.eggs.cadence !== 'sat' && cart.eggs.cadence !== 'sun') {
            cart.eggs.cadence = '';
            cart.eggs.pickupDate = '';
            cart.eggs.pickupLabel = '';
          }
          if (!('ack1'    in cart.eggs)) cart.eggs.ack1    = false;
          if (!('ack2'    in cart.eggs)) cart.eggs.ack2    = false;
        }
      }
      if (p.beefPickup && typeof p.beefPickup === 'object') cart.beefPickup = p.beefPickup;
      if (p.beefPickupLocation) cart.beefPickupLocation = p.beefPickupLocation;
    } catch (e) {}
  })();

  function cartTotal() {
    var t = 0;
    cart.beef.forEach(function (item) { t += item.sub; });
    if (cart.eggs) t += cart.eggs.total;
    return t;
  }

  /* GA sales tax: raw meat + eggs are exempt; seasonings are taxable.
     Rate depends on pickup location (Atlanta 8.9%, farm/church 7%).    */
  /* ── Sales tax ──────────────────────────────────────────────────────
     Georgia exempts food for home consumption from the 4% state rate but
     not from county and city tax, so groceries here are taxed at the
     local rate alone. Each line is taxed at the jurisdiction it is
     actually collected in, because beef and eggs can be picked up in
     different counties on the same order. See BFF_TAX in bff-config.js. */
  function taxCfg() {
    var c = (typeof BFF_TAX !== 'undefined') ? BFF_TAX : {};
    return {
      collect:     c.collect !== false,
      stateRate:   typeof c.stateRate === 'number' ? c.stateRate : 0.04,
      taxDelivery: c.taxDelivery !== false,
      local:       c.local || { farm: 0.03, church: 0.03, savannah: 0.03, atlanta: 0.049 }
    };
  }

  /* Round half up, the way tax is normally rounded. toFixed alone rounds
     0.245 down to 0.24, because 0.245 has no exact binary form and lands
     a hair under; the intermediate toFixed(6) settles that first. */
  function roundCents(n) { return Math.round((n * 100).toFixed(6)) / 100; }

  function localRate(jurisdiction) {
    var l = taxCfg().local;
    return typeof l[jurisdiction] === 'number' ? l[jurisdiction] : l.farm;
  }

  /* Where the eggs in this cart are actually collected. The share's
     location is confirmed by email after ordering, so it falls back to
     the farm rate rather than guessing a city. */
  function eggJurisdiction() {
    if (!cart.eggs) return 'farm';
    return cart.eggs.pickupType || 'farm';
  }

  function beefJurisdiction() { return cart.beefPickupLocation || 'atlanta'; }

  /* Returns { tax, rate, lines } — rate is only meaningful when the whole
     cart sits in one jurisdiction, and is used for the cart's label. */
  function computeTax(delivery) {
    var cfg = taxCfg();
    if (!cfg.collect) return { tax: 0, rate: 0, mixed: false };

    var groups = [];
    var beefTotal = 0;
    cart.beef.forEach(function (i) { beefTotal += i.sub; });
    if (beefTotal > 0) groups.push({ amount: beefTotal, jur: beefJurisdiction(), grocery: true });
    if (cart.eggs)     groups.push({ amount: cart.eggs.total, jur: eggJurisdiction(), grocery: true });

    /* Delivery rides at the rate of the largest group it is carrying. */
    if (delivery > 0 && cfg.taxDelivery && groups.length) {
      var biggest = groups.slice().sort(function (a, b) { return b.amount - a.amount; })[0];
      groups.push({ amount: delivery, jur: biggest.jur, grocery: biggest.grocery });
    }

    var tax = 0, seen = {};
    groups.forEach(function (g) {
      var rate = localRate(g.jur) + (g.grocery ? 0 : cfg.stateRate);
      tax += g.amount * rate;
      seen[rate] = true;
    });

    var rates = Object.keys(seen);
    return {
      tax:   roundCents(tax),
      rate:  rates.length === 1 ? parseFloat(rates[0]) : 0,
      mixed: rates.length > 1
    };
  }

  /* Delivery fee: a flat charge whenever delivery is chosen. */
  function getDeliveryFee() {
    var fee    = (typeof BFF_DELIVERY_FEE !== 'undefined') ? BFF_DELIVERY_FEE : 15;
    var toggle = document.getElementById('cartDeliveryToggle');
    if (!toggle || !toggle.checked) return 0;
    return fee;
  }

  /* Recompute and write all totals to the cart drawer footer. */
  function updateCartTotals() {
    var subtotal  = cartTotal();
    var delivery  = getDeliveryFee();
    var taxInfo   = computeTax(delivery);
    var tax       = taxInfo.tax;
    var grand     = subtotal + delivery + tax;

    var subEl      = document.getElementById('cartSubtotalAmt');
    var delivEl    = document.getElementById('cartDeliveryLine');
    var delivAmtEl = document.getElementById('cartDeliveryLineAmt');
    var noteEl     = document.getElementById('cartDeliveryNote');
    var taxEl      = document.getElementById('cartTaxAmt');
    var totalEl    = document.getElementById('cartDrawerTotalAmt');

    if (subEl)   subEl.textContent   = '$' + subtotal.toFixed(2);
    if (taxEl)   taxEl.textContent   = '$' + tax.toFixed(2);

    /* Name the rate when the whole cart sits in one jurisdiction, so the
       figure can be checked rather than taken on faith. */
    var taxLabelEl = document.getElementById('cartTaxLabel');
    if (taxLabelEl) {
      taxLabelEl.textContent = taxInfo.mixed
        ? 'Sales tax (GA, by pickup)'
        : (taxInfo.rate > 0
            ? 'Sales tax (GA ' + (taxInfo.rate * 100).toFixed(1).replace(/\.0$/, '') + '%)'
            : 'Sales tax (GA)');
    }
    if (totalEl) totalEl.textContent = '$' + grand.toFixed(2);

    var fee          = (typeof BFF_DELIVERY_FEE !== 'undefined') ? BFF_DELIVERY_FEE : 15;
    var toggle       = document.getElementById('cartDeliveryToggle');
    var wantsDelivery = toggle && toggle.checked;
    if (delivEl) delivEl.style.display = wantsDelivery ? 'flex' : 'none';
    if (delivAmtEl) delivAmtEl.textContent = '$' + delivery.toFixed(2);
    if (noteEl) noteEl.textContent = '+$' + fee;
  }

  function cartLineCount() {
    return cart.beef.length + (cart.eggs ? 1 : 0);
  }

  /* ─── Cart Drawer ─────────────────────────────────────────────────── */
  var cartDrawerEl   = document.getElementById('cartDrawer');
  var cartBackdropEl = document.getElementById('cartBackdrop');

  function openCartDrawer() {
    renderCartItems();
    if (cartDrawerEl)   cartDrawerEl.classList.add('cart-drawer--open');
    if (cartBackdropEl) cartBackdropEl.classList.add('cart-backdrop--visible');
    document.body.style.overflow = 'hidden';
  }

  function clearCart() {
    cart.beef      = [];
    cart.eggs      = null;
    cart.beefPickup = { date: '', label: '' };
    cart.beefPickupLocation = 'atlanta';
    drawerSelectedPickupDate = null;
    drawerPickupType = null;
    renderCartItems();
  }

  function closeCartDrawer() {
    if (cartDrawerEl)   cartDrawerEl.classList.remove('cart-drawer--open');
    if (cartBackdropEl) cartBackdropEl.classList.remove('cart-backdrop--visible');
    releaseScrollLock();
  }

  function updateNavBadge() {
    var count = cartLineCount();
    var badge    = document.getElementById('navCartBadge');
    var badgeMob = document.getElementById('navCartBadgeMobile');
    var btn      = document.getElementById('navCartBtn');
    var btnMob   = document.getElementById('navCartBtnMobile');
    if (badge)    badge.textContent    = count;
    if (badgeMob) badgeMob.textContent = count;
    if (btn)    btn.classList.toggle('nav-cart-btn--visible',    count > 0);
    if (btnMob) btnMob.classList.toggle('nav-cart-btn--visible', count > 0);
  }

  function renderCartItems() {
    var listEl    = document.getElementById('cartItemsList');
    var emptyEl   = document.getElementById('cartEmpty');
    var footEl    = document.getElementById('cartDrawerFoot');
    var countEl   = document.getElementById('cartDrawerCount');
    var pickupPan = document.getElementById('cartPickupPanel');
    if (!listEl) return;

    var count      = cartLineCount();
    var clearBtnEl = document.getElementById('cartClearBtn');

    if (emptyEl)    emptyEl.style.display    = count === 0 ? 'block' : 'none';
    if (footEl)     footEl.style.display     = count === 0 ? 'none'  : 'block';
    if (clearBtnEl) clearBtnEl.style.display = count === 0 ? 'none'  : 'inline';

    if (count === 0) {
      listEl.innerHTML = '';
      if (pickupPan) pickupPan.style.display = 'none';
      if (countEl) countEl.textContent = '';
      updateNavBadge();
      return;
    }

    if (countEl) countEl.textContent = count + (count === 1 ? ' item' : ' items');
    updateCartTotals();

    var html = '';
    var beefPickupConfirmed = cart.beefPickup && cart.beefPickup.date;

    cart.beef.forEach(function (item) {
      var beefDetail = '$' + item.price.toFixed(2) + '/lb · Grass Fed Black Angus · ' +
        (beefPickupConfirmed ? cart.beefPickup.label : 'Pickup, select location & date below');
      html += '<div class="cart-item" data-item="beef|' + item.name + '">' +
        '<div class="cart-item-row">' +
          '<div class="cart-item-info">' +
            '<span class="cart-item-name">' + item.name + '</span>' +
            '<span class="cart-item-detail">' + beefDetail + '</span>' +
          '</div>' +
          '<span class="cart-item-price" id="beefPrice|' + item.name + '">$' + item.sub.toFixed(2) + '</span>' +
        '</div>' +
        '<div class="cart-item-footer">' +
          '<div class="cart-qty-stepper">' +
            '<button type="button" class="cart-qty-btn" data-qty-change="beef|' + item.name + '|-1" aria-label="Decrease">&#8722;</button>' +
            '<span class="cart-qty-val" id="beefQty|' + item.name + '">' + item.qty + ' lb</span>' +
            '<button type="button" class="cart-qty-btn" data-qty-change="beef|' + item.name + '|1" aria-label="Increase">+</button>' +
          '</div>' +
          '<button type="button" class="cart-item-remove" data-remove="beef|' + item.name + '">Remove</button>' +
        '</div>' +
        '</div>';
    });

    if (cart.eggs) {
      var pickupSet = cart.eggs.plan === 'single-dozen' && cart.eggs.pickupDate;
      var pickupHtml = '';
      if (pickupSet) {
        pickupHtml = '<div class="cart-pickup-set">' +
          '<span class="cart-pickup-set-check">✓</span>' +
          '<span>' + cart.eggs.pickupLabel + '</span>' +
          '<button type="button" class="cart-pickup-change" data-action="change-pickup">Change</button>' +
          '</div>';
      }
      html += '<div class="cart-item cart-item--eggs">' +
        '<div class="cart-item-row">' +
          '<div class="cart-item-info">' +
            '<span class="cart-item-name">' + cart.eggs.label + '</span>' +
            (cart.eggs.sublabel ? '<span class="cart-item-detail">' + cart.eggs.sublabel + '</span>' : '') +
          '</div>' +
          '<span class="cart-item-price">$' + cart.eggs.total.toFixed(2) + '</span>' +
        '</div>' +
        pickupHtml +
        '<button type="button" class="cart-item-remove" data-remove="eggs">Remove</button>' +
        '</div>';
    }

    listEl.innerHTML = html;

    /* Beef Atlanta pickup panel */
    if (cart.beef.length > 0) renderBeefPickupPanel(listEl);

    /* Egg subscription pickup panel */
    if (cart.eggs && EGG_SUB_PLANS.indexOf(cart.eggs.plan) !== -1) {
      renderEggSubscriptionPanel(listEl);
    }

    /* Egg pickup panel (single-dozen only) */
    var needsEggPickup = cart.eggs &&
      cart.eggs.plan === 'single-dozen' &&
      !cart.eggs.pickupDate;
    if (pickupPan) pickupPan.style.display = needsEggPickup ? 'block' : 'none';

    updateNavBadge();
    saveCart();
  }

  function renderBeefPickupPanel(container) {
    var today = new Date(); today.setHours(0,0,0,0);
    var loc   = cart.beefPickupLocation || 'atlanta';

    var panel = document.createElement('div');
    panel.className = 'cart-pickup-panel cart-beef-pickup-panel';

    var hdr = document.createElement('div');
    hdr.className = 'cart-pickup-panel-hdr';
    hdr.innerHTML = '<span class="cart-pickup-panel-title">Beef Pickup Location</span>';
    panel.appendChild(hdr);

    /* Location toggle tabs */
    var tabs = document.createElement('div');
    tabs.className = 'beef-loc-tabs';
    ['atlanta', 'savannah'].forEach(function (locKey) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'beef-loc-tab' + (loc === locKey ? ' beef-loc-tab--active' : '');
      tab.textContent = locKey === 'atlanta' ? 'Atlanta' : 'Savannah';
      tab.addEventListener('click', function () {
        if (cart.beefPickupLocation === locKey) return;
        cart.beefPickupLocation = locKey;
        cart.beefPickup = { date: '', label: '' };
        saveCart();
        renderCartItems();
      });
      tabs.appendChild(tab);
    });
    panel.appendChild(tabs);

    /* Date selection area */
    if (cart.beefPickup && cart.beefPickup.date) {
      var setDiv = document.createElement('div');
      setDiv.className = 'cart-pickup-set';
      setDiv.innerHTML = '<span class="cart-pickup-set-check">✓</span>' +
        '<span>' + cart.beefPickup.label + '</span>';
      var changeBtn = document.createElement('button');
      changeBtn.type = 'button';
      changeBtn.className = 'cart-pickup-change';
      changeBtn.textContent = 'Change';
      changeBtn.addEventListener('click', function () {
        cart.beefPickup = { date: '', label: '' };
        renderCartItems();
      });
      setDiv.appendChild(changeBtn);
      panel.appendChild(setDiv);
    } else {
      var cityName = loc === 'savannah' ? 'Savannah' : 'Atlanta';
      var dates    = getPickupWeekendDates(4);

      var whenHdr = document.createElement('p');
      whenHdr.className = 'egg-sub-section-label';
      whenHdr.textContent = 'Pickup is the 2nd weekend of every month. Choose your date:';
      panel.appendChild(whenHdr);

      if (dates.length === 0) {
        var msg = document.createElement('p');
        msg.className = 'cal-tbd-msg';
        msg.textContent = 'No ' + cityName + ' dates scheduled yet. Place your order and we\'ll reach out to confirm pickup.';
        panel.appendChild(msg);
        cart.beefPickup = { date: 'tbd', label: cityName + ' Pickup, date TBD' };
      } else {
        dates.forEach(function (item) {
          var dayName = item.day === 'sat' ? 'Saturday' : 'Sunday';
          var d       = item.date;
          var btn     = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cal-atlanta-date';
          btn.textContent = dayName + ' ' + MONTHS[d.getMonth()].slice(0,3) + ' ' +
            d.getDate() + ', ' + d.getFullYear();
          (function (dateObj, name) {
            btn.addEventListener('click', function () {
              var dateStr = dateObj.getFullYear() + '-' + pad2(dateObj.getMonth()+1) +
                '-' + pad2(dateObj.getDate());
              cart.beefPickup = {
                date: dateStr,
                label: cityName + ' Pickup · ' + name + ' ' + MONTHS[dateObj.getMonth()] +
                       ' ' + dateObj.getDate() + ', ' + dateObj.getFullYear()
              };
              saveCart();
              renderCartItems();
            });
          })(d, dayName);
          panel.appendChild(btn);
        });
      }
    }

    container.appendChild(panel);
  }

  function renderEggSubscriptionPanel(container) {
    var panel = document.createElement('div');
    panel.className = 'cart-pickup-panel cart-egg-sub-panel';

    var hdr = document.createElement('div');
    hdr.className = 'cart-pickup-panel-hdr';
    hdr.innerHTML = '<span class="cart-pickup-panel-title">Egg Pickup Preference</span>';
    panel.appendChild(hdr);

    /* Confirmed view */
    if (cart.eggs.pickupDate) {
      var setDiv = document.createElement('div');
      setDiv.className = 'cart-pickup-set';
      setDiv.innerHTML = '<span class="cart-pickup-set-check">✓</span>' +
        '<span>' + cart.eggs.pickupLabel + '</span>';
      var changeBtn = document.createElement('button');
      changeBtn.type = 'button';
      changeBtn.className = 'cart-pickup-change';
      changeBtn.textContent = 'Change';
      changeBtn.addEventListener('click', function () {
        cart.eggs.pickupDate  = '';
        cart.eggs.pickupLabel = '';
        saveCart();
        renderCartItems();
      });
      setDiv.appendChild(changeBtn);
      panel.appendChild(setDiv);
      container.appendChild(panel);
      return;
    }

    /* Pickup day — second weekend of every month, Saturday or Sunday */
    var cadence = cart.eggs.cadence || '';
    var cadenceHdr = document.createElement('p');
    cadenceHdr.className = 'egg-sub-section-label';
    cadenceHdr.textContent = 'Pickup is the 2nd weekend of every month. Which day suits you?';
    panel.appendChild(cadenceHdr);

    var cadenceTabs = document.createElement('div');
    cadenceTabs.className = 'beef-loc-tabs egg-cadence-tabs';
    [
      { key: 'sat', main: 'Saturday', detail: '2nd Saturday each month' },
      { key: 'sun', main: 'Sunday',   detail: '2nd Sunday each month' }
    ].forEach(function (opt) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'beef-loc-tab egg-cadence-tab' + (cadence === opt.key ? ' beef-loc-tab--active' : '');
      tab.innerHTML = '<span class="egg-cadence-tab-main">' + opt.main + '</span>' +
                      '<span class="egg-cadence-tab-detail">' + opt.detail + '</span>';
      tab.addEventListener('click', function () {
        if (cart.eggs.cadence === opt.key) return;
        cart.eggs.cadence     = opt.key;
        cart.eggs.pickupDate  = '';
        cart.eggs.pickupLabel = '';
        saveCart();
        renderCartItems();
      });
      cadenceTabs.appendChild(tab);
    });
    panel.appendChild(cadenceTabs);

    if (!cadence) { container.appendChild(panel); return; }

    /* Acknowledgment checkboxes — must check before a date can be selected */
    var isPrepay = cart.eggs.plan === '6-month-prepay';
    var ackLabels = [
      'My eggs arrive farm-fresh and unwashed. I\'ll store them on the counter and refrigerate only after washing.',
      'I collect all 5 dozen on the 2nd ' +
        (cadence === 'sat' ? 'Saturday' : 'Sunday') +
        ' of each month, and it is up to me to collect them on that day.'
    ];

    var dateBtns = [];
    function syncDateBtns() {
      var ready = cart.eggs.ack1 && cart.eggs.ack2;
      dateBtns.forEach(function (b) {
        b.disabled = !ready;
        b.classList.toggle('cal-atlanta-date--locked', !ready);
      });
      if (hint) hint.style.display = ready ? 'none' : 'block';
    }

    var discDiv = document.createElement('div');
    discDiv.className = 'egg-sub-disclosures';

    var discHdr = document.createElement('p');
    discHdr.className = 'egg-sub-section-label';
    discHdr.textContent = 'Please review and accept:';
    discDiv.appendChild(discHdr);

    ackLabels.forEach(function (text, idx) {
      var lbl = document.createElement('label');
      lbl.className = 'egg-sub-check-label';
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.className = 'egg-sub-check';
      chk.checked = idx === 0 ? cart.eggs.ack1 : cart.eggs.ack2;
      chk.addEventListener('change', function () {
        if (idx === 0) cart.eggs.ack1 = chk.checked;
        else           cart.eggs.ack2 = chk.checked;
        saveCart();
        syncDateBtns();
      });
      lbl.appendChild(chk);
      lbl.appendChild(document.createTextNode(' ' + text));
      discDiv.appendChild(lbl);
    });
    panel.appendChild(discDiv);

    /* First pickup date selection */
    var dateHdr = document.createElement('p');
    dateHdr.className = 'egg-sub-section-label';
    dateHdr.textContent = 'Select your first pickup:';
    panel.appendChild(dateHdr);

    var hint = document.createElement('p');
    hint.className = 'egg-sub-hint';
    hint.textContent = 'Accept both notes above to choose your date.';
    panel.appendChild(hint);

    var dates = getEggSubDates(cadence, 2);
    if (dates.length === 0) {
      var noMsg = document.createElement('p');
      noMsg.className = 'cal-tbd-msg';
      noMsg.textContent = "No upcoming dates available yet. We'll confirm your first pickup by email after ordering.";
      panel.appendChild(noMsg);
    } else {
      var dayName = cadence === 'sat' ? 'Saturday' : 'Sunday';
      var perPickup = 5;   /* prepay is the same 5 dz a month, prepaid at a lower rate */
      dates.forEach(function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cal-atlanta-date';
        btn.innerHTML = dayName + ' ' + MONTHS[item.date.getMonth()].slice(0,3) + ' ' +
          item.date.getDate() + ', ' + item.date.getFullYear() +
          ' <span class="egg-date-qty">— ' + perPickup + ' dz</span>';
        (function (d) {
          btn.addEventListener('click', function () {
            var dateStr = d.getFullYear() + '-' + pad2(d.getMonth()+1) + '-' + pad2(d.getDate());
            cart.eggs.pickupDate  = dateStr;
            cart.eggs.freeDozen   = isPrepay;
            cart.eggs.pickupLabel = '2nd ' + dayName + ' each month · First: ' +
              dayName + ' ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() +
              ' (' + perPickup + ' dz)';
            saveCart();
            renderCartItems();
          });
        })(item.date);
        dateBtns.push(btn);
        panel.appendChild(btn);
      });
    }

    var note = document.createElement('p');
    note.className = 'egg-sub-note';
    note.textContent = 'Eggs are 1–14 days old at pickup, about 7 on average. ' +
      "We'll confirm your pickup location by email before your first date, and reach out directly if a date ever has to change.";
    panel.appendChild(note);

    syncDateBtns();
    container.appendChild(panel);
  }

  /* ─── Smooth Scroll ───────────────────────────────────────────────── */
  document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
    anchor.addEventListener('click', function (e) {
      var targetId = this.getAttribute('href');
      if (!targetId || targetId === '#') return;
      var target = document.querySelector(targetId);
      if (!target) return;

      e.preventDefault();

      var nav = document.getElementById('nav');
      var navH = nav ? nav.offsetHeight : 0;
      var top = target.getBoundingClientRect().top + window.scrollY - navH;

      window.scrollTo({ top: top, behavior: 'smooth' });

      closeMobileNav();
    });
  });


  /* ─── Mobile Nav Toggle ──────────────────────────────────────────── */
  var hamburger  = document.getElementById('hamburger');
  var mobileNav  = document.getElementById('mobileNav');

  function openMobileNav() {
    mobileNav.classList.add('open');
    hamburger.innerHTML = '&times;';
    document.body.style.overflow = 'hidden';
  }

  function closeMobileNav() {
    mobileNav.classList.remove('open');
    hamburger.innerHTML = '&#9776;';
    releaseScrollLock();
  }

  if (hamburger && mobileNav) {
    hamburger.addEventListener('click', function () {
      if (mobileNav.classList.contains('open')) {
        closeMobileNav();
      } else {
        openMobileNav();
      }
    });
  }

  /* Escape handled in cart drawer section below */

  /* ─── Form Validation Toast ──────────────────────────────── */
  var formToast      = document.getElementById('formToast');
  var formToastClose = document.getElementById('formToastClose');
  var contactForm    = document.querySelector('.contact-form');
  var toastTimer;

  function showToast(msg) {
    if (!formToast) return;
    clearTimeout(toastTimer);
    if (msg) {
      var msgEl = formToast.querySelector('.form-toast-msg');
      if (msgEl) msgEl.textContent = msg;
    }
    formToast.classList.add('show');
    toastTimer = setTimeout(hideToast, 4000);
  }

  function hideToast() {
    if (formToast) formToast.classList.remove('show');
  }

  if (formToastClose) {
    formToastClose.addEventListener('click', hideToast);
  }

  function showFormSuccess() {
    cart.beef = []; cart.eggs = null; cart.beefPickup = { date: '', label: '' }; cart.beefPickupLocation = 'atlanta'; renderCartItems(); closeCartDrawer();
    var successEl = document.getElementById('formSuccess');
    if (contactForm)  contactForm.style.display  = 'none';
    if (successEl)    successEl.style.display     = 'block';
    var contactSec = document.getElementById('contact');
    if (contactSec) {
      var navEl = document.getElementById('nav');
      var offset = navEl ? navEl.offsetHeight : 0;
      var top = contactSec.getBoundingClientRect().top + window.pageYOffset - offset - 16;
      window.scrollTo({ top: top, behavior: 'smooth' });
    }
  }

  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();

      var fields = contactForm.querySelectorAll('input[required], select[required], textarea[required]');
      var allFilled = true;
      fields.forEach(function (field) {
        if (!field.value.trim()) allFilled = false;
      });
      if (!allFilled) {
        showToast('Almost there! We just need all your info so the Banks family can get back to you.');
        return;
      }

      var planInput = document.getElementById('contactPlan');
      var submitBtn = document.getElementById('formSubmitBtn');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }

      var data = {
        firstName:   contactForm.querySelector('[name="First Name"]').value.trim(),
        lastName:    contactForm.querySelector('[name="Last Name"]').value.trim(),
        email:       contactForm.querySelector('[name="Email"]').value.trim(),
        phone:       contactForm.querySelector('[name="Phone"]').value.trim(),
        plan:        planInput ? (planInput.value || 'inquiry') : 'inquiry',
        pickupDate:  planInput ? (planInput.dataset.pickupDate || null) : null,
        inquiryType: document.getElementById('contactInquiry').value,
        message:     document.getElementById('contactMessage').value.trim()
      };

      var submit = window.BFF
        ? window.BFF.submitForm(data)
        : Promise.resolve({ ok: true, fallback: true });

      submit
        .then(function (res) {
          if (res && res.ok) {
            if (res.fallback) {
              var typeMap = {
                'Beef Order':           'BEEF',
                'Poultry / Eggs Order': 'EGG',
                'Signature Seasonings': 'SEAS',
                'Herbal Products':      'HERB',
                'Merch':                'MERCH',
                'Wholesale / B2B':      'B2B',
                'Mixed Order':          'MIX'
              };
              var now = new Date();
              var ymd = now.getFullYear().toString() +
                        ('0' + (now.getMonth() + 1)).slice(-2) +
                        ('0' + now.getDate()).slice(-2);
              var hhmm = ('0' + now.getHours()).slice(-2) +
                         ('0' + now.getMinutes()).slice(-2);
              var typeCode = typeMap[data.inquiryType] || 'INQ';
              var orderId = typeCode + '-' + ymd + '-' + hhmm;
              var subject = 'BFF Order [' + orderId + ']';
              var body =
                'Order ID: ' + orderId + '\n' +
                'Name: ' + data.firstName + ' ' + data.lastName + '\n' +
                'Email: ' + data.email + '\n' +
                'Phone: ' + (data.phone || '') + '\n' +
                'Interest: ' + (data.inquiryType || '') + '\n' +
                (data.pickupDate ? 'Pickup Date: ' + data.pickupDate + '\n' : '') +
                (data.plan && data.plan !== 'inquiry' ? 'Plan: ' + data.plan + '\n' : '') +
                '\n' + (data.message || '');
              var orderCC = 'becomingbanks23@gmail.com,jbanks012386@yahoo.com,ecjones20@gmail.com';
              window.location.href =
                'mailto:banksfreshfarms@gmail.com' +
                '?cc=' + encodeURIComponent(orderCC) +
                '&subject=' + encodeURIComponent('[HIGH PRIORITY] ' + subject) +
                '&body=' + encodeURIComponent(body);
            }
            showFormSuccess();
          } else {
            showToast('Something went wrong. Email us at banksfreshfarms@gmail.com');
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send Message'; }
          }
        })
        .catch(function () {
          showToast('Something went wrong. Email us at banksfreshfarms@gmail.com');
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Send Message'; }
        });
    });
  }

  var MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];

  /* ─── Eggs Pack Modal ─────────────────────────────────────── */
  var packModal      = document.getElementById('packModal');
  var packModalClose = document.getElementById('packModalClose');
  var shopEggsBtn    = document.getElementById('shopEggsBtn');

  /* ─── Dozen stepper ──────────────────────────────────────── */
  var eggsQty       = 1;
  var EGG_PRICE     = eggPricing().singleDozen;
  var eggsQtyEl     = document.getElementById('eggsQty');
  var eggsTotalEl   = document.getElementById('eggsStepperTotal');
  var eggsOrderBtn  = document.getElementById('eggsOrderBtn');
  var eggsQtyMinus  = document.getElementById('eggsQtyMinus');
  var eggsQtyPlus   = document.getElementById('eggsQtyPlus');

  function updateEggsStepper() {
    var total = eggsQty * EGG_PRICE;
    if (eggsQtyEl)    eggsQtyEl.textContent   = eggsQty;
    if (eggsTotalEl)  eggsTotalEl.textContent  = '$' + total + ' total';
    if (eggsOrderBtn) {
      eggsOrderBtn.textContent = 'Order Now — $' + total;
      eggsOrderBtn.setAttribute('data-order',
        eggsQty + ' dozen pasture-raised eggs · $' + total + ' one-time');
    }
  }

  if (eggsQtyMinus) {
    eggsQtyMinus.addEventListener('click', function () {
      if (eggsQty > 1) { eggsQty--; updateEggsStepper(); }
    });
  }
  if (eggsQtyPlus) {
    eggsQtyPlus.addEventListener('click', function () {
      if (eggsQty < 8) { eggsQty++; updateEggsStepper(); }
    });
  }


  function openPackModal() {
    if (!packModal) return;
    packModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    eggsQty = 1;
    updateEggsStepper();
    if (window.BFF) window.BFF.loadCapacity();
  }

  function closePackModal() {
    if (!packModal) return;
    packModal.classList.remove('open');
    releaseScrollLock();
  }

  if (shopEggsBtn) {
    shopEggsBtn.addEventListener('click', function (e) {
      e.preventDefault();
      openPackModal();
    });
  }

  if (packModalClose) {
    packModalClose.addEventListener('click', closePackModal);
  }

  if (packModal) {
    packModal.addEventListener('click', function (e) {
      if (e.target === packModal) closePackModal();
    });

    packModal.querySelectorAll('.pack-card-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var plan = btn.getAttribute('data-plan') || '';

        /* Build cart egg item */
        var eggTotal = 0;
        var eggLabel = '';
        var eggSublabel = '';

        var pr = eggPricing();

        if (plan === 'single-dozen') {
          eggTotal = eggsQty * EGG_PRICE;
          eggLabel = eggsQty + (eggsQty === 1 ? ' Dozen' : ' Dozen') + ' Pasture-Raised Eggs';
          eggSublabel = money(pr.singleDozen) + '/dozen · One-Time · Pickup TBD';
        } else if (plan === 'monthly') {
          eggTotal = pr.monthlyTotal;
          eggLabel = 'Monthly Egg Share';
          eggSublabel = money(pr.monthlyTotal) + '/mo · ' + pr.dozensPerMonth +
            ' dozen a month · ' + money(pr.perDozen) + '/dozen · Billed monthly';
        } else if (plan === '6-month-prepay') {
          /* One-time charge for the whole term — never a recurring $120. */
          eggTotal = pr.prepayTotal;
          eggLabel = 'Founding Membership — 6 Months Prepaid';
          eggSublabel = money(pr.prepayTotal) + ' once · ' + pr.dozensPerMonth +
            ' dozen a month for ' + pr.prepayMonths + ' months · ' + pr.prepayDozens +
            ' dozen total · ' + money(pr.prepayPerDozen) + '/dozen locked';
        } else {
          eggLabel = order || 'Egg order';
        }

        cart.eggs = { plan: plan, label: eggLabel, sublabel: eggSublabel,
                      total: eggTotal, pickupDate: '', pickupLabel: '', qty: eggsQty,
                      cadence: '', ack1: false, ack2: false };
        closePackModal();
        openCartDrawer();
        initDrawerCalendar();
      });
    });
  }


  /* ─── Nav (fixed) + spacer setup ─────────────────────────────────── */
  var nav       = document.getElementById('nav');
  var navSpacer = document.getElementById('navSpacer');

  function setSpacerToFullNav() {
    if (!nav || !navSpacer) return;
    var wasScrolled = nav.classList.contains('nav--scrolled');
    if (wasScrolled) nav.classList.remove('nav--scrolled');
    navSpacer.style.height = nav.offsetHeight + 'px';
    if (wasScrolled) nav.classList.add('nav--scrolled');
  }

  setSpacerToFullNav();
  updateNavBadge(); // sync badge from any cart restored out of localStorage
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(setSpacerToFullNav);
  }
  window.addEventListener('load', setSpacerToFullNav);

  var logoImg = nav && nav.querySelector('.nav-logo img');
  if (logoImg) {
    if (logoImg.complete) { setSpacerToFullNav(); }
    else { logoImg.addEventListener('load', setSpacerToFullNav); }
  }

  function syncMobileNavTop() {
    if (mobileNav && nav) mobileNav.style.top = nav.offsetHeight + 'px';
  }

  function getScrollY() {
    return Math.max(0,
      window.pageYOffset !== undefined ? window.pageYOffset :
      (document.documentElement.scrollTop || document.body.scrollTop || 0)
    );
  }

  var scrollTicking = false;

  var mobileShopBarEl = document.getElementById('mobileShopBar');
  var shopSectionEl   = document.getElementById('shop');

  function handleScroll() {
    if (!nav) return;
    var scrolled = getScrollY() > 60;
    nav.style.boxShadow = scrolled ? '0 2px 24px rgba(0,0,0,0.5)' : 'none';
    if (scrolled) {
      nav.classList.add('nav--scrolled');
    } else {
      nav.classList.remove('nav--scrolled');
      closeMobileNav();
    }
    syncMobileNavTop();

    /* Hide mobile shop bar once the shop section is in view */
    if (mobileShopBarEl && shopSectionEl) {
      var shopTop = shopSectionEl.getBoundingClientRect().top;
      if (shopTop < window.innerHeight * 0.75) {
        mobileShopBarEl.classList.add('bar--hidden');
      } else {
        mobileShopBarEl.classList.remove('bar--hidden');
      }
    }

    scrollTicking = false;
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      (window.requestAnimationFrame || function (fn) { setTimeout(fn, 16); })(handleScroll);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () {
    setSpacerToFullNav();
    handleScroll();
    if (window.innerWidth > 768) {
      var shopSection = document.querySelector('.shop-section--carousel');
      if (shopSection) shopSection.classList.remove('shop-section--carousel');
      var dotsWrap = document.querySelector('.shop-carousel-dots');
      if (dotsWrap) dotsWrap.remove();
    }
  }, { passive: true });


  /* ─── Story Photo Auto-Rotate ──────────────────────────────────── */
  var slides = document.querySelectorAll('.story-slideshow .slide');
  if (slides.length > 1) {
    var current = 0;
    setInterval(function () {
      slides[current].classList.remove('active');
      current = (current + 1) % slides.length;
      slides[current].classList.add('active');
    }, 4500);
  }


  /* ─── IntersectionObserver — Fade-in ────────────────────────────────── */
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.fade-in').forEach(function (el) {
      observer.observe(el);
    });
  } else {
    document.querySelectorAll('.fade-in').forEach(function (el) {
      el.classList.add('visible');
    });
  }

  /* ─── Shop Card Carousel (mobile) ──────────────────────────── */
  function initShopCarousel() {
    if (window.innerWidth > 768) return;
    var shopSection = document.querySelector('.shop-section');
    var shopGrid    = shopSection && shopSection.querySelector('.shop-grid');
    if (!shopGrid) return;
    if (shopSection.classList.contains('shop-section--carousel')) return;

    var cards = Array.prototype.slice.call(shopGrid.querySelectorAll('.shop-card'));
    if (cards.length < 2) return;

    shopSection.classList.add('shop-section--carousel');
    cards.forEach(function (c) { c.classList.add('visible'); });

    var idx = 0;
    var autoTimer;

    var dotsWrap = document.createElement('div');
    dotsWrap.className = 'shop-carousel-dots';
    var dots = cards.map(function (_, i) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'shop-carousel-dot';
      dot.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      dotsWrap.appendChild(dot);
      return dot;
    });
    shopGrid.insertAdjacentElement('afterend', dotsWrap);

    function updateDots(n) {
      idx = ((n % cards.length) + cards.length) % cards.length;
      dots.forEach(function (d, i) {
        d.classList.toggle('shop-carousel-dot--active', i === idx);
      });
    }

    function cardStride() {
      return cards[0] ? cards[0].offsetWidth + 16 : 0;
    }

    function goTo(n) {
      n = ((n % cards.length) + cards.length) % cards.length;
      shopGrid.scrollTo({ left: n * cardStride(), behavior: 'smooth' });
      updateDots(n);
    }

    function startAuto() {
      clearInterval(autoTimer);
      autoTimer = setInterval(function () { goTo(idx + 1); }, 3500);
    }

    /* Sync dots when user swipes natively */
    var scrollDebounce;
    shopGrid.addEventListener('scroll', function () {
      clearTimeout(scrollDebounce);
      scrollDebounce = setTimeout(function () {
        var stride = cardStride();
        if (!stride) return;
        var newIdx = Math.round(shopGrid.scrollLeft / stride);
        if (newIdx !== idx) updateDots(newIdx);
      }, 80);
    }, { passive: true });

    shopGrid.addEventListener('touchstart', function () {
      clearInterval(autoTimer);
    }, { passive: true });
    shopGrid.addEventListener('touchend', function () {
      startAuto();
    }, { passive: true });

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { goTo(i); startAuto(); });
    });

    updateDots(0);
    startAuto();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('load', initShopCarousel);
  } else {
    initShopCarousel();
  }

  /* ─── Beef modal — inline video + cuts & prices + steppers ─── */
  var beefModal         = document.getElementById('beefModal');
  var beefModalClose    = document.getElementById('beefModalClose');
  var beefModalOrderBtn = document.getElementById('beefModalOrderBtn');
  var beefBtn           = document.getElementById('beefLearnMoreBtn');
  var beefVideo         = document.getElementById('beefVideo');
  var beefSummary       = document.getElementById('beefSummary');
  var beefSummaryLines  = document.getElementById('beefSummaryLines');
  var beefSummaryCount  = document.getElementById('beefSummaryCount');
  var beefCtaTotal      = document.getElementById('beefCtaTotal');
  var beefOrderTotalAmt = document.getElementById('beefOrderTotalAmt');

  /* ── Beef stock ────────────────────────────────────────────────────
     Paint both stock lists from BFF_BEEF_STOCK before anything reads
     the DOM, so a cut that has sold out in config is already marked
     sold out by the time beefCutRows is collected below. */
  function beefStockFor(cut) {
    var all = window.BFF_BEEF_STOCK || {};
    var s   = all[cut];
    /* A cut with no entry is treated as sold out. Failing this way round
       means a missing or mistyped config never sells meat we cannot
       account for. */
    if (!s || typeof s.remaining !== 'number') return { started: 0, remaining: 0 };
    return { started: typeof s.started === 'number' ? s.started : s.remaining,
             remaining: s.remaining };
  }

  function stockLabelHtml(s) {
    var live = s.remaining + ' lbs left';
    return s.started > s.remaining
      ? '<s class="stock-was">' + s.started + '</s> ' + live
      : live;
  }

  (function paintBeefStock() {
    /* Cuts list inside the modal */
    document.querySelectorAll('.beef-cut-item[data-cut]').forEach(function (row) {
      var s = beefStockFor(row.getAttribute('data-cut'));
      if (!s) return;
      var stockEl = row.querySelector('.beef-cut-stock');
      var soldEl  = row.querySelector('.beef-cut-sold-badge');

      var stepper = row.querySelector('.beef-cut-stepper');
      if (s.remaining <= 0) {
        row.classList.add('beef-cut-item--sold-out');
        if (stockEl) stockEl.hidden = true;
        if (soldEl)  soldEl.hidden = false;
        if (stepper) stepper.hidden = true;
      } else {
        row.classList.remove('beef-cut-item--sold-out');
        if (soldEl)  soldEl.hidden = true;
        if (stepper) stepper.hidden = false;
        if (stockEl) { stockEl.hidden = false; stockEl.innerHTML = stockLabelHtml(s); }
      }
    });

    /* Price list on the shop card */
    document.querySelectorAll('.beef-price-row[data-cut]').forEach(function (row) {
      var s = beefStockFor(row.getAttribute('data-cut'));
      if (!s) return;
      var stockEl = row.querySelector('.beef-price-stock');
      var soldEl  = row.querySelector('.beef-price-sold');
      if (s.remaining <= 0) {
        row.classList.add('beef-price-row--soldout');
        if (stockEl) stockEl.hidden = true;
        if (soldEl)  soldEl.hidden = false;
      } else {
        row.classList.remove('beef-price-row--soldout');
        if (soldEl)  soldEl.hidden = true;
        if (stockEl) { stockEl.hidden = false; stockEl.innerHTML = stockLabelHtml(s); }
      }
    });
  })();

  /* When the freezer is empty there is nothing to order, so the beef
     card and modal switch from selling to collecting names. Driven by
     the same config as the stock figures. */
  function beefAllSoldOut() {
    var cuts = document.querySelectorAll('.beef-cut-item[data-cut]');
    if (!cuts.length) return false;
    for (var i = 0; i < cuts.length; i++) {
      var s = beefStockFor(cuts[i].getAttribute('data-cut'));
      if (s && s.remaining > 0) return false;
    }
    return true;
  }

  (function paintBeefAvailability() {
    var out = beefAllSoldOut();
    [['beefSoldOutNote', out], ['beefWaitlistBtn', out], ['beefLearnMoreBtn', !out],
     ['beefSoldOutPanel', out], ['beefModalWaitlistBtn', out],
     ['beefModalOrderBtn', !out]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) el.hidden = !pair[1];
    });
    var keep = document.querySelector('.beef-keeping-note');
    if (keep) keep.hidden = out;   /* "buy what suits you" makes no sense with nothing to buy */

    /* The photo badge said Order Now over a card where nothing could be
       ordered. It is the first thing read on the card, so it has to
       agree with the rest of it. */
    var badge = document.getElementById('beefBadge');
    if (badge) {
      badge.textContent = out ? 'Sold Out' : 'Order Now';
      badge.classList.toggle('shop-card-badge--soldout', out);
    }
    if (!out) return;

    /* Say when the next cuts land, from one config value. With no date
       set, the copy drops the claim rather than inventing a timeframe. */
    var when = (typeof BFF_BEEF_NEXT_CUTS === 'string') ? BFF_BEEF_NEXT_CUTS.trim() : '';
    var noteEl  = document.getElementById('beefSoldOutNote');
    var panelEl = document.getElementById('beefSoldOutPanel');
    if (noteEl) {
      noteEl.textContent = when
        ? 'Every cut is spoken for. The next cuts are ready in ' + when +
          ', and the waitlist is offered first.'
        : 'Every cut is spoken for. Join the waitlist and we\u2019ll tell you the moment the next animal is ready.';
    }
    if (panelEl) {
      panelEl.textContent = when
        ? 'Every cut is sold out until ' + when + '. It is a long wait, so the waitlist ' +
          'is how we decide who gets what \u2014 join it and we will come to you first.'
        : 'Every cut is sold out. Join the waitlist and we will come to you first when the ' +
          'next animal is ready.';
    }
    /* The button label stays fixed. Folding the date into it produced
       'Join the March/April 2027 Waitlist', which wrapped to two lines
       and would break again on whatever the next date string is. The
       date is already stated directly above it. */
  })();

  /* ── Beef cuts dropdown ──────────────────────────────────────────
     The eight price rows are collapsed by default. <details> gives the
     keyboard and screen-reader behaviour for free, but it drops its
     content the moment [open] is removed, so a close animation keyed to
     [open] never runs. The class drives the animation and [open] is
     only cleared once the track has finished collapsing. */
  /* A <details> that animates open, shared by the beef cuts list and the
     seasoning price preview.

     The open/close dance is driven by a class rather than the [open]
     attribute, because the browser drops the content the instant [open]
     goes away — a close keyed to it would never animate. JS removes the
     class first and only drops [open] once the track has collapsed. */
  function wireAnimatedDrop(drop, summarySel, trackSel, label, describe) {
    if (!drop) return;
    var summary = drop.querySelector(summarySel);
    var track   = drop.querySelector(trackSel);
    if (!summary || !track) return;

    function reduced() {
      return window.matchMedia &&
             window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /* The summary carries the state, so the row says something useful
       while collapsed. */
    if (label && typeof describe === 'function') label.textContent = describe();

    function open() {
      drop.open = true;
      if (reduced()) { drop.classList.add('is-open'); return; }
      /* Two frames: the first paints the collapsed track so the second
         has a 0fr start value to animate away from. */
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { drop.classList.add('is-open'); });
      });
    }

    function close() {
      drop.classList.remove('is-open');
      if (reduced()) { drop.open = false; return; }
      var settled = false;
      function finish() {
        if (settled) return;
        settled = true;
        track.removeEventListener('transitionend', onEnd);
        if (!drop.classList.contains('is-open')) drop.open = false;
      }
      function onEnd(e) {
        if (e.propertyName === 'grid-template-rows') finish();
      }
      track.addEventListener('transitionend', onEnd);
      /* transitionend can be missed on a backgrounded tab, which would
         leave the panel open but visually collapsed. */
      setTimeout(finish, 420);
    }

    summary.addEventListener('click', function (e) {
      e.preventDefault();
      if (drop.open && drop.classList.contains('is-open')) close();
      else open();
    });
  }

  (function beefCutsDrop() {
    var drop = document.getElementById('beefCutsDrop');
    if (!drop) return;

    /* Derived from BFF_BEEF_STOCK, so the collapsed line cannot drift
       from the rows inside. */
    function describe() {
      var rows = drop.querySelectorAll('.beef-price-row[data-cut]');
      var total = rows.length, inStock = 0, lowest = null;
      rows.forEach(function (row) {
        var st = beefStockFor(row.getAttribute('data-cut'));
        if (!st || st.remaining <= 0) return;
        inStock++;
        var amt = row.querySelector('.beef-price-amt');
        var n = amt ? parseFloat(amt.textContent.replace(/[^0-9.]/g, '')) : NaN;
        if (!isNaN(n) && (lowest === null || n < lowest)) lowest = n;
      });
      if (!total) return 'Cuts & prices';
      if (inStock === 0) return total + ' cuts · all sold out · see prices';
      return inStock + ' of ' + total + ' cuts available' +
             (lowest !== null ? ' · from $' + lowest.toFixed(2) + '/lb' : '');
    }

    wireAnimatedDrop(drop, '.beef-cuts-summary', '.beef-cuts-track',
                     document.getElementById('beefCutsSummaryText'), describe);
  })();

  /* Signature Seasonings: blends and prices, painted from BFF_SEASONINGS.
     The line is not on sale yet, so this is a preview \u2014 the prices are
     shown so people can plan, and the button still joins the notify
     list. Everything the card says comes from the config block, so the
     pills, the rows and the collapsed summary cannot contradict each
     other or the launch date. */
  (function paintSeasonings() {
    var when = (typeof BFF_SEASONINGS_LAUNCH === 'string') ? BFF_SEASONINGS_LAUNCH.trim() : '';
    var cfg  = (typeof BFF_SEASONINGS === 'object' && BFF_SEASONINGS) ? BFF_SEASONINGS : {};
    var blends = Array.isArray(cfg.blends) ? cfg.blends : [];
    var tiers  = Array.isArray(cfg.tiers)  ? cfg.tiers  : [];
    var onSale = cfg.onSale === true;
    var showWholesale = cfg.showWholesale !== false;

    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function price(n) {
      return (n % 1) ? '$' + n.toFixed(2) : '$' + n;
    }

    /* ── Headline copy ───────────────────────────────────────── */
    var badge = document.getElementById('seasoningsBadge');
    var desc  = document.getElementById('seasoningsDesc');
    var btn   = document.getElementById('seasoningsNotifyBtn');

    if (onSale) {
      /* There is no seasoning checkout yet, so "available" sends people
         to the contact form rather than promising a cart that is not
         built. See the warning on onSale in bff-config.js. */
      if (badge) badge.textContent = 'Available';
      if (desc)  desc.textContent  = 'Hand-crafted blends, Georgia-made. Prices below — ' +
                                     'get in touch and we’ll sort your order.';
      if (btn)   btn.textContent   = 'Ask About Seasonings';
    } else if (when) {
      if (badge) badge.textContent = when;
      if (desc)  desc.textContent  = 'Hand-crafted blends, Georgia-made. Launching ' + when +
                                     '. Prices below so you can plan ahead.';
      if (btn)   btn.textContent   = 'Tell Me When They Drop';
    } else {
      if (desc) desc.textContent = 'Hand-crafted blends, Georgia-made. Prices below so you ' +
                                   'can plan ahead. Be first to know when they drop.';
    }

    /* The button is the only way to act on these prices, so it drops the
       customer into the contact form with the enquiry already chosen and
       a message written for them — the same move as the beef waitlist. */
    if (btn) {
      btn.addEventListener('click', function () {
        var planIn = document.getElementById('contactPlan');
        if (planIn) { planIn.value = 'seasonings-waitlist'; planIn.dataset.pickupDate = ''; }
        setTimeout(function () {
          var inquiry = document.getElementById('contactInquiry');
          var message = document.getElementById('contactMessage');
          if (inquiry) {
            for (var i = 0; i < inquiry.options.length; i++) {
              if (inquiry.options[i].text === 'Signature Seasonings') {
                inquiry.selectedIndex = i; break;
              }
            }
          }
          if (message && !message.value) {
            message.value = onSale
              ? 'I’d like to order Signature Seasonings. Please let me know how.'
              : (when
                  ? 'Please tell me when Signature Seasonings launch in ' + when + '.'
                  : 'Please tell me when Signature Seasonings are available.');
          }
        }, 80);
      });
    }

    /* ── Blend pills ─────────────────────────────────────────── */
    var pills = document.getElementById('seasoningBlends');
    if (pills && blends.length) {
      /* One tile per blend: the label big enough to read, its name under
         it, and the ingredient panel a tap away. A thumbnail small
         enough to sit beside text is too small to show anything, so the
         art gets the row to itself. */
      pills.innerHTML = blends.map(function (b) {
        var art = b.label || {};
        var front = art.front
          ? '<button type="button" class="seasoning-tile-art"' +
              ' data-zoom-src="' + esc(art.front) + '"' +
              ' data-zoom-label="' + esc(b.name) + ' — front label"' +
              ' aria-label="View the ' + esc(b.name) + ' label">' +
              /* The tile shows a 420px copy; the full-size panel is only
                 fetched when somebody actually opens it. */
              '<img src="' + esc(art.thumb || art.front) + '" alt="" loading="lazy" />' +
            '</button>'
          : '';
        var back = art.back
          ? '<button type="button" class="seasoning-tile-link"' +
              ' data-zoom-src="' + esc(art.back) + '"' +
              ' data-zoom-label="' + esc(b.name) + ' — ingredients">' +
              'Ingredients</button>'
          : '';
        /* The declaration is a picture now, which a screen reader and a
           search engine cannot read. Keep it as real text too. */
        var spoken = [];
        if (b.note) spoken.push('Ingredients: ' + b.note + '.');
        if (b.use)  spoken.push('Perfect for ' + b.use.toLowerCase() + '.');
        return '<div class="seasoning-tile">' + front +
                 '<span class="seasoning-tile-name">' + esc(b.name) + '</span>' +
                 back +
                 (spoken.length
                   ? '<span class="seasoning-tile-sr">' + esc(spoken.join(' ')) + '</span>'
                   : '') +
               '</div>';
      }).join('');
    }

    /* ── The price on the card face ─────────────────────────────
       Retail only. The wholesale tiers sit behind an enquiry: see
       showWholesale in bff-config.js for why they are not printed
       next to the retail price. Same markup as the egg card's rows,
       so the three shop cards read alike. */
    var retail    = tiers.filter(function (t) { return t.audience !== 'wholesale'; });
    var wholesale = tiers.filter(function (t) { return t.audience === 'wholesale'; });
    var shown     = showWholesale ? retail.concat(wholesale) : retail;

    var box = document.getElementById('seasoningPrices');
    if (box) {
      box.innerHTML = shown.map(function (t) {
        /* A minimum is a condition of the price, not a footnote, so it
           sits in the badge column rather than buried in grey. */
        var badge = (t.min > 1) ? t.min + '+ bottles'
                  : (t.audience === 'wholesale' ? 'Wholesale' : 'Either blend');
        var unit  = /bottle/i.test(t.size) ? '/bottle' : '/bag';
        return '<li class="beef-price-row">' +
                 '<span class="beef-price-cut">' + esc(t.size) + '</span>' +
                 '<span class="beef-price-stock">' + esc(badge) + '</span>' +
                 '<span class="beef-price-amt">' + price(t.price) +
                   '<span class="beef-price-unit">' + unit + '</span></span>' +
               '</li>';
      }).join('');
    }

    /* ── Wholesale, as a conversation rather than a price ──────── */
    var wBtn = document.getElementById('seasoningWholesaleBtn');
    if (wBtn) {
      var offerWholesale = wholesale.length > 0 && !showWholesale;
      wBtn.hidden = !offerWholesale;
      if (offerWholesale) {
        wBtn.addEventListener('click', function () {
          var planIn = document.getElementById('contactPlan');
          if (planIn) { planIn.value = 'seasonings-wholesale'; planIn.dataset.pickupDate = ''; }
          var contact = document.getElementById('contact');
          if (contact) contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setTimeout(function () {
            var inquiry = document.getElementById('contactInquiry');
            var message = document.getElementById('contactMessage');
            if (inquiry) {
              for (var i = 0; i < inquiry.options.length; i++) {
                if (inquiry.options[i].text === 'Wholesale / B2B') { inquiry.selectedIndex = i; break; }
              }
            }
            if (message && !message.value) {
              message.value = 'Please send me the wholesale sheet for Signature Seasonings. '
                            + 'I\u2019m interested in cases and 32 oz bags.';
            }
          }, 80);
        });
      }
    }

    /* Secondary matter folded away so the card stands as tall as what
       it is actually selling. Same motion as the beef cuts list. The
       preview note above stays in the open: a price somebody can see
       needs its caveat where they can see it too. */
    var drop = document.getElementById('seasoningDrop');
    if (drop) wireAnimatedDrop(drop, '.card-drop-summary', '.card-drop-track');

    /* ── The honest footnote ────────────────────────────────────
       A price on the card face looks like a price you can pay, so
       say plainly that it is not one yet. */
    var note = document.getElementById('seasoningPreviewNote');
    if (note) {
      if (onSale) {
        note.hidden = true;
      } else {
        note.hidden = false;
        note.textContent = when
          ? 'Preview pricing for the ' + when + ' launch. Nothing can be ordered yet \u2014 ' +
            'join the list and we\u2019ll tell you the week they drop.'
          : 'Preview pricing. Nothing can be ordered yet \u2014 join the list and we\u2019ll ' +
            'tell you when they drop.';
      }
    }
  })();

  /* Waitlist buttons drop the customer into the contact form with the
     beef enquiry already chosen and a message written for them. */
  function openBeefWaitlist() {
    var modal = document.getElementById('beefModal');
    if (modal && modal.classList.contains('open')) closeBeefModal();
    var planIn = document.getElementById('contactPlan');
    if (planIn) { planIn.value = 'beef-waitlist'; planIn.dataset.pickupDate = ''; }
    setTimeout(function () {
      var inquiry = document.getElementById('contactInquiry');
      var message = document.getElementById('contactMessage');
      if (inquiry) {
        for (var i = 0; i < inquiry.options.length; i++) {
          if (inquiry.options[i].text === 'Beef Order') { inquiry.selectedIndex = i; break; }
        }
      }
      if (message && !message.value) {
        var when2 = (typeof BFF_BEEF_NEXT_CUTS === 'string') ? BFF_BEEF_NEXT_CUTS.trim() : '';
        message.value = when2
          ? 'Please add me to the beef waitlist for the ' + when2 + ' cuts.'
          : 'Please add me to the beef waitlist and let me know when the next animal is ready.';
      }
      var contact = document.getElementById('contact');
      if (contact) {
        var nav = document.getElementById('nav');
        var off = nav ? nav.offsetHeight : 0;
        window.scrollTo({ top: contact.getBoundingClientRect().top + window.pageYOffset - off - 16,
                          behavior: 'smooth' });
      }
    }, 60);
  }
  ['beefWaitlistBtn', 'beefModalWaitlistBtn'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', openBeefWaitlist);
  });

  var beefCutRows = beefModal ? Array.prototype.slice.call(
    beefModal.querySelectorAll('.beef-cut-item[data-cut]:not(.beef-cut-item--sold-out)')
  ) : [];

  function getBeefQty(row) { return parseInt(row.querySelector('.beef-stepper-qty').textContent, 10) || 0; }
  function setBeefQty(row, qty) { row.querySelector('.beef-stepper-qty').textContent = qty; }

  function updateBeefTotal() {
    var total = 0;
    var totalLbs = 0;
    var html = '';

    beefCutRows.forEach(function (row) {
      var qty   = getBeefQty(row);
      var price = parseFloat(row.getAttribute('data-price'));
      var sub   = qty * price;
      total    += sub;
      totalLbs += qty;
      if (qty > 0) {
        var name = row.querySelector('.beef-cut-name').textContent;
        html += '<li class="beef-summary-line">' +
          '<span class="beef-summary-qty">' + qty + ' lb</span>' +
          '<span class="beef-summary-name">' + name + '</span>' +
          '<span class="beef-summary-sub">$' + sub.toFixed(2) + '</span>' +
          '</li>';
      }
    });

    if (beefSummaryLines) beefSummaryLines.innerHTML = html;
    if (beefSummaryCount) beefSummaryCount.textContent = totalLbs > 0 ? totalLbs + ' lb selected' : '';
    if (beefOrderTotalAmt) beefOrderTotalAmt.textContent = '$' + total.toFixed(2);
    if (beefSummary) {
      if (total > 0) { beefSummary.classList.add('beef-summary--open'); }
      else           { beefSummary.classList.remove('beef-summary--open'); }
    }
    if (beefCtaTotal) {
      if (total > 0) { beefCtaTotal.classList.add('beef-cta-total--visible'); }
      else           { beefCtaTotal.classList.remove('beef-cta-total--visible'); }
    }
  }

  function resetBeefQty() {
    beefCutRows.forEach(function (row) { setBeefQty(row, 0); });
    updateBeefTotal();
  }

  beefCutRows.forEach(function (row) {
    var plusBtn  = row.querySelector('[data-action="plus"]');
    var minusBtn = row.querySelector('[data-action="minus"]');
    if (plusBtn) {
      plusBtn.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var s    = beefStockFor(row.getAttribute('data-cut'));
        var next = getBeefQty(row) + 1;
        /* Never let a customer order more of a cut than is in the freezer. */
        if (s && next > s.remaining) {
          showToast(s.remaining + ' lbs is all we have of this cut. Get in touch about a larger order.');
          return;
        }
        setBeefQty(row, next);
        updateBeefTotal();
      };
    }
    if (minusBtn) {
      minusBtn.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var q = getBeefQty(row);
        if (q > 0) { setBeefQty(row, q - 1); updateBeefTotal(); }
      };
    }
  });

  function openBeefModal() {
    if (!beefModal) return;
    resetBeefQty();
    if (cart.beef.length > 0) {
      cart.beef.forEach(function (item) {
        beefCutRows.forEach(function (row) {
          if (row.querySelector('.beef-cut-name').textContent === item.name) {
            setBeefQty(row, item.qty);
          }
        });
      });
      updateBeefTotal();
    }
    beefModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    if (beefVideo) {
      setTimeout(function () {
        try {
          var p = beefVideo.play();
          if (p && p.catch) p.catch(function () {});
        } catch (err) {}
      }, 50);
    }
  }

  function closeBeefModal() {
    if (!beefModal) return;
    beefModal.classList.remove('open');
    releaseScrollLock();
    if (beefVideo) { beefVideo.pause(); beefVideo.currentTime = 0; }
  }

  if (beefBtn) {
    beefBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openBeefModal();
    });
  }
  if (beefModalClose) beefModalClose.addEventListener('click', closeBeefModal);
  if (beefModal) {
    beefModal.addEventListener('click', function (e) {
      if (e.target === beefModal) closeBeefModal();
    });
  }

  if (beefModalOrderBtn) {
    beefModalOrderBtn.addEventListener('click', function (e) {
      e.preventDefault();
      var items = [];
      beefCutRows.forEach(function (row) {
        var qty = getBeefQty(row);
        if (qty > 0) {
          var name  = row.querySelector('.beef-cut-name').textContent;
          var price = parseFloat(row.getAttribute('data-price'));
          items.push({ name: name, qty: qty, price: price, sub: qty * price });
        }
      });

      if (items.length === 0) {
        showToast('Please select at least one cut to order.');
        return;
      }

      cart.beef = items;
      closeBeefModal();
      openCartDrawer();
    });
  }

  /* ─── Cart Drawer Event Handlers ─────────────────────────────────── */

  /* Close button + backdrop click */
  var cartDrawerCloseBtn = document.getElementById('cartDrawerClose');
  if (cartDrawerCloseBtn) cartDrawerCloseBtn.addEventListener('click', closeCartDrawer);
  if (cartBackdropEl)    cartBackdropEl.addEventListener('click', closeCartDrawer);

  /* Clear cart button */
  var cartClearBtn = document.getElementById('cartClearBtn');
  if (cartClearBtn) {
    cartClearBtn.addEventListener('click', function () {
      if (cartLineCount() === 0) return;
      if (window.confirm('Remove everything from your order?')) clearCart();
    });
  }

  /* Nav cart buttons */
  var navCartBtn    = document.getElementById('navCartBtn');
  var navCartBtnMob = document.getElementById('navCartBtnMobile');
  if (navCartBtn)    navCartBtn.addEventListener('click',    openCartDrawer);
  if (navCartBtnMob) navCartBtnMob.addEventListener('click', openCartDrawer);

  /* Escape key closes drawer */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      /* The photo lightbox sits on top of these; let it take the key
         itself so one press closes only the topmost overlay. */
      var zoom = document.getElementById('photoZoom');
      if (zoom && !zoom.hidden) return;
      closeCartDrawer(); closeMobileNav(); closePackModal(); closeBeefModal();
    }
  });

  /* Item remove + pickup change — event delegation on drawer body */
  var cartDrawerBodyEl = document.getElementById('cartDrawerBody');
  if (cartDrawerBodyEl) {
    cartDrawerBodyEl.addEventListener('click', function (e) {
      var btn = e.target;

      /* Qty stepper */
      if (btn.hasAttribute('data-qty-change')) {
        var parts   = btn.getAttribute('data-qty-change').split('|');
        var cutName = parts[1];
        var delta   = parseInt(parts[2], 10);
        var item    = null;
        for (var ci = 0; ci < cart.beef.length; ci++) {
          if (cart.beef[ci].name === cutName) { item = cart.beef[ci]; break; }
        }
        if (item) {
          var newQty = item.qty + delta;
          if (newQty < 1) newQty = 1;
          item.qty = newQty;
          item.sub = +(item.qty * item.price).toFixed(2);
          /* Sync the product modal stepper if it's open */
          beefCutRows.forEach(function (row) {
            if (row.querySelector('.beef-cut-name').textContent === cutName) {
              setBeefQty(row, item.qty);
            }
          });
          updateBeefTotal();
          renderCartItems();
        }
        return;
      }

      /* Remove button */
      if (btn.hasAttribute('data-remove')) {
        var key = btn.getAttribute('data-remove');
        if (key === 'eggs') {
          cart.eggs = null;
          var pickupPan = document.getElementById('cartPickupPanel');
          if (pickupPan) pickupPan.style.display = 'none';
          drawerSelectedPickupDate = null;
          drawerPickupType = null;
        } else if (key.indexOf('beef|') === 0) {
          var cutName = key.slice(5);
          cart.beef = cart.beef.filter(function (i) { return i.name !== cutName; });
          if (cart.beef.length === 0) { cart.beefPickup = { date: '', label: '' }; cart.beefPickupLocation = 'atlanta'; }
          beefCutRows.forEach(function (row) {
            if (row.querySelector('.beef-cut-name').textContent === cutName) {
              setBeefQty(row, 0);
            }
          });
          updateBeefTotal();
        }
        if (cartLineCount() === 0) { updateNavBadge(); saveCart(); closeCartDrawer(); }
        else renderCartItems();
      }

      /* Change pickup */
      if (btn.getAttribute('data-action') === 'change-pickup') {
        if (cart.eggs) { cart.eggs.pickupDate = ''; cart.eggs.pickupLabel = ''; cart.eggs.pickupType = ''; }
        drawerSelectedPickupDate = null;
        drawerPickupType = null;
        document.querySelectorAll('input[name="drawerPickupType"]').forEach(function (r) { r.checked = false; });
        renderCartItems();
        initDrawerCalendar();
      }
    });
  }

  /* Delivery toggle — recalculate totals on change */
  var cartDeliveryToggle = document.getElementById('cartDeliveryToggle');
  if (cartDeliveryToggle) {
    cartDeliveryToggle.addEventListener('change', function () {
      updateCartTotals();
    });
  }

  /* Place Order button */
  var cartDrawerPlaceBtn = document.getElementById('cartDrawerPlaceBtn');
  if (cartDrawerPlaceBtn) {
    cartDrawerPlaceBtn.addEventListener('click', function () {
      if (cartDrawerPlaceBtn.disabled || cartLineCount() === 0) return;

      /* Validate pickups */
      if (cart.beef.length > 0 && (!cart.beefPickup || !cart.beefPickup.date)) {
        showToast('Please select a pickup date for your beef order.');
        return;
      }
      if (cart.eggs && cart.eggs.plan === 'single-dozen' && !cart.eggs.pickupDate) {
        showToast('Please choose a pickup location and date for your eggs.');
        return;
      }
      /* A cart held over from the open season must not place a
         subscription order once enrollment has closed. */
      if (cart.eggs && EGG_SUB_PLANS.indexOf(cart.eggs.plan) !== -1 && !promoActive()) {
        showToast('The Family Subscription is closed for the season. Please remove it to place your order.');
        return;
      }
      if (cart.eggs && EGG_SUB_PLANS.indexOf(cart.eggs.plan) !== -1 && !cart.eggs.pickupDate) {
        showToast('Please choose your pickup day and first date for your egg subscription.');
        return;
      }
      if (cart.eggs && EGG_SUB_PLANS.indexOf(cart.eggs.plan) !== -1 && (!cart.eggs.ack1 || !cart.eggs.ack2)) {
        showToast('Please accept the egg handling notes in your cart before ordering.');
        return;
      }

      var lines = [];
      if (cart.beef.length > 0 && cart.beefPickup && cart.beefPickup.date) {
        lines.push('Beef Pickup: ' + cart.beefPickup.label);
      }
      cart.beef.forEach(function (item) {
        lines.push('  ' + item.qty + ' lb — ' + item.name +
          ' @ $' + item.price.toFixed(2) + '/lb = $' + item.sub.toFixed(2));
      });
      if (cart.eggs) {
        var eggLine = cart.eggs.label;
        if (cart.eggs.pickupLabel) eggLine += ' · ' + cart.eggs.pickupLabel;
        eggLine += ' — $' + cart.eggs.total.toFixed(2);
        lines.push(eggLine);
        if (cart.eggs.plan === '6-month-prepay') {
          (function () {
            var q = eggPricing();
            lines.push('  (Founding membership: ' + money(q.prepayTotal) + ' charged ONCE, not monthly. ' +
              q.dozensPerMonth + ' dozen a month for ' + q.prepayMonths + ' months, ' +
              q.prepayDozens + ' dozen in total, nothing extra to pack.)');
          })();
        }
      }

      var hasBeef = cart.beef.length > 0;
      var hasEggs = !!cart.eggs;
      var inquiryType = hasBeef && hasEggs ? 'Mixed Order' :
                        hasBeef ? 'Beef Order' : 'Poultry / Eggs Order';

      var subtotal  = cartTotal();
      var delivery  = getDeliveryFee();
      var taxInfo   = computeTax(delivery);
      var tax       = taxInfo.tax;
      var grand     = subtotal + delivery + tax;
      var orderText = lines.join('\n');
      /* Show the breakdown whenever anything sits on top of the subtotal,
         so the emailed total always reconciles with the cart the customer
         saw rather than quietly dropping the tax. */
      if (delivery > 0 || tax > 0) {
        orderText += '\n\nSubtotal:  $' + subtotal.toFixed(2);
        if (delivery > 0) orderText += '\nDelivery:  $' + delivery.toFixed(2);
        if (tax > 0) {
          orderText += '\nSales tax: $' + tax.toFixed(2) +
            (taxInfo.mixed ? '  (GA, by pickup location)'
                           : '  (GA ' + (taxInfo.rate * 100).toFixed(1).replace(/\.0$/, '') + '%)');
        }
      }
      orderText += '\n\nEstimated Total: $' + grand.toFixed(2);

      var inquiry = document.getElementById('contactInquiry');
      var message = document.getElementById('contactMessage');
      var planIn  = document.getElementById('contactPlan');

      if (inquiry) {
        for (var i = 0; i < inquiry.options.length; i++) {
          if (inquiry.options[i].text === inquiryType) { inquiry.selectedIndex = i; break; }
        }
      }
      if (message) message.value = orderText;
      if (planIn) {
        planIn.value = hasEggs && cart.eggs ? (cart.eggs.plan || 'inquiry') : 'inquiry';
        planIn.dataset.pickupDate = (cart.eggs && cart.eggs.pickupDate) ? cart.eggs.pickupDate : '';
      }

      cartDrawerPlaceBtn.disabled = true;
      closeCartDrawer();
      setTimeout(function () { cartDrawerPlaceBtn.disabled = false; }, 1000);

      var contact = document.getElementById('contact');
      if (contact) {
        var navEl = document.getElementById('nav');
        var offset = navEl ? navEl.offsetHeight : 0;
        window.scrollTo({
          top: contact.getBoundingClientRect().top + window.pageYOffset - offset - 16,
          behavior: 'smooth'
        });
        setTimeout(function () { if (message) message.focus(); }, 400);
      }
    });
  }

  /* ─── Drawer Calendar (for single-dozen pickup) ───────────────────── */
  var drawerPickupType = null;
  var drawerCalViewYear, drawerCalViewMonth;
  var drawerSelectedPickupDate = null;

  function initDrawerCalendar() {
    var now = new Date();
    drawerCalViewYear  = now.getFullYear();
    drawerCalViewMonth = now.getMonth();
    drawerSelectedPickupDate = null;
    drawerPickupType = null;
    document.querySelectorAll('input[name="drawerPickupType"]').forEach(function (r) { r.checked = false; });
    var cal = document.getElementById('drawerPickupCal');
    if (cal) cal.classList.remove('pickup-cal--visible');
    var satHdr = document.getElementById('drawerCalSatHdr');
    var sunHdr = document.getElementById('drawerCalSunHdr');
    if (satHdr) satHdr.className = 'cal-sat-hdr';
    if (sunHdr) sunHdr.className = '';
    renderDrawerCalendar();
    updateDrawerCalLabel();
  }

  function renderDrawerCalendar() {
    var title  = document.getElementById('drawerCalTitle');
    var grid   = document.getElementById('drawerCalGrid');
    var prev   = document.getElementById('drawerCalPrev');
    var next   = document.getElementById('drawerCalNext');
    var label  = document.getElementById('drawerCalLabel');
    if (!title || !grid) return;

    var today = new Date(); today.setHours(0,0,0,0);

    /* Atlanta: only show pre-configured dates, no free calendar */
    if (drawerPickupType === 'atlanta') {
      var atlantaDates = window.BFF_ATLANTA_DATES || [];
      var future = atlantaDates.filter(function (s) {
        var p = s.split('-');
        return new Date(+p[0], +p[1] - 1, +p[2]) >= today;
      });

      title.textContent = 'Atlanta Pickup';
      if (prev) prev.style.display = 'none';
      if (next) next.style.display = 'none';
      grid.innerHTML = '';

      if (future.length === 0) {
        var msg = document.createElement('p');
        msg.className = 'cal-tbd-msg';
        msg.textContent = 'No Atlanta dates scheduled yet. Place your order and we\'ll reach out to confirm.';
        grid.appendChild(msg);
        if (label) { label.textContent = "We'll confirm your date after you place the order."; label.classList.remove('cal-label--set'); }
        /* Auto-set a placeholder so "Place Order" isn't blocked */
        if (cart.eggs) {
          cart.eggs.pickupDate  = 'tbd';
          cart.eggs.pickupLabel = 'City Pickup · Atlanta, date TBD';
          cart.eggs.pickupType  = 'atlanta';
          cart.eggs.sublabel    = cart.eggs.pickupLabel;
          renderCartItems();
        }
      } else {
        future.forEach(function (s) {
          var p    = s.split('-');
          var date = new Date(+p[0], +p[1] - 1, +p[2]);
          var isSel = drawerSelectedPickupDate &&
                      date.toDateString() === drawerSelectedPickupDate.toDateString();
          var cell = document.createElement('button');
          cell.type = 'button';
          cell.className = 'cal-atlanta-date' + (isSel ? ' cal-day--sel' : '');
          cell.textContent = MONTHS[date.getMonth()].slice(0,3) + ' ' + date.getDate() + ', ' + date.getFullYear();
          (function (captured) {
            cell.addEventListener('click', function () {
              drawerSelectedPickupDate = captured;
              if (cart.eggs) {
                var dateStr = MONTHS[captured.getMonth()] + ' ' + captured.getDate() + ', ' + captured.getFullYear();
                cart.eggs.pickupDate  = s;
                cart.eggs.pickupLabel = 'City Pickup · Atlanta · Saturday ' + dateStr;
                cart.eggs.pickupType  = 'atlanta';
                cart.eggs.sublabel    = cart.eggs.pickupLabel;
              }
              renderDrawerCalendar();
              renderCartItems();
            });
          })(date);
          grid.appendChild(cell);
        });
        if (label) {
          if (drawerSelectedPickupDate) {
            label.textContent = '✓ Saturday ' + MONTHS[drawerSelectedPickupDate.getMonth()] + ' ' +
              drawerSelectedPickupDate.getDate() + ', ' + drawerSelectedPickupDate.getFullYear();
            label.classList.add('cal-label--set');
          } else {
            label.textContent = 'Select an available Atlanta date';
            label.classList.remove('cal-label--set');
          }
        }
      }
      return;
    }

    /* Farm / Church — free calendar, show all applicable days */
    if (prev) prev.style.display = '';
    if (next) next.style.display = '';

    title.textContent = MONTHS[drawerCalViewMonth] + ' ' + drawerCalViewYear;
    if (prev) prev.disabled = (drawerCalViewYear === today.getFullYear() && drawerCalViewMonth === today.getMonth());

    var firstDay    = new Date(drawerCalViewYear, drawerCalViewMonth, 1).getDay();
    var daysInMonth = new Date(drawerCalViewYear, drawerCalViewMonth + 1, 0).getDate();
    grid.innerHTML = '';

    for (var e = 0; e < firstDay; e++) {
      var blank = document.createElement('div');
      blank.className = 'cal-day';
      grid.appendChild(blank);
    }

    for (var d = 1; d <= daysInMonth; d++) {
      var date        = new Date(drawerCalViewYear, drawerCalViewMonth, d);
      var dow         = date.getDay();
      var isPickupDay = drawerPickupType === 'church' ? dow === 0 : dow === 6;
      var isPast      = date < today;
      var isSel       = drawerSelectedPickupDate &&
                        date.toDateString() === drawerSelectedPickupDate.toDateString();

      var cell = document.createElement('button');
      cell.type = 'button';
      cell.textContent = d;
      cell.disabled = !isPickupDay || isPast;
      cell.className = 'cal-day' +
        (isPickupDay && !isPast ? ' cal-day--sat' : '') +
        (isSel ? ' cal-day--sel' : '');

      if (isPickupDay && !isPast) {
        (function (captured) {
          cell.addEventListener('click', function () {
            drawerSelectedPickupDate = captured;
            if (cart.eggs) {
              var dayName   = drawerPickupType === 'church' ? 'Sunday' : 'Saturday';
              var typeLabel = drawerPickupType === 'church' ? 'Church Pickup · Savannah' : 'Farm Pickup · Georgia';
              var dateStr   = MONTHS[captured.getMonth()] + ' ' + captured.getDate() + ', ' + captured.getFullYear();
              cart.eggs.pickupDate  = captured.toISOString().split('T')[0];
              cart.eggs.pickupLabel = typeLabel + ' · ' + dayName + ' ' + dateStr;
              cart.eggs.pickupType  = drawerPickupType;
              cart.eggs.sublabel    = cart.eggs.pickupLabel;
            }
            renderDrawerCalendar();
            updateDrawerCalLabel();
            renderCartItems();
          });
        })(new Date(drawerCalViewYear, drawerCalViewMonth, d));
      }
      grid.appendChild(cell);
    }
    updateDrawerCalLabel();
  }

  function updateDrawerCalLabel() {
    var label = document.getElementById('drawerCalLabel');
    if (!label) return;
    if (drawerSelectedPickupDate) {
      var dayName = drawerPickupType === 'church' ? 'Sunday' : 'Saturday';
      label.textContent = '✓ ' + dayName + ' ' + MONTHS[drawerSelectedPickupDate.getMonth()] +
        ' ' + drawerSelectedPickupDate.getDate() + ', ' + drawerSelectedPickupDate.getFullYear();
      label.classList.add('cal-label--set');
    } else {
      label.textContent = drawerPickupType === 'church' ? 'Select a Sunday for pickup' :
                          'Select a Saturday for pickup';
      label.classList.remove('cal-label--set');
    }
  }

  document.querySelectorAll('input[name="drawerPickupType"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      drawerPickupType = radio.value;
      drawerSelectedPickupDate = null;
      var satHdr = document.getElementById('drawerCalSatHdr');
      var sunHdr = document.getElementById('drawerCalSunHdr');
      if (drawerPickupType === 'church') {
        if (satHdr) satHdr.className = '';
        if (sunHdr) sunHdr.className = 'cal-sat-hdr';
      } else {
        if (satHdr) satHdr.className = 'cal-sat-hdr';
        if (sunHdr) sunHdr.className = '';
      }
      renderDrawerCalendar();
      updateDrawerCalLabel();
      var cal = document.getElementById('drawerPickupCal');
      if (cal) cal.classList.add('pickup-cal--visible');
    });
  });

  var drawerCalPrevBtn = document.getElementById('drawerCalPrev');
  var drawerCalNextBtn = document.getElementById('drawerCalNext');
  if (drawerCalPrevBtn) {
    drawerCalPrevBtn.addEventListener('click', function () {
      drawerCalViewMonth--;
      if (drawerCalViewMonth < 0) { drawerCalViewMonth = 11; drawerCalViewYear--; }
      renderDrawerCalendar();
    });
  }
  if (drawerCalNextBtn) {
    drawerCalNextBtn.addEventListener('click', function () {
      drawerCalViewMonth++;
      if (drawerCalViewMonth > 11) { drawerCalViewMonth = 0; drawerCalViewYear++; }
      renderDrawerCalendar();
    });
  }


  /* ─── Photo Lightbox ─────────────────────────────────────────────────
     Tapping a beef cut photo opens it full screen. Zoom by pinching,
     double-tapping or scrolling; pan by dragging once zoomed. Gestures
     are handled here rather than left to the browser because the overlay
     is fixed, and pinching a fixed layer zooms the whole page instead.  */
  (function photoZoom() {
    var box     = document.getElementById('photoZoom');
    var stage   = document.getElementById('photoZoomStage');
    var img     = document.getElementById('photoZoomImg');
    var caption = document.getElementById('photoZoomCaption');
    var closeBtn = document.getElementById('photoZoomClose');
    if (!box || !stage || !img) return;

    var MIN = 1, MAX = 4;
    var scale = 1, tx = 0, ty = 0;
    var lastTap = 0, opener = null;
    var drag = null, pinch = null;

    function apply() {
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + scale + ')';
      stage.classList.toggle('is-zoomed', scale > 1);
    }

    /* Keep the image from being dragged off screen entirely. */
    function clamp() {
      var r = img.getBoundingClientRect();
      var s = stage.getBoundingClientRect();
      var maxX = Math.max(0, (r.width  - s.width)  / 2);
      var maxY = Math.max(0, (r.height - s.height) / 2);
      tx = Math.min(maxX, Math.max(-maxX, tx));
      ty = Math.min(maxY, Math.max(-maxY, ty));
    }

    function setScale(next, originX, originY) {
      var prev = scale;
      scale = Math.min(MAX, Math.max(MIN, next));
      if (scale === prev) return;
      if (scale === MIN) { tx = 0; ty = 0; }
      else if (originX !== undefined) {
        /* Zoom toward the point under the fingers, not the centre. */
        var s = stage.getBoundingClientRect();
        var cx = originX - (s.left + s.width  / 2);
        var cy = originY - (s.top  + s.height / 2);
        var k  = scale / prev;
        tx = cx - (cx - tx) * k;
        ty = cy - (cy - ty) * k;
      }
      clamp();
      apply();
    }

    function animate(fn) {
      stage.classList.add('is-animating');
      fn();
      setTimeout(function () { stage.classList.remove('is-animating'); }, 240);
    }

    function open(src, label, from) {
      opener = from || null;
      img.src = src;
      img.alt = label || '';
      if (caption) caption.textContent = label || '';
      scale = 1; tx = 0; ty = 0; apply();
      box.hidden = false;
      document.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function close() {
      box.hidden = true;
      img.removeAttribute('src');
      releaseScrollLock();
      if (opener && document.contains(opener)) opener.focus();
      opener = null;
    }

    /* Delegated rather than bound per button, so triggers painted in
       later from config — the seasoning labels — work without depending
       on which block of this file happens to run first. */
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest && e.target.closest('[data-zoom-src]');
      if (!btn) return;
      e.preventDefault();
      open(btn.getAttribute('data-zoom-src'), btn.getAttribute('data-zoom-label'), btn);
    });

    if (closeBtn) closeBtn.addEventListener('click', close);
    box.addEventListener('click', function (e) {
      if (e.target === box || e.target === stage) close();
    });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === '+' || e.key === '=') animate(function () { setScale(scale + 0.5); });
      if (e.key === '-') animate(function () { setScale(scale - 0.5); });
      if (e.key === '0') animate(function () { setScale(1); });
    });

    stage.addEventListener('wheel', function (e) {
      if (box.hidden) return;
      e.preventDefault();
      setScale(scale * (e.deltaY < 0 ? 1.12 : 0.89), e.clientX, e.clientY);
    }, { passive: false });

    stage.addEventListener('dblclick', function (e) {
      animate(function () {
        if (scale > 1) setScale(1);
        else setScale(2.5, e.clientX, e.clientY);
      });
    });

    function dist(t) {
      var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    stage.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        drag = null;
        pinch = { d: dist(e.touches), s: scale };
      } else if (e.touches.length === 1) {
        var now = Date.now();
        if (now - lastTap < 300) {
          var t = e.touches[0];
          animate(function () {
            if (scale > 1) setScale(1); else setScale(2.5, t.clientX, t.clientY);
          });
          lastTap = 0;
          return;
        }
        lastTap = now;
        if (scale > 1) {
          drag = { x: e.touches[0].clientX - tx, y: e.touches[0].clientY - ty };
        }
      }
    }, { passive: true });

    stage.addEventListener('touchmove', function (e) {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        var mid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2,
                    y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
        setScale(pinch.s * (dist(e.touches) / pinch.d), mid.x, mid.y);
      } else if (drag && e.touches.length === 1) {
        e.preventDefault();
        tx = e.touches[0].clientX - drag.x;
        ty = e.touches[0].clientY - drag.y;
        clamp(); apply();
      }
    }, { passive: false });

    stage.addEventListener('touchend', function (e) {
      if (e.touches.length === 0) { pinch = null; drag = null; }
    });

    /* Mouse pan when zoomed in */
    stage.addEventListener('mousedown', function (e) {
      if (scale <= 1) return;
      e.preventDefault();
      drag = { x: e.clientX - tx, y: e.clientY - ty };
      stage.classList.add('is-panning');
    });
    window.addEventListener('mousemove', function (e) {
      if (!drag || box.hidden) return;
      tx = e.clientX - drag.x; ty = e.clientY - drag.y;
      clamp(); apply();
    });
    window.addEventListener('mouseup', function () {
      drag = null; stage.classList.remove('is-panning');
    });
  })();

})();
