/* So'Crêpes — menu latéral, comptes clients et paramètres.
   Comptes en ligne avec Firebase (si configuré dans _data/creperie.yml),
   sinon « mode appareil » : profil et commandes gardés dans ce navigateur. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var store = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  var ADMIN_URL = (($('#cr-firebase') || {}).dataset || {}).admin || '/creperie/admin/';
  var FB = {};
  try { FB = JSON.parse($('#cr-firebase').textContent) || {}; } catch (e) {}
  var ONLINE = !!(FB && FB.apiKey && FB.projectId);

  var K_PROFIL = 'socrepes-profil', K_CMD = 'socrepes-commandes', K_PARAM = 'socrepes-parametres';

  // ---- Paramètres ---------------------------------------------------------
  var PARAM_DEF = { texte: 'normal', mode: 'retrait', animations: true, panier: true };
  var params = Object.assign({}, PARAM_DEF, load(K_PARAM, {}));
  function applyParams() {
    document.documentElement.classList.toggle('cr-big-text', params.texte === 'grand');
    document.documentElement.classList.toggle('cr-no-motion', !params.animations);
  }
  applyParams();

  // ---- État du compte -----------------------------------------------------
  var user = null;          // utilisateur Firebase connecté
  var isAdmin = false;      // gérante (document admins/{uid} dans Firestore)
  var ready = !ONLINE;      // vrai dès que l'état de connexion est connu
  var fidCount = null;      // nombre de commandes du client (fidélité)
  var pending = [];         // commandes à envoyer dès que Firebase est prêt
  var FID = {};
  try { FID = JSON.parse(($('#cr-fidelite') || {}).textContent || '{}') || {}; } catch (e) {}
  var profil = ONLINE ? {} : load(K_PROFIL, {});
  var listeners = [];
  function emit() { listeners.forEach(function (fn) { try { fn(api.profile()); } catch (e) {} }); renderAccount(); }

  var api = {
    online: ONLINE,
    params: function () { return params; },
    loggedIn: function () { return ONLINE ? !!user : !!(profil.nom || profil.tel); },
    profile: function () { return Object.assign({}, profil, user && !profil.email ? { email: user.email } : {}); },
    onChange: function (fn) { listeners.push(fn); },
    saveOrder: function (o) {
      o.cree_le = new Date().toISOString();
      o.statut = 'nouvelle';
      if (!ONLINE) {
        var l = load(K_CMD, []); l.unshift(o); store(K_CMD, l.slice(0, 30));
        fidCount = l.length; renderAccount();
        return Promise.resolve();
      }
      if (!db) { pending.push(o); return Promise.resolve(); }
      return sendOrder(o);
    },
    open: function (view) { openSide(view); },
    ready: function () { return ready; },
    admin: function () { return isAdmin; },
    user: function () { return user; },
    db: function () { return db; },
    fidelite: function () { return FID; }
  };
  window.SoCompte = api;

  // ---- Menu latéral -------------------------------------------------------
  var side = $('[data-side]'), sideOv = $('[data-side-overlay]');
  var TITRES = { installer: 'Installer l\'application', menu: 'Menu', connexion: 'Se connecter', inscription: 'Créer un compte', profil: 'Mon profil', commandes: 'Mes commandes', parametres: 'Paramètres', compte: 'Mon compte' };
  var lastFocus = null;

  function openSide(view) {
    lastFocus = document.activeElement;
    side.classList.add('is-open'); side.setAttribute('aria-hidden', 'false');
    sideOv.hidden = false; document.body.classList.add('cr-lock');
    $$('[data-side-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    show(view || 'menu');
    setTimeout(function () { var f = $('.cr-view:not([hidden]) input, .cr-view:not([hidden]) a, .cr-view:not([hidden]) button', side); if (f) f.focus(); }, 60);
  }
  function closeSide() {
    if (!side.classList.contains('is-open')) return;
    side.classList.remove('is-open'); side.setAttribute('aria-hidden', 'true');
    sideOv.hidden = true;
    if (!$('[data-drawer].is-open')) document.body.classList.remove('cr-lock');
    $$('[data-side-open]').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function show(view) {
    if (view === 'compte') view = api.loggedIn() || !ONLINE ? 'profil' : 'connexion';
    if ((view === 'profil' || view === 'commandes') && ONLINE && !user) view = 'connexion';
    $$('[data-view]', side).forEach(function (v) { v.hidden = v.dataset.view !== view; });
    $('[data-side-title]').textContent = TITRES[view] || 'Menu';
    $('[data-side-back]').hidden = view === 'menu';
    $$('[data-form-error]', side).forEach(function (e) { e.hidden = true; });
    if (view === 'profil') fillProfil();
    if (view === 'commandes') renderOrders();
    if (view === 'parametres') fillParams();
    $$('[data-local-note]', side).forEach(function (n) {
      n.hidden = ONLINE;
      n.textContent = (view === 'connexion' || view === 'inscription')
        ? 'Les comptes en ligne seront bientôt disponibles. En attendant, enregistre tes infos dans « Mon profil » : elles restent sur cet appareil et remplissent ta commande automatiquement.'
        : 'Mode appareil : ces informations sont enregistrées uniquement dans ce navigateur.';
    });
    $('.cr-side__body').scrollTop = 0;
  }

  document.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-side-open]'))) { e.preventDefault(); openSide(t.dataset.sideOpen); return; }
    if (e.target.closest('[data-side-close]') || e.target === sideOv) { closeSide(); return; }
    if (e.target.closest('[data-side-back]')) { show('menu'); return; }
    if ((t = e.target.closest('[data-goto]'))) { show(t.dataset.goto); return; }
    if (e.target.closest('[data-side-link]') || (side.contains(e.target) && e.target.closest('[data-open-cart]'))) { closeSide(); return; }
    if (e.target.closest('[data-logout]')) { logout(); return; }
    if (e.target.closest('[data-google]')) { google(); return; }
    if (e.target.closest('[data-reset]')) { resetPassword(); return; }
    if (e.target.closest('[data-clear-data]')) { clearData(); }
    if (e.target.closest('[data-install]')) { install(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSide(); });

  // ---- Installer l'application (écran d'accueil) --------------------------
  var deferredPrompt = null;
  var standalone = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  var ua = navigator.userAgent || '';
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /android/i.test(ua);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; hideInstall(); toast('📲 So\'Crêpes est installée sur ton écran d\'accueil !'); });
  function hideInstall() { $$('[data-install]').forEach(function (b) { b.hidden = true; }); }
  if (standalone()) hideInstall();
  function install() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () { deferredPrompt = null; }).catch(function () {});
      closeSide();
      return;
    }
    var which = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';
    if (!side.classList.contains('is-open')) openSide('installer'); else show('installer');
    $$('[data-install-steps]', side).forEach(function (b) { b.hidden = standalone() || b.dataset.installSteps !== which; });
    $('[data-install-done]', side).hidden = !standalone();
  }

  // ---- Rendu des éléments liés au compte ---------------------------------
  function prenom() { var n = (api.profile().nom || '').trim(); return n ? n.split(/\s+/)[0] : ''; }
  function renderAccount() {
    var logged = api.loggedIn(), p = prenom();
    var items = '';
    if (ONLINE && !user) {
      items = '<button type="button" data-goto="connexion"><span aria-hidden="true">🔑</span> Se connecter</button>' +
              '<button type="button" data-goto="inscription"><span aria-hidden="true">✨</span> Créer un compte</button>';
    } else if (ONLINE) {
      items = '<button type="button" data-goto="profil"><span aria-hidden="true">👤</span> Mon profil</button>' +
              '<button type="button" data-goto="commandes"><span aria-hidden="true">📦</span> Mes commandes</button>' +
              '<button type="button" data-logout><span aria-hidden="true">🚪</span> Se déconnecter</button>';
    } else {
      items = '<button type="button" data-goto="connexion"><span aria-hidden="true">🔑</span> Se connecter</button>' +
              '<button type="button" data-goto="inscription"><span aria-hidden="true">✨</span> Créer un compte</button>' +
              '<button type="button" data-goto="profil"><span aria-hidden="true">👤</span> Mon profil <small>sur cet appareil</small></button>' +
              '<button type="button" data-goto="commandes"><span aria-hidden="true">📦</span> Mes commandes</button>';
    }
    if (isAdmin) items = '<a href="' + ADMIN_URL + '" class="cr-side__admin"><span aria-hidden="true">📊</span> Espace gestion</a>' + items;
    $('[data-account-items]').innerHTML = items;
    $('[data-usercard]').innerHTML = logged
      ? '<span class="cr-usercard__av">' + esc((p || '🥞').charAt(0).toUpperCase()) + '</span><div><strong>Bonjour' + (p ? ' ' + esc(p) : '') + ' 👋</strong><small>' + esc(api.profile().email || 'Ça fait plaisir de te revoir !') + '</small></div>'
      : '<span class="cr-usercard__av">🥞</span><div><strong>Bienvenue chez So\'Crêpes</strong><small>Connecte-toi pour commander plus vite.</small></div>';
    $$('[data-fid]').forEach(function (b) { b.innerHTML = logged ? fidHTML() : ''; });
    $('[data-avatar]').textContent = logged && p ? p.charAt(0).toUpperCase() : '👤';
    $('[data-avatar]').classList.toggle('is-user', logged && !!p);
    $('[data-account-label]').textContent = logged && p ? p : (logged || !ONLINE ? 'Mon compte' : 'Se connecter');
  }

  // ---- Formulaires --------------------------------------------------------
  function formErr(form, msg) { var e = $('[data-form-error]', form); e.textContent = msg; e.hidden = !msg; }
  function val(form, n) { var el = form.elements[n]; return el ? el.value.trim() : ''; }
  function busy(form, on) { var b = $('button[type="submit"]', form); if (b) { b.disabled = on; b.classList.toggle('is-busy', on); } }
  function toast(m) { var t = $('[data-toast]'); if (!t) return; t.textContent = m; t.classList.add('is-on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('is-on'); }, 2400); }

  function fillProfil() {
    var f = $('[data-form="profil"]'), p = api.profile();
    ['nom', 'tel', 'email', 'adresse'].forEach(function (k) { f.elements[k].value = p[k] || ''; });
    f.elements.email.readOnly = ONLINE;
  }

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-form]'); if (!f) return;
    e.preventDefault();
    var kind = f.dataset.form;
    if (kind === 'profil') return saveProfil(f);
    if (!ONLINE) { show('profil'); return; }
    if (kind === 'connexion') return login(f);
    if (kind === 'inscription') return signup(f);
  });

  function saveProfil(f) {
    var p = { nom: val(f, 'nom'), tel: val(f, 'tel'), email: val(f, 'email'), adresse: val(f, 'adresse') };
    if (p.email && !/^\S+@\S+\.\S+$/.test(p.email)) return formErr(f, 'L\'adresse e-mail ne semble pas valide.');
    if (ONLINE) {
      if (!user) return;
      busy(f, true);
      delete p.email;
      db.collection('users').doc(user.uid).set(p, { merge: true }).then(function () {
        Object.assign(profil, p); emit(); toast('Profil enregistré ✓');
      }).catch(function () { formErr(f, 'Impossible d\'enregistrer pour le moment. Réessaie.'); })
        .then(function () { busy(f, false); });
    } else {
      profil = p; store(K_PROFIL, p); emit(); toast('Profil enregistré sur cet appareil ✓');
    }
  }

  function renderOrders() {
    var ul = $('[data-orders]');
    var draw = function (list) {
      if (!list.length) { ul.innerHTML = '<li class="cr-orders__empty">Aucune commande pour l\'instant.<br><a href="#carte" data-side-link>Découvrir la carte →</a></li>'; return; }
      ul.innerHTML = list.map(function (o) {
        return '<li class="cr-order"><div class="cr-order__top"><strong>' + esc(o.no) + '</strong><span class="cr-order__badge' + (o.paye ? ' is-paid' : '') + '">' + (o.paye ? 'Payée' : 'À payer au retrait') + '</span></div>' +
          '<p>📅 ' + esc(o.jour) + ' · ' + esc(o.creneau) + '</p>' +
          '<p class="cr-order__items">' + esc((o.articles || []).join(', ')) + '</p>' +
          '<p class="cr-order__total">' + esc(o.total) + '</p></li>';
      }).join('');
    };
    if (!ONLINE) return draw(load(K_CMD, []));
    if (!user) return draw([]);
    ul.innerHTML = '<li class="cr-orders__empty">Chargement…</li>';
    db.collection('users').doc(user.uid).collection('commandes').orderBy('cree_le', 'desc').limit(20).get()
      .then(function (snap) { draw(snap.docs.map(function (d) { return d.data(); })); })
      .catch(function () { ul.innerHTML = '<li class="cr-orders__empty">Impossible de charger tes commandes pour le moment.</li>'; });
  }

  function fillParams() {
    $$('[name="p-texte"]').forEach(function (r) { r.checked = r.value === params.texte; });
    $$('[name="p-mode"]').forEach(function (r) { r.checked = r.value === params.mode; });
    $('[name="p-animations"]').checked = params.animations;
    $('[name="p-panier"]').checked = params.panier;
  }
  document.addEventListener('change', function (e) {
    var n = e.target.name; if (!n || n.indexOf('p-') !== 0) return;
    if (n === 'p-texte') params.texte = e.target.value;
    if (n === 'p-mode') {
      params.mode = e.target.value;
      var r = document.querySelector('input[name="mode"][value="' + params.mode + '"]');
      if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    if (n === 'p-animations') params.animations = e.target.checked;
    if (n === 'p-panier') params.panier = e.target.checked;
    store(K_PARAM, params); applyParams(); toast('Paramètre enregistré ✓');
  });

  function clearData() {
    if (!window.confirm('Effacer le panier, le profil, l\'historique et les paramètres enregistrés sur cet appareil ?')) return;
    ['creperie-panier-v1', 'creperie-derniere-commande', K_PROFIL, K_CMD, K_PARAM].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    location.reload();
  }

  // Enregistre la commande : dans « commandes » (vue par la gérante) et, si le client
  // est connecté, aussi dans son historique users/{uid}/commandes.
  function sendOrder(o) {
    if (user) o.uid = user.uid;
    var jobs = [db.collection('commandes').doc(o.no).set(o)];
    if (user) jobs.push(db.collection('users').doc(user.uid).collection('commandes').doc(o.no).set(o));
    return Promise.all(jobs).then(function () {
      if (user) { fidCount = (fidCount || 0) + 1; renderAccount(); }
      return true;
    }).catch(function () { return false; });
  }
  function loadFid() {
    if (!user || !db) { fidCount = null; return Promise.resolve(); }
    return db.collection('users').doc(user.uid).collection('commandes').get()
      .then(function (snap) { fidCount = snap.size; }).catch(function () { fidCount = null; });
  }
  function checkAdmin() {
    if (!user || !db) { isAdmin = false; return Promise.resolve(); }
    return db.collection('admins').doc(user.uid).get()
      .then(function (d) { isAdmin = d.exists; }).catch(function () { isAdmin = false; });
  }
  function fidHTML() {
    var n = Number(FID.commandes_pour_cadeau || 0);
    if (!n || fidCount == null) return '';
    var r = fidCount % n, left = n - r, pct = Math.round(r / n * 100);
    var msg = fidCount > 0 && r === 0 ? '🎁 Récompense débloquée : ' + esc(FID.cadeau) + ' ! Montre-le au retrait.' : 'Encore ' + left + ' commande' + (left > 1 ? 's' : '') + ' avant : ' + esc(FID.cadeau);
    return '<div class="cr-fid"><div class="cr-fid__top"><strong>⭐ Fidélité</strong><span>' + (fidCount > 0 && r === 0 ? n : r) + '/' + n + '</span></div>' +
      '<div class="cr-fid__bar"><i style="width:' + (fidCount > 0 && r === 0 ? 100 : pct) + '%"></i></div><small>' + msg + '</small></div>';
  }

  // ---- Firebase -----------------------------------------------------------
  var auth = null, db = null;
  var MSG = {
    'auth/email-already-in-use': 'Un compte existe déjà avec cet e-mail. Connecte-toi plutôt.',
    'auth/invalid-email': 'L\'adresse e-mail n\'est pas valide.',
    'auth/weak-password': 'Mot de passe trop faible (8 caractères minimum).',
    'auth/invalid-credential': 'E-mail ou mot de passe incorrect.',
    'auth/wrong-password': 'E-mail ou mot de passe incorrect.',
    'auth/user-not-found': 'Aucun compte avec cet e-mail.',
    'auth/too-many-requests': 'Trop de tentatives. Réessaie dans quelques minutes.',
    'auth/network-request-failed': 'Problème de connexion internet.',
    'auth/popup-closed-by-user': 'Connexion Google annulée.'
  };
  var fbMsg = function (err) { return MSG[err && err.code] || 'Une erreur est survenue. Réessaie.'; };

  function loadScript(src) {
    return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
  }
  if (ONLINE) {
    var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
    loadScript(V + 'firebase-app-compat.js')
      .then(function () { return Promise.all([loadScript(V + 'firebase-auth-compat.js'), loadScript(V + 'firebase-firestore-compat.js')]); })
      .then(function () {
        firebase.initializeApp(FB);
        auth = firebase.auth(); db = firebase.firestore();
        auth.languageCode = 'fr';
        var first = true;
        auth.onAuthStateChanged(function (u) {
          user = u; profil = {}; isAdmin = false; fidCount = null;
          var done = function () {
            ready = true;
            if (first) { first = false; pending.splice(0).forEach(sendOrder); }
            emit();
          };
          if (!u) return done();
          db.collection('users').doc(u.uid).get().then(function (d) {
            profil = Object.assign({ email: u.email, nom: u.displayName || '' }, d.exists ? d.data() : {});
            if (!d.exists || d.data().email !== u.email) db.collection('users').doc(u.uid).set({ email: u.email }, { merge: true }).catch(function () {});
          }).catch(function () { profil = { email: u.email, nom: u.displayName || '' }; })
            .then(function () { return Promise.all([checkAdmin(), loadFid()]); })
            .then(done);
        });
      })
      .catch(function () { ONLINE = false; api.online = false; ready = true; profil = load(K_PROFIL, {}); applyMode(); emit(); });
  }

  function afterAuth(msg) { toast(msg); show('menu'); }
  function login(f) {
    if (!auth) return formErr(f, 'Connexion en cours de chargement, réessaie dans un instant.');
    busy(f, true); formErr(f, '');
    auth.signInWithEmailAndPassword(val(f, 'email'), f.elements.password.value)
      .then(function () { f.reset(); afterAuth('Connexion réussie ✓'); })
      .catch(function (err) { formErr(f, fbMsg(err)); }).then(function () { busy(f, false); });
  }
  function signup(f) {
    if (!auth) return formErr(f, 'Connexion en cours de chargement, réessaie dans un instant.');
    if (!val(f, 'nom')) return formErr(f, 'Indique ton prénom et ton nom.');
    if (f.elements.password.value.length < 8) return formErr(f, 'Le mot de passe doit faire au moins 8 caractères.');
    busy(f, true); formErr(f, '');
    var p = { nom: val(f, 'nom'), tel: val(f, 'tel') };
    auth.createUserWithEmailAndPassword(val(f, 'email'), f.elements.password.value)
      .then(function (cred) {
        cred.user.updateProfile({ displayName: p.nom }).catch(function () {});
        return db.collection('users').doc(cred.user.uid).set(Object.assign({ cree_le: new Date().toISOString(), email: cred.user.email }, p), { merge: true })
          .then(function () { profil = Object.assign({ email: cred.user.email }, p); emit(); });
      })
      .then(function () { f.reset(); afterAuth('Compte créé ✓ Bienvenue chez So\'Crêpes !'); })
      .catch(function (err) { formErr(f, fbMsg(err)); }).then(function () { busy(f, false); });
  }
  function google() {
    if (!ONLINE) { show('profil'); return; }
    if (!auth) return;
    auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())
      .then(function () { afterAuth('Connexion avec Google réussie ✓'); })
      .catch(function (err) { var f = $('.cr-view:not([hidden]) form', side); if (f) formErr(f, fbMsg(err)); });
  }
  function resetPassword() {
    var f = $('[data-form="connexion"]');
    if (!ONLINE) return;
    if (!auth || !val(f, 'email')) return formErr(f, 'Indique ton e-mail ci-dessus, puis clique à nouveau sur « Mot de passe oublié ? ».');
    auth.sendPasswordResetEmail(val(f, 'email'))
      .then(function () { formErr(f, ''); toast('E-mail de réinitialisation envoyé 📩'); })
      .catch(function (err) { formErr(f, fbMsg(err)); });
  }
  function logout() {
    if (ONLINE && auth) auth.signOut().then(function () { toast('Déconnexion réussie. À bientôt !'); show('menu'); });
  }

  // Sans Firebase : pas de connexion Google
  function applyMode() {
    $$('[data-google-wrap],[data-online-only]').forEach(function (el) { el.hidden = !ONLINE; });
    $$('[data-local-only]').forEach(function (el) { el.hidden = ONLINE; });
  }
  applyMode();

  document.addEventListener('DOMContentLoaded', renderAccount);
  if (document.readyState !== 'loading') renderAccount();
})();
