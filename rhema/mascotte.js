/* Rhema, la colombe : ce qu'elle sait de la personne, ce qu'elle choisit de dire, et quand.
   Tout se passe sur le téléphone. Ses phrases sont écrites ici ; le texte des versets vient toujours de la Bible de l'application,
   dans la version choisie. Elle n'invente ni verset, ni référence, ni progrès. */
'use strict';

const Mascotte = (() => {
  /* ---------- Ce qu'elle demande ---------- */
  // clé : [réponse proposée, thèmes bibliques, phrases qui rappellent ce choix]
  const MOTIFS = {
    dieu: ['Me rapprocher de Dieu', 'proximite', ['Tu m’as dit que tu voulais te rapprocher de Dieu. Prenons ce moment pour nous approcher de lui.', 'Tu cherches une relation plus profonde avec Dieu. Commençons par l’écouter.']],
    regulier: ['Lire plus régulièrement', 'perseverance', ['Tu voulais lire plus régulièrement. On avance ensemble, un passage à la fois.', 'Pas besoin de tout faire d’un coup. Ta lecture du jour suffit.']],
    connaitre: ['Mieux connaître la Bible', 'connaissance lecture', ['Tu voulais mieux connaître la Bible. Chaque page t’en montre un peu plus.', 'En lisant aujourd’hui, regarde ce que le texte dit de Dieu.']],
    comprendre: ['Mieux comprendre ce que je lis', 'comprendre', ['Tu voulais mieux comprendre la Bible. Regardons qui parle, à qui, et pourquoi.', 'On ne lit pas pour aller vite. Si un passage résiste, note ta question.']],
    memoire: ['Retenir des versets', 'memoire', ['Tu voulais garder des versets dans ton cœur. Choisis-en un en lisant, on le reverra ensemble.', 'Un verset relu plusieurs fois reste plus longtemps. Lequel choisis-tu aujourd’hui ?']],
    foi: ['Fortifier ma foi dans les moments difficiles', 'confiance epreuve foi', ['Tu voulais fortifier ta confiance en Dieu. Méditons un passage tranquillement.', 'Quand c’est difficile, on peut lire peu. Je reste à côté de toi.']],
    pratique: ['Mettre la Parole en pratique', 'pratique', ['Tu voulais vivre ce que tu lis. Cherche une chose, même petite, à faire aujourd’hui.', 'Une parole mise en pratique, c’est déjà beaucoup.']],
    esprit: ['Apprendre à écouter le Saint-Esprit', 'esprit', ['Tu voulais apprendre à écouter le Saint-Esprit. Prends un instant de silence avant de lire.', 'Avant de commencer, demande au Saint-Esprit de t’enseigner.']],
    toute: ['Lire toute la Bible', 'lecture', ['Tu veux lire toute la Bible. Un chapitre après l’autre, on y arrive.', 'Une grande lecture se fait en petites étapes. Voici celle d’aujourd’hui.']],
    gout: ['Retrouver le goût de lire', 'gout', ['Tu voulais retrouver le goût de lire la Parole. Lis lentement, comme on savoure.', 'Pas besoin de lire beaucoup pour y prendre goût. Une phrase peut suffire.']],
    paix: ['Retrouver la joie et la paix', 'paix', ['Tu cherchais la joie et la paix. Posons ce qui pèse, et lisons.', 'Respire. Ce moment est calme, il est à toi.']],
  };
  const FREINS = {
    temps: ['Le manque de temps', 'temps', 'La journée est pleine ? Quelques minutes suffisent pour un chapitre.'],
    telephone: ['Les distractions du téléphone', 'distraction', 'Les messages attendront quelques minutes. Ici, il n’y a que toi et la Parole.'],
    motivation: ['Le manque de motivation', 'gout', 'Pas besoin d’en avoir envie pour commencer. Lis le premier verset, et vois.'],
    comprendre: ['La difficulté à comprendre', 'comprendre', 'Un passage te semble difficile ? Continue, et note ta question pour plus tard.'],
    regularite: ['Le manque de régularité', 'perseverance', 'On ne compte pas les jours manqués. On lit aujourd’hui.'],
  };
  const TONS = { doux: 'Doux et rassurant', direct: 'Direct et motivant', taquin: 'Taquin et amusant', melange: 'Un mélange des trois' };

  /* ---------- Sa bibliothèque : [référence, contexte du passage] ---------- */
  const THEMES = {
    proximite: ['M’approcher de Dieu', [['59.4.8', 'Jacques appelle des croyants partagés à revenir à Dieu d’un cœur entier.'], ['24.29.13', 'Dieu parle aux exilés de Babylone : il ne les a pas oubliés.'], ['19.145.18', 'Un chant de louange de David.'], ['19.42.2', 'Le psalmiste est loin du temple, et Dieu lui manque.'], ['66.3.20', 'Jésus s’adresse à l’Église de Laodicée, devenue tiède.']]],
    perseverance: ['Persévérer', [['48.6.9', 'Paul vient d’inviter les croyants à porter les fardeaux les uns des autres.'], ['58.12.1', 'Après une longue liste de témoins de la foi, la vie est comparée à une course.'], ['46.15.58', 'Paul conclut son enseignement sur la résurrection.'], ['50.1.6', 'Paul remercie Dieu pour les chrétiens de Philippes.'], ['20.24.16', 'Un conseil de sagesse sur les chutes du juste.']]],
    connaissance: ['Connaître Dieu', [['28.6.3', 'Le peuple d’Israël s’encourage à revenir vers Dieu.'], ['24.9.24', 'Dieu met la connaissance de ce qu’il est au-dessus de la sagesse, de la force et de la richesse.'], ['43.17.3', 'Jésus prie son Père, peu avant son arrestation.'], ['61.3.18', 'Les derniers mots de la deuxième lettre de Pierre.'], ['28.6.6', 'Dieu parle à un peuple dont l’amour ne dure pas.']]],
    comprendre: ['Comprendre ce que je lis', [['19.119.18', 'Une prière, au début du plus long des psaumes.'], ['59.1.5', 'Jacques parle à des croyants qui traversent des épreuves.'], ['42.24.45', 'Jésus ressuscité est au milieu de ses disciples.'], ['19.119.130', 'Le psalmiste dit ce que fait la parole de Dieu.'], ['55.2.7', 'Paul écrit à Timothée, son collaborateur.'], ['16.8.8', 'La loi est lue à haute voix devant tout le peuple.']]],
    memoire: ['Garder la Parole en moi', [['19.119.11', 'Le psalmiste dit pourquoi il garde la parole en lui.'], ['6.1.8', 'Dieu parle à Josué, qui prend la suite de Moïse.'], ['5.6.6', 'Moïse parle au peuple avant l’entrée dans le pays promis.'], ['20.4.4', 'Un père transmet ce que son propre père lui a appris.'], ['19.1.2', 'Le psaume décrit une personne heureuse et enracinée.']]],
    foi: ['Croire', [['41.9.24', 'Un père demande à Jésus de guérir son fils.'], ['41.9.23', 'Jésus répond à un père qui lui demande de guérir son fils.'], ['58.11.1', 'L’auteur introduit les grands exemples de foi de l’Ancien Testament.'], ['45.10.17', 'Paul explique pourquoi la bonne nouvelle doit être annoncée.']]],
    confiance: ['Faire confiance', [['20.3.5', 'Un père donne ses conseils à son fils.'], ['20.3.6', 'Un père donne ses conseils à son fils.'], ['19.37.5', 'David parle à ceux que la réussite des méchants trouble.'], ['6.1.9', 'Dieu parle à Josué, qui doit conduire le peuple après Moïse.'], ['24.17.7', 'Jérémie compare celui qui se confie en Dieu à un arbre près des eaux.'], ['19.56.4', 'David est entre les mains des Philistins.']]],
    epreuve: ['Tenir dans l’épreuve', [['23.41.10', 'Dieu parle à Israël, son peuple, par le prophète Ésaïe.'], ['19.34.18', 'David chante après avoir échappé à un danger.'], ['19.46.1', 'Un chant pour les temps de bouleversement.'], ['47.12.9', 'Paul a demandé trois fois au Seigneur d’éloigner ce qui le fait souffrir.'], ['43.16.33', 'Jésus prépare ses disciples à son départ.'], ['23.40.31', 'Ésaïe console un peuple qui se croit oublié de Dieu.'], ['19.23.4', 'David parle de Dieu comme de son berger.']]],
    pratique: ['Vivre la Parole', [['59.1.22', 'Jacques compare celui qui écoute sans agir à quelqu’un qui oublie son visage après le miroir.'], ['40.7.24', 'Jésus termine le Sermon sur la montagne.'], ['43.13.17', 'Jésus vient de laver les pieds de ses disciples.'], ['42.11.28', 'Jésus répond à une femme dans la foule.'], ['19.119.105', 'Le psalmiste parle de la parole de Dieu comme d’un guide.'], ['5.30.14', 'Moïse rappelle que le commandement de Dieu n’est pas hors de portée.']]],
    esprit: ['Marcher avec le Saint-Esprit', [['43.14.26', 'Jésus promet l’Esprit à ses disciples, la veille de sa mort.'], ['48.5.25', 'Paul vient de décrire le fruit de l’Esprit.'], ['42.11.13', 'Jésus apprend à ses disciples à prier.'], ['26.36.27', 'Dieu promet à Israël un cœur nouveau.'], ['45.8.14', 'Paul décrit la vie conduite par l’Esprit.'], ['43.16.13', 'Jésus prépare ses disciples à son départ.']]],
    lecture: ['Lire les Écritures', [['66.1.3', 'L’ouverture de l’Apocalypse, faite pour être lue à voix haute.'], ['54.4.13', 'Paul conseille Timothée dans son service.'], ['55.3.16', 'Paul encourage Timothée à rester attaché aux Écritures.'], ['40.24.35', 'Jésus parle à ses disciples de ce qui doit arriver.'], ['23.55.11', 'Dieu vient de comparer sa parole à la pluie qui fait germer la terre.']]],
    gout: ['Aimer la Parole', [['19.119.103', 'Le psalmiste savoure la parole de Dieu.'], ['40.4.4', 'Jésus est tenté au désert, après quarante jours de jeûne.'], ['24.15.16', 'Jérémie traverse une période douloureuse de sa mission.'], ['60.2.2', 'Pierre écrit à des croyants dispersés.'], ['19.119.162', 'Le psalmiste dit sa joie devant la parole de Dieu.']]],
    paix: ['Trouver la paix', [['43.14.27', 'Jésus parle à ses disciples la veille de sa mort.'], ['50.4.6', 'Paul écrit cette lettre en prison.'], ['50.4.7', 'Paul écrit cette lettre en prison.'], ['40.11.28', 'Jésus s’adresse à ceux qui l’écoutent.'], ['19.94.19', 'Le psalmiste voit l’injustice autour de lui.'], ['45.15.13', 'Un souhait de Paul pour les chrétiens de Rome.'], ['19.16.11', 'David dit sa confiance en Dieu.']]],
    temps: ['Trouver le temps', [['19.90.12', 'Une prière de Moïse sur la brièveté de la vie.'], ['40.6.33', 'Jésus parle à ceux qui s’inquiètent pour la nourriture et les vêtements.'], ['41.1.35', 'La veille au soir, Jésus a guéri beaucoup de malades.'], ['41.6.31', 'Les apôtres racontent à Jésus tout ce qu’ils ont fait.']]],
    distraction: ['Rester présent', [['19.119.37', 'Le psalmiste demande à Dieu de diriger son regard.'], ['46.6.12', 'Paul parle de la liberté aux chrétiens de Corinthe.'], ['40.26.41', 'À Gethsémané, Jésus trouve ses disciples endormis.']]],
    retour: ['Recommencer', [['25.3.22', 'Jérusalem est détruite. Au milieu du deuil, le poète se souvient de la bonté de Dieu.'], ['25.3.23', 'Jérusalem est détruite. Au milieu du deuil, le poète se souvient de la bonté de Dieu.'], ['40.11.28', 'Jésus s’adresse à ceux qui l’écoutent.'], ['20.24.16', 'Un conseil de sagesse sur les chutes du juste.']]],
    soir: ['Finir la journée', [['19.4.8', 'Une prière de David, dans un moment de détresse.'], ['19.121.4', 'Un chant des pèlerins en route vers Jérusalem.'], ['19.91.1', 'Un psaume de confiance.'], ['19.23.2', 'David parle de Dieu comme de son berger.'], ['19.103.2', 'David s’invite lui-même à remercier Dieu.']]],
    joie: ['Dire merci', [['19.103.2', 'David s’invite lui-même à remercier Dieu.'], ['52.5.18', 'Les derniers conseils de Paul aux chrétiens de Thessalonique.'], ['19.119.162', 'Le psalmiste dit sa joie devant la parole de Dieu.'], ['19.100.4', 'Un psaume pour entrer dans le temple avec reconnaissance.']]],
  };
  const PROPOSES = ['paix', 'epreuve', 'confiance', 'perseverance', 'proximite', 'foi', 'esprit', 'comprendre', 'pratique', 'retour', 'joie', 'soir'];

  /* ---------- Sa façon de parler : {n} devient « , Prénom » ---------- */
  const DIRE = {
    jour: {
      doux: ['Coucou{n}. Je suis contente de te voir.', 'Coucou{n}. Un petit temps pour la Parole, à ton rythme.', 'Me voilà{n}. Prenons un moment calme ensemble.'],
      direct: ['C’est le bon moment{n}. On y va !', 'Allez{n}, on ouvre la Bible ensemble.', 'Un pas après l’autre{n}. On avance !'],
      taquin: ['Hé hé{n}, devine qui est là !', 'Toc toc{n}. Ta Bible et moi, on a gardé ta place.', 'J’ai déjà ouvert ma Bible{n}. Et toi ?'],
    },
    commence: {
      doux: ['Prends ton temps. Lis à voix haute, et laisse chaque phrase se poser.', 'Je suis là. Lis doucement, rien ne presse.'],
      direct: ['C’est parti{n} ! Lis à voix haute, je suis chaque mot.', 'Une bonne respiration, et on commence !'],
      taquin: ['Ma Bible est ouverte. À toi la voix, moi j’écoute de toutes mes plumes.', 'Chut, tout le monde se tait : c’est toi qui lis.'],
    },
    premiere: {
      doux: ['On commence ensemble{n} ? Ta première lecture : {ch}.'], direct: ['Première lecture{n} : {ch}. On se lance !'], taquin: ['Première page, première aventure{n} : {ch}. Tu viens ?'],
    },
    retour: {
      doux: ['Je suis contente de te retrouver{n}. On reprend doucement ? On peut recommencer aujourd’hui.'],
      direct: ['Te revoilà{n} ! On reprend à {ch}, sans rien rattraper.'],
      taquin: ['Oh, te voilà{n} ! J’avais gardé ta page : {ch}.'],
    },
    fini: {
      doux: ['Bravo{n}. Tu as pris ce temps pour la Parole. Y a-t-il un verset que tu aimerais garder dans ton cœur ?', 'C’est lu{n}. Prends un instant pour écrire ce que tu as compris.'],
      direct: ['Lecture terminée, bravo{n} ! Qu’est-ce qui t’a marqué ?', 'Bien joué{n} ! Garde un verset avec toi aujourd’hui.'],
      taquin: ['Et voilà{n}, c’est lu ! J’ai applaudi des deux ailes. Quel verset gardes-tu ?', 'Bravo{n} ! Même ma Bible est contente. Qu’est-ce qui t’a parlé ?'],
    },
    lu: {
      doux: ['Ta lecture du jour est faite{n}. Garde une parole avec toi.'], direct: ['C’est fait pour aujourd’hui{n}, bravo ! À toi de la vivre maintenant.'], taquin: ['Déjà lu{n} ! Je peux replier mes ailes et sourire.'],
    },
    livre: {
      doux: ['Tu as lu {livre} en entier{n}. Quel beau chemin. Quel passage aimerais-tu garder ?'], direct: ['{livre}, terminé en entier ! Bravo{n}. Quelle est ta prochaine étape ?'], taquin: ['{livre} en entier{n} ? J’en perds une plume ! Quel passage as-tu préféré ?'],
    },
    parcours: {
      doux: ['Tu as terminé tout ton parcours{n}. Prenons le temps de dire merci à Dieu. Que veux-tu lire ensuite ?'], direct: ['Parcours terminé, bravo{n} ! Choisis ta prochaine étape dans les réglages.'], taquin: ['Tout ton parcours{n}, jusqu’au bout ! Je fais trois tours en vol. On repart pour quoi ?'],
    },
    serie: {
      doux: ['{serie} jours de suite avec la Parole{n}. Regarde le chemin parcouru.'], direct: ['{serie} jours de suite, bravo{n} ! Tu tiens le cap.'], taquin: ['{serie} jours de suite{n} ! À ce rythme, il me faut une plus grande étagère.'],
    },
    soir: {
      doux: ['Bonne nuit{n}. Voici un verset pour finir la journée en paix.'], direct: ['La journée est finie{n}. Un verset, et on se repose.'], taquin: ['Mes ailes sont déjà repliées{n}. Un verset, et au lit !'],
    },
    memoire: {
      doux: ['C’est bien{n}. Tes versets reviendront de plus en plus rarement, juste avant que tu les oublies.'], direct: ['Révision terminée, bravo{n} ! On les reverra au bon moment.'], taquin: ['Quelle mémoire{n} ! Je note la date de la prochaine révision sous mon aile.'],
    },
    bientot: {
      doux: ['Dans 10 minutes, c’est ton temps de lecture : {ch}.'], direct: ['Plus que 10 minutes avant ta lecture : {ch}. Prépare-toi !'], taquin: ['Je tourne déjà les pages : lecture dans 10 minutes, {ch}.'],
    },
    invite: { // un rappel après quelques jours sans lecture : une porte ouverte, jamais un reproche
      doux: ['Quand tu veux, on reprend doucement. Ta page t’attend : {ch}.'], direct: ['On peut recommencer aujourd’hui, là où tu en étais : {ch}.'], taquin: ['Ta Bible et moi, on a gardé ta place : {ch}.'],
    },
    maintenant: {
      doux: ['C’est ton temps de lecture : {ch}. On prend un moment ensemble ?'], direct: ['C’est l’heure de ta lecture : {ch}. On y va !'], taquin: ['Ding dong ! {ch}, c’est maintenant. Tu viens ?'],
    },
  };
  const POSES = { jour: 'accueil', commence: 'lecture', premiere: 'invite', retour: 'tendre', fini: 'celebre', lu: 'joie', livre: 'celebre', parcours: 'celebre', serie: 'clin', soir: 'repos', memoire: 'clin', bientot: 'rappel', maintenant: 'rappel', invite: 'invite', connaissance: 'accueil' };
  const ETAPES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365];
  const PAUSE = 3; // jours sans lecture avant de parler d'un retour

  const connu = p => !!p && !!(p.but?.length || p.frein?.length || p.ton || p.mots);
  const pris = (l, k) => l[((k % l.length) + l.length) % l.length];
  const tonDe = (p, k) => !p?.ton || p.ton === 'melange' ? pris(['doux', 'direct', 'taquin'], k) : p.ton;
  const remplir = (t, c) => t.replace(/\{(\w+)\}/g, (_, k) => k === 'n' ? (c.nom ? ', ' + c.nom : '') : c[k] ?? '');
  const phrase = (quoi, p, c, k = c.jour) => remplir(pris(DIRE[quoi][tonDe(p, k)], k), c);

  /** Ce que la personne vit en ce moment. c : { jour, heure, nom, ch, sans (jours sans lecture, null si jamais), lu, serie, livre, parcours } */
  function situation(p, c) {
    if (!connu(p) && !p?.vu) return 'connaissance';
    if (c.lu) return c.soir ? 'soir' : c.parcours ? 'parcours' : c.livre ? 'livre' : ETAPES.includes(c.serie) ? 'serie' : 'lu';
    if (c.soir) return 'soir';
    if (c.sans === null) return 'premiere';
    return c.sans >= PAUSE ? 'retour' : 'jour';
  }
  /** Le thème qui répond à ses motivations, et de temps en temps à ce qui la freine. */
  function besoin(p, k) {
    const buts = (p?.but || []).filter(x => MOTIFS[x]), freins = (p?.frein || []).filter(x => FREINS[x]);
    if (freins.length && (!buts.length || k % 3 === 2)) { const f = FREINS[pris(freins, Math.floor(k / 3))]; return { theme: f[1], texte: f[2] }; }
    if (buts.length) { const b = MOTIFS[pris(buts, k)]; const n = Math.floor(k / buts.length); return { theme: pris(b[1].split(' '), n), texte: pris(b[2], n) }; }
    return { theme: 'lecture', texte: '' };
  }
  const verset = (theme, k) => { const [ref, contexte] = pris(THEMES[theme][1], k); return { ref, contexte }; };

  /** @returns {{quoi, pose, texte, theme?, ref?, contexte?}} */
  function message(p, c, quoi = situation(p, c)) {
    const k = c.jour;
    if (quoi === 'connaissance') return { quoi, pose: 'accueil', texte: remplir('Coucou{n} ! Moi, c’est Rhema. J’aimerais savoir ce qui te donne envie de lire la Bible, pour mieux t’encourager.', c) };
    const m = { quoi, pose: POSES[quoi], texte: phrase(quoi, p, c) };
    if (quoi === 'jour' || quoi === 'bientot' || quoi === 'maintenant') { const b = besoin(p, k); if (b.texte) m.texte += ' ' + b.texte; m.theme = b.theme; }
    else if (quoi === 'retour' || quoi === 'soir') m.theme = quoi;
    else if (quoi === 'premiere') m.theme = 'lecture';
    else if (['lu', 'livre', 'parcours', 'serie'].includes(quoi)) m.theme = 'joie';
    if (quoi === 'invite') m.theme = 'retour';
    if (m.theme) Object.assign(m, verset(m.theme, k));
    return m;
  }

  /* ---------- Les rappels des sept prochains jours ---------- */
  const JOURS = 7, AVANCE = 10 * 60000;
  /** @param o { maintenant, rdvs, arme, fait(id), contexte(k) } ; contexte(k) : la situation dans k jours si rien n'est lu d'ici là
      @returns {{t, titre, texte, ref?}[]} jamais plus de sept jours : sans nouvelles, Rhema se tait. */
  function rappels(p, o) {
    const r = [];
    if (!p?.rappel && !p?.soir) return r;
    const a = (k, h) => { const d = new Date(o.maintenant); d.setDate(d.getDate() + k); d.setHours(+h.slice(0, 2), +h.slice(3), 0, 0); return d; };
    for (let k = 0; k < JOURS; k++) {
      const c = o.contexte(k), jour = a(k, '12:00').getDay();
      let rs = p.rappel ? o.rdvs.filter(x => x.j.includes(jour)).sort((x, y) => x.h.localeCompare(y.h)) : [];
      if (p.rappel === 'jour' || c.sans !== null && c.sans >= PAUSE) rs = rs.slice(0, 1); // après une pause, un seul mot par jour
      rs.forEach((x, i) => {
        if (k === 0 && o.fait(x.id)) return;
        const t = a(k, x.h).getTime() - (o.arme ? AVANCE : 0), quoi = c.sans !== null && c.sans >= PAUSE ? 'invite' : o.arme ? 'bientot' : 'maintenant';
        const m = message(p, { ...c, jour: c.jour + i, ch: c.titres ? c.titres(x) : c.ch }, quoi);
        r.push({ t, titre: 'Rhema', texte: m.texte, ref: m.ref });
      });
      if (p.soir) { const m = message(p, c, 'soir'); r.push({ t: a(k, p.soirH || '21:00').getTime(), titre: 'Rhema', texte: m.texte, ref: m.ref }); }
    }
    return r.filter(x => x.t > o.maintenant + 30000).sort((x, y) => x.t - y.t);
  }

  /* ---------- Après la lecture ---------- */
  // Une question par famille de livres : elle aide à regarder le texte, sans donner la réponse.
  const QUESTIONS = [
    [5, ['Qu’est-ce que ce passage montre de Dieu et de son peuple ?', 'Qu’est-ce que Dieu promet, ou demande, dans ce texte ?']],
    [17, ['Qui prend une décision dans ce récit, et quelles en sont les suites ?', 'Où vois-tu Dieu à l’œuvre dans cette histoire ?']],
    [22, ['Quelle phrase aimerais-tu redire à Dieu avec tes mots ?', 'Quelle image du texte te reste en tête ?']],
    [39, ['À qui le prophète parle-t-il, et dans quelle situation ?', 'Quel avertissement, ou quelle espérance, entends-tu ?']],
    [43, ['Qu’est-ce que Jésus fait ou dit ici qui te surprend ?', 'Comment les gens réagissent-ils à Jésus dans ce passage ?']],
    [44, ['Que fait Dieu à travers les croyants dans ce récit ?']],
    [65, ['Quel conseil de cette lettre peux-tu vivre cette semaine ?', 'Quel besoin de ses lecteurs l’auteur a-t-il en tête ?']],
    [66, ['Qu’est-ce que cette vision montre de Dieu ou de Jésus ?']],
  ];
  const question = (livre, k = 0) => pris(QUESTIONS.find(q => livre <= q[0])[1], k);
  // Une petite conversation : [ce que la personne répond, pose, ce que Rhema dit, ce qu'on peut faire ensuite]
  const REPONSES = [
    ['Un verset m’a parlé', 'joie', 'Garde-le ! Ouvre le chapitre, touche ton verset, puis « Retenir ». On le reverra ensemble.', 'chapitres'],
    ['Je n’ai pas tout compris', 'question', 'C’est normal, certains passages demandent du temps. Cherche qui parle, à qui, et ce qui vient juste avant. Tu peux aussi toucher un verset, puis « Étudier ».', 'chapitres'],
    ['J’ai eu du mal à me concentrer', 'tendre', 'Merci de me le dire. Tu as lu quand même, et c’est bien. La prochaine fois, fais une petite pause à chaque point.', ''],
    ['Je veux y réfléchir', 'question', '', 'ecrire'],
    ['Je veux remercier Dieu', 'priere', 'Prends un moment de silence et parle-lui avec tes mots. Moi, je me tais.', ''],
  ];

  return { MOTIFS, FREINS, TONS, THEMES, PROPOSES, DIRE, POSES, ETAPES, PAUSE, REPONSES, connu, situation, message, phrase, verset, rappels, question };
})();
if (typeof module !== 'undefined') module.exports = Mascotte;
