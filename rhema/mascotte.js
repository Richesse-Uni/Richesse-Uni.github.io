/* Rhema, la colombe : ce qu'elle demande, sa façon de parler, et quand elle parle. Le choix des versets selon la personne est dans coeur.js.
   Tout se passe sur le téléphone. Ses phrases sont écrites ici. Elle redit un verset avec ses mots pour encourager, sans guillemets,
   et la référence en dessous mène au vrai texte de la Bible. Elle n'invente ni verset, ni référence, ni progrès. */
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
    lire: ['Je n’aime pas beaucoup lire', 'gout', 'Lire n’est pas ton passe-temps préféré, je sais. Écoute-toi lire à voix haute : c’est presque une histoire qu’on te raconte.'],
    fatigue: ['La fatigue', 'fatigue', 'Même avec peu d’énergie, un petit passage peut te faire du bien.'],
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
  // Le même verset, avec les mots de Rhema : le sens du texte, rien de plus, dit à la personne qui lit.
  const PAROLES = {
    '59.4.8': 'Fais un pas vers Dieu : il s’approche aussi de toi.',
    '24.29.13': 'Cherche Dieu de tout ton cœur : il se laisse trouver.',
    '19.145.18': 'Parle à Dieu avec sincérité : il est tout près de ceux qui l’appellent.',
    '19.42.2': 'As-tu soif de Dieu ? Dis-le-lui, comme dans ce psaume.',
    '66.3.20': 'Jésus est à la porte, et il frappe. Ouvre-lui, et partage ce moment avec lui.',
    '48.6.9': 'Ne te lasse pas de faire le bien. La récolte vient en son temps, alors tiens bon.',
    '58.12.1': 'Dépose ce qui t’alourdit, et continue ta course avec persévérance. Tant de témoins de la foi t’entourent !',
    '46.15.58': 'Tiens ferme : ce que tu fais pour le Seigneur n’est jamais perdu.',
    '50.1.6': 'Dieu a commencé quelque chose de bon en toi, et il ira jusqu’au bout.',
    '20.24.16': 'Une chute n’est pas la fin : le juste tombe sept fois, et il se relève.',
    '28.6.3': 'Cherche à connaître Dieu : sa venue est aussi sûre que le lever du jour.',
    '24.9.24': 'Ta plus belle richesse, c’est de connaître Dieu, lui qui aime la bonté et la justice.',
    '43.17.3': 'La vie éternelle, c’est connaître le seul vrai Dieu, et Jésus qu’il a envoyé.',
    '61.3.18': 'Continue de grandir dans la grâce, et apprends à mieux connaître Jésus.',
    '28.6.6': 'Ce que Dieu aime, c’est un cœur fidèle qui le connaît, plus que de grands gestes religieux.',
    '19.119.18': 'Avant de lire, demande à Dieu d’ouvrir tes yeux sur les merveilles de sa Parole.',
    '59.1.5': 'Il te manque de la sagesse ? Demande-la à Dieu : il donne simplement, sans faire de reproche.',
    '42.24.45': 'Jésus a ouvert l’esprit de ses disciples pour qu’ils comprennent les Écritures. Demande-lui la même chose.',
    '19.119.130': 'La Parole de Dieu éclaire, et même les plus simples peuvent la comprendre.',
    '55.2.7': 'Prends le temps de réfléchir à ce que tu lis : le Seigneur donne l’intelligence.',
    '16.8.8': 'Lis clairement, et cherche le sens. C’est ainsi que le peuple a compris la Parole.',
    '19.119.11': 'Garde la Parole tout au fond de ton cœur : elle t’aide à dire non au péché.',
    '6.1.8': 'Garde la Parole sur tes lèvres, médite-la jour et nuit, et vis ce qu’elle dit.',
    '5.6.6': 'Ce que Dieu dit n’est pas fait pour rester sur la page : laisse-le entrer dans ton cœur.',
    '20.4.4': 'Retiens dans ton cœur les paroles de sagesse que tu reçois : elles mènent à la vie.',
    '19.1.2': 'Quel bonheur de prendre plaisir à la Parole, et de la méditer jour et nuit !',
    '41.9.24': 'Tu crois, et tu doutes en même temps ? Dis-le à Jésus : un père l’a fait avant toi.',
    '41.9.23': 'Ce qui te semble impossible ne l’est pas pour qui met sa foi en Jésus.',
    '58.11.1': 'Croire, c’est tenir ferme à ce que tu espères, même sans le voir encore.',
    '45.10.17': 'La foi naît de l’écoute. Lis à voix haute, et écoute la parole du Christ.',
    '20.3.5': 'Fais confiance à Dieu de tout ton cœur. Tu n’as pas à t’appuyer sur ta seule sagesse.',
    '20.3.6': 'Pense à Dieu dans tout ce que tu fais : il aplanit le chemin.',
    '19.37.5': 'Confie ton chemin à Dieu, et fais-lui confiance : il agit.',
    '6.1.9': 'Courage, ne te laisse pas effrayer : Dieu est avec toi dans tout ce que tu entreprends.',
    '24.17.7': 'Quel bonheur de mettre sa confiance en Dieu, et tout son espoir en lui !',
    '19.56.4': 'Avec Dieu et sa parole, tu peux avancer sans crainte.',
    '23.41.10': 'N’aie pas peur : Dieu est avec toi. Il te fortifie, il t’aide et il te soutient.',
    '19.34.18': 'Ton cœur est brisé ? Dieu est tout près de toi.',
    '19.46.1': 'Quand tout tremble, Dieu est un refuge. Viens t’abriter près de lui.',
    '47.12.9': 'Ta faiblesse n’est pas un obstacle : la grâce de Dieu te suffit, et sa force s’y montre.',
    '43.16.33': 'Il y a des moments difficiles, Jésus l’a dit. Mais courage : il a vaincu le monde.',
    '23.40.31': 'Tes forces baissent ? Espère en Dieu : il les renouvelle, comme l’aigle qui reprend son vol.',
    '19.23.4': 'Même dans la vallée la plus sombre, n’aie pas peur : ton berger marche avec toi.',
    '59.1.22': 'Ne fais pas qu’écouter la Parole : vis-la, même par un petit geste.',
    '40.7.24': 'Écoute Jésus, et fais ce qu’il dit : tu bâtis ta maison sur le roc.',
    '43.13.17': 'Tu sais ce que Jésus demande ? Le bonheur, c’est de le faire.',
    '42.11.28': 'Quel bonheur d’écouter la parole de Dieu, et de la garder !',
    '19.119.105': 'Tu ne vois pas toute la route ? La Parole éclaire ton prochain pas.',
    '5.30.14': 'La Parole n’est pas loin : elle est dans ta bouche et dans ton cœur, pour que tu la vives.',
    '43.14.26': 'Tu as de l’aide pour apprendre : le Saint-Esprit enseigne, et il rappelle les paroles de Jésus.',
    '48.5.25': 'L’Esprit te donne la vie : laisse-le aussi guider tes pas.',
    '42.11.13': 'Demande le Saint-Esprit à ton Père céleste : il aime le donner.',
    '26.36.27': 'Dieu met son Esprit en nous pour nous apprendre à marcher dans ses voies.',
    '45.8.14': 'Te laisser conduire par l’Esprit de Dieu, c’est vivre comme son enfant.',
    '43.16.13': 'L’Esprit de vérité est un guide : laisse-le te conduire dans la vérité.',
    '66.1.3': 'Lire la Parole à voix haute, l’écouter et la garder : voilà un vrai bonheur.',
    '54.4.13': 'Applique-toi à la lecture. Paul l’a conseillé à Timothée, et c’est bon pour toi aussi.',
    '55.3.16': 'Toute l’Écriture vient de Dieu. Laisse-la t’enseigner, te corriger et te faire grandir.',
    '40.24.35': 'Tout passe, même le ciel et la terre. Les paroles de Jésus, elles, restent.',
    '23.55.11': 'La parole de Dieu ne revient jamais sans effet. Laisse-la faire son travail.',
    '19.119.103': 'Savoure la Parole doucement : elle est plus douce que le miel.',
    '40.4.4': 'Ton corps a besoin de pain, et ton cœur a besoin de chaque parole de Dieu.',
    '24.15.16': 'Dévore la Parole comme un bon repas : elle met la joie dans le cœur.',
    '60.2.2': 'Aie soif de la Parole comme un tout-petit a soif de lait : elle te fait grandir.',
    '19.119.162': 'Ouvre ta Bible comme on ouvre un trésor, et réjouis-toi de ce que tu y trouves.',
    '43.14.27': 'Jésus te donne sa paix, pas comme celle du monde. Que ton cœur ne se trouble pas.',
    '50.4.6': 'Ne garde pas tes inquiétudes pour toi : parle de tout à Dieu, et dis-lui merci.',
    '50.4.7': 'La paix de Dieu dépasse tout ce qu’on peut comprendre. Qu’elle garde ton cœur et tes pensées.',
    '40.11.28': 'Tu portes trop de choses ? Viens à Jésus : il donne du repos.',
    '19.94.19': 'Quand tes pensées s’agitent, laisse Dieu te consoler : il rend la joie.',
    '45.15.13': 'Que Dieu te remplisse de joie et de paix, et que l’espérance déborde en toi !',
    '19.16.11': 'Dieu te montre le chemin de la vie. Près de lui, la joie est immense.',
    '19.90.12': 'Tes jours sont précieux. Demande à Dieu de t’apprendre à bien les compter.',
    '40.6.33': 'Mets le royaume de Dieu à la première place, et confie-lui le reste.',
    '41.1.35': 'Jésus aussi cherchait un moment calme pour prier, très tôt le matin. Trouve le tien.',
    '41.6.31': 'Viens un peu à l’écart, et repose-toi : Jésus l’a proposé à ses amis débordés.',
    '19.119.37': 'Détourne les yeux de ce qui est vide, et demande à Dieu de te faire vivre dans sa voie.',
    '46.6.12': 'Tout est permis, mais tout n’est pas utile. Ne laisse rien te dominer, pas même ton téléphone.',
    '40.26.41': 'Veille et prie : ton cœur veut bien faire, mais tes forces sont petites.',
    '25.3.22': 'La bonté de Dieu n’est pas épuisée. Tu peux revenir vers lui.',
    '25.3.23': 'Chaque matin, la bonté de Dieu est toute neuve. Aujourd’hui aussi.',
    '19.4.8': 'Couche-toi en paix : c’est Dieu qui te garde.',
    '19.121.4': 'Tu peux fermer les yeux : Dieu, lui, ne dort pas.',
    '19.91.1': 'Repose-toi à l’abri de Dieu, sous son ombre.',
    '19.23.2': 'Respire : ton berger te mène près des eaux calmes.',
    '19.103.2': 'Souviens-toi de ce que Dieu a fait de bon pour toi, et dis-lui merci.',
    '52.5.18': 'Dis merci en toute circonstance : cherche une raison, même petite.',
    '19.100.4': 'Entre dans la présence de Dieu avec un merci et un chant.',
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
    verrou: { // le téléphone vient de se bloquer
      doux: ['Coucou{n}. Ton téléphone se repose un peu, et toi, tu as rendez-vous avec Dieu.', 'Me voilà{n}. Pose tout le reste un instant. Ce moment est pour toi et pour Dieu.', 'Respire doucement{n}. C’est un moment à part avec Dieu, et je reste près de toi.'],
      direct: ['C’est l’heure{n} ! Le téléphone peut attendre, la Parole de Dieu passe en premier.', 'Tu avais choisi cette heure pour Dieu{n}, et te voilà. Allons-y ensemble !', 'On y va{n} ! Chaque lecture te fait grandir, une page après l’autre.'],
      taquin: ['Coucou{n} ! J’ai mis ton téléphone sous mon aile. Je te le rends après la lecture.', 'Toc, toc{n}, c’est Rhema ! Les notifications font la sieste, et nous, on ouvre la Bible.', 'Pas de panique{n} ! Ton téléphone n’est pas cassé. C’est juste l’heure de lire.'],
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
  const POSES = { jour: 'accueil', commence: 'lecture', verrou: 'lecture', premiere: 'invite', retour: 'tendre', fini: 'celebre', lu: 'joie', livre: 'celebre', parcours: 'celebre', serie: 'celebre', soir: 'repos', memoire: 'clin', bientot: 'rappel', maintenant: 'rappel', invite: 'invite', connaissance: 'accueil' };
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
  const verset = (theme, k) => { const [ref, contexte] = pris((THEMES[theme] || THEMES.lecture)[1], k); // les autres thèmes sont dans coeur.js
    return { ref, contexte, parole: PAROLES[ref] }; };

  /** @returns {{quoi, pose, texte, theme?, ref?, contexte?, parole?}} */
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
  /** @param o { maintenant, rdvs, arme, fait(id), contexte(k), message } ; message(p, c, quoi) : le choix de coeur.js, sinon celui d'ici ; contexte(k) : la situation dans k jours si rien n'est lu d'ici là
      @returns {{t, titre, texte, ref?, parole?}[]} jamais plus de sept jours : sans nouvelles, Rhema se tait. */
  function rappels(p, o) {
    const r = [], dire = o.message || message;
    if (!p?.rappel && !p?.soir) return r;
    const a = (k, h) => { const d = new Date(o.maintenant); d.setDate(d.getDate() + k); d.setHours(+h.slice(0, 2), +h.slice(3), 0, 0); return d; };
    for (let k = 0; k < JOURS; k++) {
      const c = o.contexte(k), jour = a(k, '12:00').getDay();
      let rs = p.rappel ? o.rdvs.filter(x => x.j.includes(jour)).sort((x, y) => x.h.localeCompare(y.h)) : [];
      if (p.rappel === 'jour' || c.sans !== null && c.sans >= PAUSE) rs = rs.slice(0, 1); // après une pause, un seul mot par jour
      rs.forEach((x, i) => {
        if (k === 0 && o.fait(x.id)) return;
        const t = a(k, x.h).getTime() - (o.arme ? AVANCE : 0), quoi = c.sans !== null && c.sans >= PAUSE ? 'invite' : o.arme ? 'bientot' : 'maintenant';
        const m = dire(p, { ...c, jour: c.jour + i, ch: c.titres ? c.titres(x) : c.ch, chs: c.suivants ? c.suivants(x) : c.chs }, quoi);
        r.push({ t, jour: c.jour, titre: 'Rhema', texte: m.texte, ref: m.ref, parole: m.parole, levier: m.levier, fait: m.fait });
      });
      if (p.soir) { const m = dire(p, c, 'soir'); r.push({ t: a(k, p.soirH || '21:00').getTime(), jour: c.jour, titre: 'Rhema', texte: m.texte, ref: m.ref, parole: m.parole }); }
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

  return { MOTIFS, FREINS, TONS, THEMES, PAROLES, PROPOSES, DIRE, POSES, ETAPES, PAUSE, REPONSES, connu, situation, message, phrase, verset, rappels, question };
})();
if (typeof module !== 'undefined') module.exports = Mascotte;
