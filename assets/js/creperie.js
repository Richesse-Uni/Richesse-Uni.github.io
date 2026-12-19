/* Crêperie — panier, précommande (date + créneau) et paiement en ligne (PayPal). */
(function () {
  'use strict';

  var CFG = JSON.parse(document.getElementById('cr-data').textContent);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---- Catalogue ----------------------------------------------------------
  var ITEMS = {};
  CFG.categories.forEach(function (c) {
    c.crepes.forEach(function (p) {
      ITEMS[p.id] = { id: p.id, nom: p.nom, prix: Math.round(Number(p.prix) * 100), emoji: p.emoji, cat: c.nom, delai: Number(p.delai || 0),
        crepes: p.nb_crepes != null ? Number(p.nb_crepes) : (c.id === 'boissons' ? 0 : 1) };
    });
  });
  var DELAI_MIN = Number(CFG.delai_minimum_jours || 0);
  var DELAI_MAX = Number(CFG.delai_maximum_jours || 30);
  var FERMES = (CFG.jours_fermes || []).map(Number);
  var FEE = Math.round(Number(CFG.frais_livraison || 0) * 100);
  var MIN_LIV = Math.round(Number(CFG.minimum_livraison || 0) * 100);
  var CUR = CFG.devise || '€';

  var euro = function (c) { return (c / 100).toFixed(2).replace('.', ',') + ' ' + CUR; };

  // ---- État ---------------------------------------------------------------
  var KEY = 'creperie-panier-v1';
  var ACC = window.SoCompte || null;
  var keepCart = !ACC || ACC.params().panier !== false;
  var cart = {};
  if (keepCart) { try { cart = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { cart = {}; } }
  Object.keys(cart).forEach(function (id) { if (!ITEMS[id] || cart[id] < 1) delete cart[id]; });
  var state = { step: 1, date: null, paid: null, orderNo: null };

  function save() { if (!keepCart) return; try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) {} }
  function count() { return Object.keys(cart).reduce(function (n, id) { return n + cart[id]; }, 0); }
  function subtotal() { return Object.keys(cart).reduce(function (s, id) { return s + cart[id] * ITEMS[id].prix; }, 0); }
  function mode() { var r = $('input[name="mode"]:checked'); return r ? r.value : 'retrait'; }
  function fee() { return mode() === 'livraison' ? FEE : 0; }
  function total() { return subtotal() + fee(); }
  function cartCrepes() { return Object.keys(cart).reduce(function (n, id) { return n + cart[id] * ITEMS[id].crepes; }, 0); }
  function neededDelay() {
    return Object.keys(cart).reduce(function (d, id) { return Math.max(d, ITEMS[id].delai || 0); }, DELAI_MIN);
  }

  // ---- Carte : ajout / quantités -----------------------------------------
  function slotHTML(id) {
    var q = cart[id] || 0;
    if (!q) return '<button type="button" class="cr-add" data-add="' + id + '" aria-label="Ajouter ' + ITEMS[id].nom + ' au panier">+ Ajouter</button>';
    return '<div class="cr-stepq"><button type="button" data-dec="' + id + '" aria-label="Retirer un">−</button><span>' + q + '</span><button type="button" data-inc="' + id + '" aria-label="Ajouter un">+</button></div>';
  }
  function setQty(id, q, silent) {
    if (q <= 0) delete cart[id]; else cart[id] = Math.min(q, 99);
    save(); render();
    if (!silent && q > 0) toast(ITEMS[id].emoji + ' ' + ITEMS[id].nom + ' — dans le panier ✓');
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-add],[data-inc],[data-dec],[data-del]');
    if (!t) return;
    if (t.dataset.add) { setQty(t.dataset.add, 1); bump(); }
    else if (t.dataset.inc) setQty(t.dataset.inc, (cart[t.dataset.inc] || 0) + 1, true);
    else if (t.dataset.dec) setQty(t.dataset.dec, (cart[t.dataset.dec] || 0) - 1, true);
    else if (t.dataset.del) setQty(t.dataset.del, 0, true);
  });

  function bump() {
    $$('.cr-cart-btn').forEach(function (b) { b.classList.remove('is-bump'); void b.offsetWidth; b.classList.add('is-bump'); });
  }

  var toastTimer;
  function toast(msg) {
    var el = $('[data-toast]');
    el.textContent = msg; el.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  // ---- Onglets, filtres, recherche ---------------------------------------
  var activeCat = 'all', activeFilters = [], query = '';
  $$('.cr-tab').forEach(function (b) {
    b.addEventListener('click', function () {
      activeCat = b.dataset.cat;
      $$('.cr-tab').forEach(function (x) { x.classList.toggle('is-active', x === b); });
      b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      applyFilters();
      var target = activeCat === 'all' ? $('#carte') : $('#cat-' + activeCat);
      var bar = $('.cr-menu__bar');
      var y = target.getBoundingClientRect().top + window.scrollY - (activeCat === 'all' ? 70 : bar.offsetHeight + 70);
      window.scrollTo({ top: y, behavior: 'smooth' });
    });
  });
  $$('.cr-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      var f = b.dataset.filter, i = activeFilters.indexOf(f);
      if (i < 0) activeFilters.push(f); else activeFilters.splice(i, 1);
      b.classList.toggle('is-active', i < 0);
      b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
      applyFilters();
    });
  });
  var norm = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  $('[data-search]').addEventListener('input', function (e) { query = norm(e.target.value.trim()); applyFilters(); });

  function applyFilters() {
    var shown = 0;
    $$('[data-cat-section]').forEach(function (sec) {
      var catOk = activeCat === 'all' || sec.dataset.catSection === activeCat;
      var n = 0;
      $$('.cr-card', sec).forEach(function (card) {
        var tags = card.dataset.tags.split(' ');
        var ok = catOk && activeFilters.every(function (f) { return tags.indexOf(f) >= 0; }) &&
          (!query || norm(card.dataset.text).indexOf(query) >= 0);
        card.hidden = !ok; if (ok) n++;
      });
      sec.hidden = n === 0; shown += n;
    });
    $('[data-empty]').hidden = shown > 0;
  }

  // ---- Dates disponibles --------------------------------------------------
  var JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function longDate(s) {
    var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function renderDates() {
    var box = $('[data-dates]'), need = neededDelay(), html = '', first = null;
    var today = new Date(); today.setHours(0, 0, 0, 0);
    for (var i = need; i <= DELAI_MAX; i++) {
      var d = new Date(today); d.setDate(today.getDate() + i);
      if (FERMES.indexOf(d.getDay()) >= 0) continue;
      var v = iso(d); if (!first) first = v;
      html += '<label><input type="radio" name="date" value="' + v + '"' + (state.date === v ? ' checked' : '') + '><span><small>' + JOURS[d.getDay()] + '</small><strong>' + d.getDate() + '</strong><small>' + MOIS[d.getMonth()] + '</small></span></label>';
    }
    box.innerHTML = html;
    if (state.date && !box.querySelector('input[value="' + state.date + '"]')) state.date = null;
    $('[data-delay-info]').textContent = 'Au plus tôt dans ' + need + ' jour' + (need > 1 ? 's' : '') + (need > DELAI_MIN ? ' (un article de ton panier demande plus de préparation)' : '');
  }
  document.addEventListener('change', function (e) {
    if (e.target.name === 'date') { state.date = e.target.value; renderSlots(); loadSlots(state.date); }
    if (e.target.name === 'mode') { $('[data-address-field]').hidden = mode() !== 'livraison'; }
    if (e.target.name === 'paiement') { $('[data-paypal-zone]').hidden = true; }
    render();
  });

  // ---- Tiroir -------------------------------------------------------------
  var drawer = $('[data-drawer]'), overlay = $('[data-overlay]');
  function openCart() {
    if (state.step === 4) resetAfterOrder();
    drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
    overlay.hidden = false; document.body.classList.add('cr-lock');
    render();
  }
  function closeCart() {
    drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true');
    overlay.hidden = true; document.body.classList.remove('cr-lock');
  }
  $$('[data-open-cart]').forEach(function (b) { b.addEventListener('click', openCart); });
  $('[data-close-cart]').addEventListener('click', closeCart);
  overlay.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCart(); });

  $('[data-prev]').addEventListener('click', function () { go(state.step - 1); });
  $('[data-next]').addEventListener('click', function () {
    if (state.step < 3) return go(state.step + 1);
    submit();
  });

  function go(n) {
    state.step = Math.max(1, Math.min(4, n));
    $$('[data-step]').forEach(function (s) { s.hidden = +s.dataset.step !== state.step; });
    $$('[data-stepper] li').forEach(function (li, i) {
      li.classList.toggle('is-active', i + 1 === state.step);
      li.classList.toggle('is-done', i + 1 < state.step);
    });
    $('[data-paypal-zone]').hidden = true;
    $('[data-error]').hidden = true;
    $('[data-slot-error]').hidden = true;
    if (state.step === 2) { renderDates(); prefill(['adresse']); renderSlots(); loadSlots(state.date); }
    if (state.step === 3) prefill(['nom', 'tel', 'email', 'adresse']);
    render();
    $('.cr-drawer__body').scrollTop = 0;
  }

  // ---- Places par créneau (compteurs « creneaux/{date_créneau} » dans Firestore) ----
  var LIM = { commandes: Number((CFG.limite_creneau || {}).commandes || 0), crepes: Number((CFG.limite_creneau || {}).crepes || 0) };
  var LIMITS_ON = !!(ACC && ACC.online && (LIM.commandes || LIM.crepes));
  var occ = {};            // date → { créneau → { commandes, crepes } } (null = inconnu)
  function slotId(date, s) { return date + '_' + String(s).replace(/[^0-9a-z]/gi, ''); }
  function slotRoom(date, s) {
    var o = occ[date] && occ[date][s]; if (!o) return null;
    return { commandes: LIM.commandes ? LIM.commandes - o.commandes : Infinity, crepes: LIM.crepes ? LIM.crepes - o.crepes : Infinity };
  }
  function slotFull(date, s) {
    var r = slotRoom(date, s); if (!r) return false;
    return r.commandes <= 0 || r.crepes < Math.max(1, cartCrepes());
  }
  function loadSlots(date, tries) {
    if (!LIMITS_ON || !date) return;
    var db = ACC.db();
    if (!db) { if ((tries || 0) < 20) setTimeout(function () { loadSlots(date, (tries || 0) + 1); }, 400); return; }
    var names = (CFG.creneaux || []);
    Promise.all(names.map(function (s) { return db.collection('creneaux').doc(slotId(date, s)).get(); })).then(function (docs) {
      occ[date] = {};
      docs.forEach(function (d, i) { var v = d.exists ? d.data() : {}; occ[date][names[i]] = { commandes: Number(v.commandes || 0), crepes: Number(v.crepes || 0) }; });
      renderSlots();
    }).catch(function () { /* règles pas encore publiées : pas de limite affichée */ });
  }
  function renderSlots() {
    $$('[data-slots] label').forEach(function (lab) {
      var inp = lab.querySelector('input'), sp = lab.querySelector('span'), s = inp.value;
      var r = state.date ? slotRoom(state.date, s) : null, full = state.date ? slotFull(state.date, s) : false;
      inp.disabled = full; lab.classList.toggle('is-full', full);
      if (full && inp.checked) inp.checked = false;
      var info = '';
      if (full) info = r && r.commandes > 0 ? 'Plus assez de place' : 'Complet';
      else if (r && r.commandes <= 3) info = 'Plus que ' + r.commandes + ' place' + (r.commandes > 1 ? 's' : '');
      sp.innerHTML = s + (info ? '<small>' + info + '</small>' : '');
    });
  }
  // Réserve la place juste avant de valider. Si le créneau vient d'être rempli → false.
  // En cas de souci technique (règles non publiées, réseau…), on ne bloque pas la commande.
  function reserveSlot() {
    var sid = slotId(state.date, slot());
    if (!LIMITS_ON || state.reserved === sid) return Promise.resolve(true);
    var db = ACC.db(); if (!db) return Promise.resolve(true);
    var ref = db.collection('creneaux').doc(sid), n = cartCrepes(), FULL = 'complet';
    return db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) {
        var v = d.exists ? d.data() : {}, c = Number(v.commandes || 0), k = Number(v.crepes || 0);
        if ((LIM.commandes && c + 1 > LIM.commandes) || (LIM.crepes && k + n > LIM.crepes)) throw new Error(FULL);
        tx.set(ref, { date: state.date, commandes: c + 1, crepes: k + n });
      });
    }).then(function () { state.reserved = sid; return true; }, function (e) {
      if (e && e.message === FULL) return false;
      return true;
    });
  }

  // ---- Rendu --------------------------------------------------------------
  function render() {
    var n = count(), st = subtotal();
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; });
    $$('[data-cart-total]').forEach(function (el) { el.textContent = euro(st); });
    $('.cr-mobilebar').hidden = n === 0;
    $$('[data-qty-slot]').forEach(function (s) { s.innerHTML = slotHTML(s.dataset.qtySlot); });
    $$('.cr-card').forEach(function (c) { c.classList.toggle('is-in', !!cart[c.dataset.item]); });

    // lignes
    var ids = Object.keys(cart);
    $('[data-lines]').innerHTML = ids.map(function (id) {
      var it = ITEMS[id];
      return '<li class="cr-line"><span class="cr-line__emoji">' + it.emoji + '</span><div class="cr-line__txt"><strong>' + it.nom + '</strong><small>' + it.cat + ' · ' + euro(it.prix) + (it.delai ? ' · ⏳ J+' + it.delai : '') + '</small></div>' +
        '<div class="cr-stepq cr-stepq--sm"><button type="button" data-dec="' + id + '" aria-label="Retirer un">−</button><span>' + cart[id] + '</span><button type="button" data-inc="' + id + '" aria-label="Ajouter un">+</button></div>' +
        '<strong class="cr-line__price">' + euro(it.prix * cart[id]) + '</strong></li>';
    }).join('');
    $('[data-empty-cart]').hidden = ids.length > 0;

    // totaux
    $('[data-subtotal]').textContent = euro(st);
    $('[data-fee-row]').hidden = fee() === 0;
    $('[data-fee]').textContent = euro(fee());
    $('[data-total]').textContent = euro(total());

    var hint = $('[data-delivery-hint]');
    if (mode() === 'livraison' && st < MIN_LIV) { hint.hidden = false; hint.textContent = 'Livraison à partir de ' + euro(MIN_LIV) + ' de commande (il manque ' + euro(MIN_LIV - st) + ').'; }
    else hint.hidden = true;

    if (state.step === 3) renderRecap();

    // boutons
    var next = $('[data-next]');
    $('[data-prev]').hidden = state.step === 1 || state.step === 4;
    $('[data-foot]').hidden = state.step === 4;
    if (state.step === 1) { next.textContent = 'Choisir le jour →'; next.disabled = n === 0; }
    if (state.step === 2) {
      next.textContent = 'Continuer →';
      next.disabled = !state.date || !$('input[name="creneau"]:checked') || (mode() === 'livraison' && st < MIN_LIV);
    }
    if (state.step === 3) {
      next.textContent = payMode() === 'en-ligne' ? 'Payer ' + euro(total()) : 'Valider la commande';
      next.disabled = n === 0;
    }
  }
  function payMode() { var r = $('input[name="paiement"]:checked'); return r ? r.value : 'sur-place'; }
  function slot() { var r = $('input[name="creneau"]:checked'); return r ? r.value : ''; }
  function field(n) { var el = $('[name="' + n + '"]', drawer); return el ? el.value.trim() : ''; }

  // Remplit les champs vides avec le profil du compte
  function prefill(keys) {
    if (!ACC) return;
    var p = ACC.profile();
    keys.forEach(function (k) { var el = $('[name="' + k + '"]', drawer); if (el && !el.value && p[k]) el.value = p[k]; });
  }

  function renderRecap() {
    $('[data-recap]').innerHTML = '<p>📅 <strong>' + (state.date ? longDate(state.date) : '—') + '</strong> · ' + slot() + '</p><p>' +
      (mode() === 'livraison' ? '🛵 Livraison : ' + (field('adresse') || '<em>adresse à préciser</em>') : '🏃 À emporter') + '</p>';
  }

  // ---- Commande -----------------------------------------------------------
  function orderText() {
    var lines = Object.keys(cart).map(function (id) { return '• ' + cart[id] + ' × ' + ITEMS[id].nom + ' — ' + euro(ITEMS[id].prix * cart[id]); });
    return [
      'Commande ' + state.orderNo + ' — ' + CFG.nom,
      '',
      lines.join('\n'),
      fee() ? '• Livraison — ' + euro(fee()) : null,
      'TOTAL : ' + euro(total()) + (state.paid ? ' (payé en ligne, réf. PayPal ' + state.paid + ')' : ' (à payer au retrait)'),
      '',
      'Jour : ' + longDate(state.date) + ', ' + slot(),
      mode() === 'livraison' ? 'Livraison : ' + field('adresse') : 'À emporter',
      'Nom : ' + field('nom'),
      'Tél : ' + field('tel'),
      field('email') ? 'E-mail : ' + field('email') : null,
      field('note') ? 'Note : ' + field('note') : null
    ].filter(function (l) { return l !== null; }).join('\n');
  }

  function validate() {
    var err = '';
    if (!field('nom')) err = 'Indique ton nom.';
    else if (!/^[+\d][\d\s.-]{7,}$/.test(field('tel'))) err = 'Indique un numéro de téléphone valide.';
    else if (field('email') && !/^\S+@\S+\.\S+$/.test(field('email'))) err = 'L\'adresse e-mail ne semble pas valide.';
    else if (mode() === 'livraison' && field('adresse').length < 6) err = 'Indique l\'adresse de livraison (retourne à l\'étape précédente).';
    else if (!state.date || !slot()) err = 'Choisis un jour et un créneau.';
    var box = $('[data-error]'); box.hidden = !err; box.textContent = err;
    return !err;
  }

  function newOrderNo() {
    var d = new Date();
    return 'CR-' + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  }

  function submit() {
    if (!validate()) return;
    state.orderNo = state.orderNo || newOrderNo();
    var next = $('[data-next]'); next.disabled = true;
    reserveSlot().then(function (ok) {
      next.disabled = false;
      if (!ok) {
        delete occ[state.date];
        go(2);
        var full = slot();
        $$('input[name="creneau"]').forEach(function (r) { r.checked = false; });
        var box = $('[data-slot-error]'); box.hidden = false;
        box.textContent = 'Oups, le créneau ' + full + ' vient d\'être complet. Choisis un autre créneau ou un autre jour.';
        render();
        return;
      }
      if (payMode() === 'en-ligne') return startPayPal();
      finish();
    });
  }

  // PayPal (chargé uniquement si un Client ID est configuré)
  var ppLoaded = false;
  function startPayPal() {
    var zone = $('[data-paypal-zone]');
    zone.hidden = false;
    $('[data-next]').disabled = true;
    var mount = function () {
      $('#paypal-buttons').innerHTML = '';
      window.paypal.Buttons({
        style: { shape: 'pill', color: 'gold', label: 'pay' },
        createOrder: function (data, actions) {
          var items = Object.keys(cart).map(function (id) {
            return { name: ITEMS[id].nom.slice(0, 120), quantity: String(cart[id]), unit_amount: { currency_code: 'EUR', value: (ITEMS[id].prix / 100).toFixed(2) } };
          });
          return actions.order.create({
            purchase_units: [{
              reference_id: state.orderNo,
              custom_id: state.orderNo,
              description: (state.orderNo + ' · ' + state.date + ' ' + slot() + ' · ' + (mode() === 'livraison' ? 'livraison' : 'retrait') + ' · ' + field('nom')).slice(0, 127),
              amount: {
                currency_code: 'EUR', value: (total() / 100).toFixed(2),
                breakdown: { item_total: { currency_code: 'EUR', value: (subtotal() / 100).toFixed(2) }, shipping: { currency_code: 'EUR', value: (fee() / 100).toFixed(2) } }
              },
              items: items
            }]
          });
        },
        onApprove: function (data, actions) {
          return actions.order.capture().then(function (res) {
            var cap = res && res.purchase_units && res.purchase_units[0].payments && res.purchase_units[0].payments.captures;
            state.paid = (cap && cap[0] && cap[0].id) || data.orderID;
            finish();
          });
        },
        onCancel: function () { toast('Paiement annulé — ta commande n\'est pas validée.'); },
        onError: function () {
          var box = $('[data-error]'); box.hidden = false;
          box.textContent = 'Le paiement n\'a pas pu aboutir. Réessaie ou choisis le paiement au retrait.';
        }
      }).render('#paypal-buttons');
    };
    if (ppLoaded && window.paypal) return mount();
    var s = document.createElement('script');
    s.src = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(CFG.paypal_client_id) + '&currency=EUR&locale=fr_FR&intent=capture';
    s.onload = function () { ppLoaded = true; mount(); };
    s.onerror = function () {
      var box = $('[data-error]'); box.hidden = false;
      box.textContent = 'Impossible de charger le paiement en ligne. Vérifie ta connexion ou choisis le paiement au retrait.';
    };
    document.head.appendChild(s);
  }

  function finish() {
    var text = orderText();
    $('[data-order-no]').textContent = state.orderNo;
    $('[data-done-recap]').textContent = text;
    var msg = state.paid ? 'Paiement reçu ✅ ' : '';
    msg += 'On t\'attend ' + longDate(state.date) + ' (' + slot() + ').';

    // envoi automatique (Formspree) si configuré
    var auto = !!(ACC && ACC.online);
    if (CFG.formspree_id) {
      auto = true;
      fetch('https://formspree.io/f/' + encodeURIComponent(CFG.formspree_id), {
        method: 'POST', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          _subject: '🥞 Nouvelle commande ' + state.orderNo + ' — ' + field('nom') + ' — ' + longDate(state.date) + ' ' + slot() + ' — ' + euro(total()),
          email: field('email') || undefined,
          numero: state.orderNo,
          client: field('nom'),
          telephone: field('tel'),
          jour: longDate(state.date) + ', ' + slot(),
          mode: mode() === 'livraison' ? 'Livraison : ' + field('adresse') : 'À emporter',
          articles: Object.keys(cart).map(function (id) { return cart[id] + ' × ' + ITEMS[id].nom; }).join(' / '),
          total: euro(total()),
          paiement: state.paid ? 'Payé en ligne (PayPal ' + state.paid + ') — vérifier le montant' : 'À payer au retrait',
          note: field('note') || '—',
          commande: text
        })
      }).then(function (r) { if (!r.ok) throw 0; }).catch(function () {
        $('[data-done-msg]').textContent += ' ⚠️ L\'envoi automatique a échoué : envoie-nous ton récapitulatif avec un des boutons ci-dessous.';
      });
    }
    // notification sur le téléphone de la gérante (ntfy) — sans donnée personnelle
    var ntfyDone = Promise.resolve();
    if (CFG.ntfy_sujet) {
      var nbArt = Object.keys(cart).reduce(function (n, id) { return n + cart[id]; }, 0);
      ntfyDone = fetch('https://ntfy.sh/', {
        method: 'POST',
        keepalive: true, // l'envoi continue même si l'appli e-mail s'ouvre
        body: JSON.stringify({
          topic: CFG.ntfy_sujet,
          title: '🥞 Nouvelle commande — ' + euro(total()),
          message: longDate(state.date) + ', ' + slot() + ' · ' + nbArt + ' article' + (nbArt > 1 ? 's' : '') + ' · ' +
            (mode() === 'livraison' ? 'livraison' : 'à emporter') + ' · ' + (state.paid ? 'payée en ligne' : 'à payer au retrait') + '\nN° ' + state.orderNo,
          tags: ['pancakes'],
          priority: 4,
          click: location.origin + (CFG.admin_url || '/creperie/admin/'),
          email: CFG.ntfy_email || undefined
        })
      }).catch(function () {});
    }

    // Message déjà rédigé : le client n'a plus qu'à appuyer sur « Envoyer »
    // WhatsApp en priorité (ouvert automatiquement), e-mail en solution de secours
    var intro = 'Bonjour So\'Crêpes,\n\nVoici ma commande :\n\n' + text + '\n\nMerci !';
    var wa = CFG.whatsapp ? 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(intro) : '';
    var mailto = CFG.email ? 'mailto:' + CFG.email + '?subject=' + encodeURIComponent('Commande ' + state.orderNo + ' — ' + field('nom') + ' — ' + longDate(state.date) + ' ' + slot()) +
      '&body=' + encodeURIComponent(intro) : '';
    var auto1 = wa || mailto;
    if (wa) msg += ' Dernière étape : envoie-nous ta commande sur WhatsApp. Le message est déjà rédigé, tu n\'as qu\'à appuyer sur « Envoyer ».';
    else if (mailto) msg += ' Dernière étape : envoie-nous ta commande par e-mail. Le message est déjà rédigé, tu n\'as qu\'à appuyer sur « Envoyer ».';
    else msg += auto ? ' Ta commande nous a été transmise.' : ' Pour la confirmer, envoie-nous ton récapitulatif :';
    $('[data-done-msg]').textContent = msg;

    var acts = '';
    if (wa) acts += '<a class="cr-btn cr-btn--wa cr-btn--block" data-wa href="' + wa + '">💬 Envoyer ma commande sur WhatsApp</a>';
    if (mailto) acts += '<a class="cr-btn ' + (wa ? 'cr-btn--ghost' : 'cr-btn--primary cr-btn--block') + '" data-mailto href="' + mailto + '">📧 ' + (wa ? 'Par e-mail' : 'Envoyer ma commande par e-mail') + '</a>';
    acts += '<button type="button" class="cr-btn cr-btn--ghost" data-copy>Copier le récap</button>';
    $('[data-send-actions]').innerHTML = acts;
    var cp = $('[data-copy]');
    cp.addEventListener('click', function () {
      (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Récapitulatif copié 📋'); }, function () { toast('Copie impossible : sélectionne le texte.'); });
    });

    // ouvre directement WhatsApp (ou l'e-mail) avec le message prêt,
    // après avoir laissé partir la notification et l'enregistrement (1,5 s maximum)
    if (auto1) Promise.race([ntfyDone, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () {
      setTimeout(function () { window.location.href = auto1; }, 700);
    });

    try { localStorage.setItem('creperie-derniere-commande', JSON.stringify({ no: state.orderNo, texte: text })); } catch (e) {}
    if (ACC) {
      var sent = ACC.saveOrder({
        no: state.orderNo, jour: longDate(state.date), date: state.date, creneau: slot(), mode: mode(),
        articles: Object.keys(cart).map(function (id) { return cart[id] + ' × ' + ITEMS[id].nom; }),
        total: euro(total()), total_centimes: total(), paye: !!state.paid, ref_paiement: state.paid || '', texte: text,
        client_nom: field('nom'), client_tel: field('tel'), client_email: field('email'),
        adresse: mode() === 'livraison' ? field('adresse') : '', note: field('note')
      });
      if (ACC.online && sent && sent.then) sent.then(function (ok) {
        if (ok === false) $('[data-done-msg]').textContent += ' ⚠️ L\'envoi automatique a échoué : envoie-nous ton récapitulatif avec un des boutons ci-dessous.';
      });
    }
    cart = {}; save();
    go(4);
    $$('[data-cart-count]').forEach(function (el) { el.textContent = 0; });
  }

  function resetAfterOrder() {
    state = { step: 1, date: null, paid: null, orderNo: null, reserved: null };
    occ = {};
    $$('input[name="creneau"]').forEach(function (r) { r.checked = false; });
    $('[name="note"]', drawer).value = '';
    go(1);
  }

  // ---- Init ---------------------------------------------------------------
  if (ACC && ACC.params().mode === 'livraison') {
    var rl = $('input[name="mode"][value="livraison"]'); if (rl) { rl.checked = true; $('[data-address-field]').hidden = false; }
  }
  $$('[data-price]').forEach(function (el) { el.textContent = euro(ITEMS[el.dataset.price].prix); });
  $$('[data-money]').forEach(function (el) { el.textContent = euro(Math.round(Number(el.dataset.money) * 100)); });
  $$('.cr-chip').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
  render();
})();
