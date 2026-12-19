/* So'Crêpes — Espace gestion : commandes et suivi des clients (réservé aux comptes « admins »). */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var euro = function (c) { return ((c || 0) / 100).toFixed(2).replace('.', ',') + ' €'; };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var digits = function (s) { var d = String(s || '').replace(/\D/g, ''); if (d.indexOf('33') === 0 && d.length === 11) d = '0' + d.slice(2); return d; };
  var ACC = window.SoCompte;
  var FID = ACC ? ACC.fidelite() : {};
  var N_CADEAU = Number(FID.commandes_pour_cadeau || 0), N_HABITUE = Number(FID.client_regulier || 3);

  var STATUTS = [
    ['nouvelle', '🆕 Nouvelle'], ['preparation', '👩‍🍳 En préparation'], ['prete', '✅ Prête'],
    ['recuperee', '📦 Récupérée'], ['annulee', '✖️ Annulée']
  ];
  var orders = [], clients = [], oFilter = 'avenir', cFilter = 'tous', oQuery = '', cQuery = '';

  function state(name) { $$('[data-when]').forEach(function (el) { el.hidden = el.dataset.when !== name; }); }
  function toast(m) { var t = $('[data-toast]'); t.textContent = m; t.classList.add('is-on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('is-on'); }, 2400); }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function shortDate(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  // ---- Accès --------------------------------------------------------------
  function check() {
    if (!ACC) return state('error');
    if (!ACC.ready()) return state('loading');
    if (!ACC.online) return state('offline');
    var u = ACC.user();
    if (!u) return state('login');
    if (!ACC.admin()) { $('[data-uid]').textContent = u.uid; return state('notadmin'); }
    state('ok'); loadData();
  }
  if (ACC) ACC.onChange(check);
  check();

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-copy-uid]')) {
      var uid = $('[data-uid]').textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(uid) : Promise.reject()).then(function () { toast('Identifiant copié 📋'); }, function () { toast('Sélectionne l\'identifiant pour le copier.'); });
    }
    if (e.target.closest('[data-refresh]')) loadData();
    if (e.target.closest('[data-export]')) exportCSV();
    var t;
    if ((t = e.target.closest('[data-tab]'))) {
      $$('[data-tab]').forEach(function (b) { var on = b === t; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
      $$('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== t.dataset.tab; });
    }
    if ((t = e.target.closest('[data-ofilter]'))) { oFilter = t.dataset.ofilter; $$('[data-ofilter]').forEach(function (b) { b.classList.toggle('is-active', b === t); }); renderOrders(); }
    if ((t = e.target.closest('[data-cfilter]'))) { cFilter = t.dataset.cfilter; $$('[data-cfilter]').forEach(function (b) { b.classList.toggle('is-active', b === t); }); renderClients(); }
    if ((t = e.target.closest('[data-show-client]'))) {
      $('[data-tab="commandes"]').click();
      oFilter = 'toutes'; $$('[data-ofilter]').forEach(function (b) { b.classList.toggle('is-active', b.dataset.ofilter === 'toutes'); });
      $('[data-osearch]').value = oQuery = t.dataset.showClient; renderOrders();
    }
  });
  $('[data-osearch]').addEventListener('input', function (e) { oQuery = e.target.value.trim(); renderOrders(); });
  $('[data-csearch]').addEventListener('input', function (e) { cQuery = e.target.value.trim(); renderClients(); });
  document.addEventListener('change', function (e) {
    var sel = e.target.closest('[data-statut]'); if (!sel) return;
    var no = sel.dataset.statut, val = sel.value;
    var ord = orders.filter(function (o) { return o.no === no; })[0], old = ord ? ord.statut : '';
    ACC.db().collection('commandes').doc(no).update({ statut: val }).then(function () {
      orders.forEach(function (o) { if (o.no === no) o.statut = val; });
      // une commande annulée libère sa place dans le créneau (et la reprend si on la rétablit)
      if (ord && (val === 'annulee') !== (old === 'annulee')) freeSlot(ord, val === 'annulee' ? -1 : 1);
      toast('Commande ' + no + ' : ' + (STATUTS.filter(function (s) { return s[0] === val; })[0] || ['', val])[1]);
      renderKpis(); sel.closest('.ad-order').dataset.st = val;
    }).catch(function () { toast('⚠️ Impossible de changer le statut. Vérifie les règles Firestore.'); });
  });

  // ---- Places des créneaux ------------------------------------------------
  var NB = {};
  try {
    JSON.parse(($('#cr-cat') || {}).textContent || '[]').forEach(function (c) {
      c.crepes.forEach(function (p) { NB[p.nom] = p.nb_crepes != null ? Number(p.nb_crepes) : (c.id === 'boissons' ? 0 : 1); });
    });
  } catch (e) {}
  function orderCrepes(o) {
    return (o.articles || []).reduce(function (n, a) {
      var m = /^(\d+)\s*×\s*(.+)$/.exec(String(a)); if (!m) return n;
      return n + Number(m[1]) * (NB[m[2].trim()] != null ? NB[m[2].trim()] : 1);
    }, 0);
  }
  function freeSlot(o, sign) {
    if (!o.date || !o.creneau || !window.firebase) return;
    var inc = firebase.firestore.FieldValue.increment;
    var id = o.date + '_' + String(o.creneau).replace(/[^0-9a-z]/gi, '');
    ACC.db().collection('creneaux').doc(id).set({ date: o.date, commandes: inc(sign), crepes: inc(sign * orderCrepes(o)) }, { merge: true }).catch(function () {});
  }

  // ---- Données ------------------------------------------------------------
  // Écoute en direct : chaque nouvelle commande apparaît sans recharger, avec une alerte.
  var unsub = null, known = null, unseen = 0, baseTitle = document.title;
  function loadData() {
    if (unsub) { unsub(); unsub = null; }
    known = null;
    $('[data-orders-list]').innerHTML = '<p class="ad-empty">⏳ Chargement des commandes…</p>';
    unsub = ACC.db().collection('commandes').orderBy('cree_le', 'desc').limit(2000).onSnapshot(function (snap) {
      var list = snap.docs.map(function (d) { var o = d.data(); o.no = o.no || d.id; return o; });
      var fresh = known ? list.filter(function (o) { return !known[o.no]; }) : [];
      known = {}; list.forEach(function (o) { known[o.no] = true; });
      orders = list;
      buildClients(); renderKpis(); renderOrders(); renderClients();
      if (fresh.length) alertNew(fresh);
    }, function (err) {
      $('[data-error-text]').textContent = '⚠️ Lecture des commandes refusée (' + (err && err.code || 'erreur') + '). Vérifie que les nouvelles règles Firestore sont bien publiées et que ton compte est dans « admins ».';
      state('error');
    });
  }

  // ---- Alertes : son, notification, compteur dans l'onglet -----------------
  var K_ALERT = 'socrepes-alertes', audio = null;
  function alertsOn() { try { return localStorage.getItem(K_ALERT) === '1'; } catch (e) { return false; } }
  function renderAlertBtn() {
    var b = $('[data-alerts]'); if (!b) return;
    var perm = window.Notification ? Notification.permission : 'unsupported';
    b.textContent = alertsOn() ? (perm === 'denied' ? '🔔 Alertes : son seulement' : '🔔 Alertes activées') : '🔕 Activer les alertes';
    b.classList.toggle('is-on', alertsOn());
  }
  function beep() {
    if (!alertsOn()) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.18, 0.36].forEach(function (t, i) {
        var o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = [880, 1175, 1568][i];
        g.gain.setValueAtTime(0.0001, audio.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.16);
        o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.18);
      });
    } catch (e) {}
  }
  function alertNew(list) {
    var o = list[0];
    var txt = list.length > 1 ? list.length + ' nouvelles commandes !' : 'Nouvelle commande de ' + (o.client_nom || 'un client') + ' — ' + (o.total || '') + ' pour ' + shortDate(o.date) + ' (' + (o.creneau || '') + ')';
    toast('🔔 ' + txt);
    beep();
    if (alertsOn() && window.Notification && Notification.permission === 'granted') {
      try { new Notification('🥞 So\'Crêpes — nouvelle commande', { body: txt, tag: 'socrepes-' + o.no, icon: ($('link[rel="apple-touch-icon"]') || {}).href }); } catch (e) {}
    }
    if (document.hidden) { unseen += list.length; document.title = '(' + unseen + ') ' + baseTitle; }
    list.forEach(function (n) { var el = document.querySelector('.ad-order [data-statut="' + n.no + '"]'); if (el) el.closest('.ad-order').classList.add('is-new'); });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { unseen = 0; document.title = baseTitle; } });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-alerts]')) return;
    var on = !alertsOn();
    try { localStorage.setItem(K_ALERT, on ? '1' : '0'); } catch (err) {}
    if (on) {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (err) {}
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission().then(renderAlertBtn);
      beep(); toast('🔔 Alertes activées : garde cette page ouverte pour être prévenue.');
    } else toast('🔕 Alertes désactivées');
    renderAlertBtn();
  });
  renderAlertBtn();

  function clientKey(o) {
    if (o.uid) return 'u:' + o.uid;
    var d = digits(o.client_tel); if (d.length >= 9) return 't:' + d;
    if (o.client_email) return 'm:' + String(o.client_email).toLowerCase();
    return 'n:' + norm(o.client_nom);
  }
  function buildClients() {
    var map = {};
    // fusionne aussi les commandes sans compte d'un client qui a un compte (même téléphone)
    var telToUid = {};
    orders.forEach(function (o) { var d = digits(o.client_tel); if (o.uid && d.length >= 9) telToUid[d] = 'u:' + o.uid; });
    orders.slice().reverse().forEach(function (o) {
      if (o.statut === 'annulee') return;
      var k = clientKey(o), d = digits(o.client_tel);
      if (!o.uid && d.length >= 9 && telToUid[d]) k = telToUid[d];
      var c = map[k] || (map[k] = { key: k, compte: k.indexOf('u:') === 0, nb: 0, total: 0, premiere: o.cree_le, nos: [] });
      c.nb++; c.total += Number(o.total_centimes || 0); c.derniere = o.cree_le; c.derniere_date = o.date;
      if (o.client_nom) c.nom = o.client_nom;
      if (o.client_tel) c.tel = o.client_tel;
      if (o.client_email) c.email = o.client_email;
      c.nos.push(o.no);
    });
    clients = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.nb - a.nb || b.total - a.total; });
    clients.forEach(function (c) {
      c.habitue = c.nb >= N_HABITUE;
      c.cadeau = N_CADEAU > 0 && c.nb > 0 && c.nb % N_CADEAU === 0;
      c.avant_cadeau = N_CADEAU > 0 ? N_CADEAU - (c.nb % N_CADEAU) : null;
    });
  }

  function renderKpis() {
    var valid = orders.filter(function (o) { return o.statut !== 'annulee'; });
    var ca = valid.reduce(function (s, o) { return s + Number(o.total_centimes || 0); }, 0);
    var since = new Date(Date.now() - 30 * 864e5).toISOString();
    var m30 = valid.filter(function (o) { return o.cree_le >= since; }).length;
    var today = todayISO();
    var aVenir = valid.filter(function (o) { return o.date >= today && o.statut !== 'recuperee'; }).length;
    var hab = clients.filter(function (c) { return c.habitue; }).length;
    var k = [
      ['📦', valid.length, 'commandes', m30 + ' sur 30 jours'],
      ['⏰', aVenir, 'à préparer', 'aujourd\'hui et après'],
      ['💶', euro(ca), 'chiffre d\'affaires', 'panier moyen ' + euro(valid.length ? Math.round(ca / valid.length) : 0)],
      ['👥', clients.length, 'clients', hab + ' habitué' + (hab > 1 ? 's' : '')]
    ];
    $('[data-kpis]').innerHTML = k.map(function (x) {
      return '<div class="ad-kpi"><span class="ad-kpi__ic" aria-hidden="true">' + x[0] + '</span><strong>' + esc(x[1]) + '</strong><span>' + esc(x[2]) + '</span><small>' + esc(x[3]) + '</small></div>';
    }).join('');
  }

  function clientOf(o) {
    var k = clientKey(o);
    return clients.filter(function (c) { return c.key === k || c.nos.indexOf(o.no) >= 0; })[0];
  }

  function renderOrders() {
    var today = todayISO(), q = norm(oQuery), qd = digits(oQuery);
    var list = orders.filter(function (o) {
      if (oFilter === 'avenir' && !(o.date >= today && o.statut !== 'recuperee' && o.statut !== 'annulee')) return false;
      if (oFilter === 'jour' && o.date !== today) return false;
      if (oFilter === 'nouvelle' && (o.statut || 'nouvelle') !== 'nouvelle') return false;
      if (q) {
        var hay = norm([o.no, o.client_nom, o.client_email, o.client_tel, (o.articles || []).join(' ')].join(' '));
        if (hay.indexOf(q) < 0 && !(qd.length >= 4 && digits(o.client_tel).indexOf(qd) >= 0)) return false;
      }
      return true;
    });
    if (oFilter === 'avenir' || oFilter === 'jour') list.sort(function (a, b) { return (a.date + a.creneau).localeCompare(b.date + b.creneau); });
    var box = $('[data-orders-list]');
    if (!list.length) { box.innerHTML = '<p class="ad-empty">Aucune commande ici pour le moment.</p>'; return; }
    box.innerHTML = list.map(function (o) {
      var c = clientOf(o), st = o.statut || 'nouvelle', tel = digits(o.client_tel);
      var wa = tel ? 'https://wa.me/' + (tel.indexOf('0') === 0 ? '33' + tel.slice(1) : tel) : '';
      return '<article class="ad-order" data-st="' + esc(st) + '">' +
        '<div class="ad-order__when"><strong>' + esc(shortDate(o.date)) + '</strong><span>' + esc(o.creneau) + '</span><small>' + (o.mode === 'livraison' ? '🛵 Livraison' : '🏃 À emporter') + '</small></div>' +
        '<div class="ad-order__main">' +
          '<div class="ad-order__top"><strong>' + esc(o.client_nom || 'Client') + '</strong>' +
            (c && c.habitue ? '<span class="ad-badge ad-badge--hab">⭐ Habitué · ' + c.nb + ' cmd</span>' : (c && c.nb === 1 ? '<span class="ad-badge ad-badge--new">🌱 1re commande</span>' : '')) +
            (c && c.cadeau ? '<span class="ad-badge ad-badge--gift">🎁 Récompense à offrir</span>' : '') +
            (o.uid ? '<span class="ad-badge">👤 Compte</span>' : '') + '</div>' +
          '<p class="ad-order__items">' + esc((o.articles || []).join(' · ')) + '</p>' +
          (o.adresse ? '<p>📍 ' + esc(o.adresse) + '</p>' : '') +
          (o.note ? '<p class="ad-order__note">📝 ' + esc(o.note) + '</p>' : '') +
          '<p class="ad-order__contact">' + (o.client_tel ? '<a href="tel:' + esc(tel) + '">📞 ' + esc(o.client_tel) + '</a>' : '') +
            (wa ? ' <a href="' + esc(wa) + '" target="_blank" rel="noopener">💬 WhatsApp</a>' : '') +
            (o.client_email ? ' <a href="mailto:' + esc(o.client_email) + '">✉️ ' + esc(o.client_email) + '</a>' : '') + '</p>' +
          '<small class="ad-order__no">' + esc(o.no) + ' · passée le ' + esc(shortDate(o.cree_le)) + '</small>' +
        '</div>' +
        '<div class="ad-order__side"><strong class="ad-order__total">' + esc(o.total || euro(o.total_centimes)) + '</strong>' +
          '<span class="ad-pay' + (o.paye ? ' is-paid' : '') + '"' + (o.paye ? ' title="Vérifie le montant dans PayPal (réf. ' + esc(o.ref_paiement) + ')"' : '') + '>' + (o.paye ? 'Payée en ligne' : 'À payer au retrait') + '</span>' +
          (o.paye && o.ref_paiement ? '<small class="ad-order__no">PayPal ' + esc(o.ref_paiement) + '</small>' : '') +
          '<label class="ad-status"><span class="cr-sr">Statut</span><select data-statut="' + esc(o.no) + '">' +
            STATUTS.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === st ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') +
          '</select></label></div>' +
      '</article>';
    }).join('');
  }

  function renderClients() {
    var q = norm(cQuery), qd = digits(cQuery);
    var list = clients.filter(function (c) {
      if (cFilter === 'habitues' && !c.habitue) return false;
      if (cFilter === 'cadeau' && !c.cadeau) return false;
      if (cFilter === 'nouveaux' && c.nb !== 1) return false;
      if (q && norm([c.nom, c.email, c.tel].join(' ')).indexOf(q) < 0 && !(qd.length >= 4 && digits(c.tel).indexOf(qd) >= 0)) return false;
      return true;
    });
    var body = $('[data-clients-body]');
    if (!list.length) { body.innerHTML = '<tr><td colspan="6" class="ad-empty">Aucun client ici pour le moment.</td></tr>'; return; }
    body.innerHTML = list.map(function (c) {
      var badges = (c.habitue ? '<span class="ad-badge ad-badge--hab">⭐ Habitué</span>' : (c.nb === 1 ? '<span class="ad-badge ad-badge--new">🌱 Nouveau</span>' : '<span class="ad-badge">Client</span>')) +
        (c.cadeau ? '<span class="ad-badge ad-badge--gift">🎁 À offrir</span>' : (c.avant_cadeau ? '<small class="ad-next">🎁 dans ' + c.avant_cadeau + '</small>' : ''));
      return '<tr><td><button type="button" class="ad-client" data-show-client="' + esc(c.tel || c.email || c.nom || '') + '" title="Voir ses commandes"><strong>' + esc(c.nom || '—') + '</strong></button>' + (c.compte ? '<small>👤 compte</small>' : '<small>sans compte</small>') + '</td>' +
        '<td>' + (c.tel ? '<a href="tel:' + esc(digits(c.tel)) + '">' + esc(c.tel) + '</a>' : '') + (c.email ? '<br><small>' + esc(c.email) + '</small>' : '') + '</td>' +
        '<td class="num"><strong>' + c.nb + '</strong></td><td class="num">' + euro(c.total) + '</td>' +
        '<td>' + esc(shortDate(c.derniere)) + '</td><td class="ad-badges">' + badges + '</td></tr>';
    }).join('');
  }

  function exportCSV() {
    var rows = [['Nom', 'Téléphone', 'E-mail', 'Compte', 'Commandes', 'Total (€)', 'Première commande', 'Dernière commande', 'Habitué', 'Récompense à offrir']];
    clients.forEach(function (c) {
      rows.push([c.nom || '', c.tel || '', c.email || '', c.compte ? 'oui' : 'non', c.nb, (c.total / 100).toFixed(2).replace('.', ','),
        String(c.premiere || '').slice(0, 10), String(c.derniere || '').slice(0, 10), c.habitue ? 'oui' : 'non', c.cadeau ? 'oui' : 'non']);
    });
    var csv = '\ufeff' + rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(';'); }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'socrepes-clients-' + todayISO() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  }
})();
