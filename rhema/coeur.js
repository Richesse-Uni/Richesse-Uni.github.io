/* Le cœur de Rhema : elle observe les vraies lectures de la personne, comprend ce dont elle a besoin, va chercher dans la Bible
   le verset qui répond, et retient quels arguments l'aident à lire. Tout se passe sur le téléphone : ni serveur, ni compte à part.
   Les versets ont été cherchés dans toute la Bible (rhema-android/donnees/coeur.py), puis relus un par un. Rhema n'en invente pas.
   S.coeur = { vus: {ref: jour}, essais: [[jour, ref, levier]], prevus: [[t, jour, ref, levier]], carte: { j, situation: [ref, theme] }, dit: {fait: jour}, aide: {theme: jour}, sortie, apres: [jour, quoi] }
   Les jours sont des numéros (jours depuis 1970). S.coeur n'est jamais synchronisé. */
'use strict';

const Coeur = (() => {
  const Mas = typeof Mascotte !== 'undefined' ? Mascotte : require('./mascotte.js');

  /* ---------- Ses façons d'argumenter ---------- */
  const LEVIERS = {
    promesse: 'les promesses de Dieu', exemple: 'l’exemple de quelqu’un dans la Bible', defi: 'un petit pas à faire', sens: 'ce que la Parole change dans une vie',
    relation: 'la présence de Dieu à tes côtés', curiosite: 'une phrase de ta lecture du jour',
  };
  const L = { p: 'promesse', e: 'exemple', d: 'defi', s: 'sens', r: 'relation' };

  /* ---------- Sa bibliothèque : [référence, façon d'argumenter, contexte, argument avec ses mots] ---------- */
  const VERSETS = {
    gout: ['', [
      ['19.119.72', 's', 'Le psalmiste compare la parole de Dieu à une fortune.', 'Entre l’or et la parole de Dieu, l’auteur de ce psaume savait ce qui le rendait riche. Ouvre ton trésor quelques minutes.'],
      ['19.119.14', 'e', 'Le psaume 119 chante la parole de Dieu du début à la fin.', 'Quelqu’un a lu la Parole avec autant de joie que s’il trouvait un trésor. Cette joie grandit en lisant, pas avant.'],
      ['19.119.111', 's', 'Le psalmiste parle de la parole de Dieu comme d’un héritage.', 'Un héritage, on ne le mérite pas : on l’ouvre. Le tien est entre tes mains, et il est fait pour la joie du cœur.'],
      ['19.19.10', 's', 'David décrit ce que vaut la parole de Dieu.', 'Du miel, on n’en mange pas un pot entier d’un coup. Goûte un seul passage, lentement.'],
      ['26.3.3', 'e', 'Dans une vision, Ézéchiel reçoit la parole de Dieu sous la forme d’un rouleau.', 'Ézéchiel a goûté avant de savoir s’il aimerait, et c’était doux. Commence par une bouchée : un chapitre.'],
      ['19.34.8', 'd', 'David chante après avoir échappé à un danger.', 'La bonté de Dieu ne s’explique pas seulement, elle se goûte. Lis quelques lignes, et regarde par toi-même.'],
      ['20.2.10', 'p', 'Un père encourage son fils à chercher la sagesse.', 'Au début, on cherche. Puis, peu à peu, on y prend plaisir. Laisse-toi le temps d’aimer lire.'],
      ['19.63.5', 'e', 'David est au désert, loin de tout confort.', 'Au désert, David n’avait presque rien, et il se disait rassasié par Dieu. Viens te nourrir, toi aussi.'],
      ['43.4.34', 'e', 'Les disciples insistent pour que Jésus mange. Il vient de parler avec la femme samaritaine.', 'Jésus avait une nourriture que ses amis ne voyaient pas. Ton cœur aussi a faim : qu’est-ce que tu lui donnes aujourd’hui ?'],
    ]],
    perseverance: ['', [
      ['44.17.11', 'e', 'Paul et Silas annoncent l’Évangile dans la ville de Bérée.', 'Les gens de Bérée ouvraient les Écritures chaque jour, avec curiosité. Pas tout d’un coup : chaque jour un peu.'],
      ['27.6.10', 'e', 'Prier vient d’être interdit dans le royaume. Daniel garde son habitude.', 'Daniel avait un lieu, des heures, et une habitude. C’est elle qui l’a porté le jour où tout est devenu difficile.'],
      ['19.119.97', 'e', 'Le psalmiste dit son amour pour la parole de Dieu.', 'L’auteur de ce psaume ne lisait pas pour cocher une case : la Parole l’accompagnait toute la journée. Emporte une phrase avec toi.'],
      ['5.17.19', 'e', 'Moïse décrit ce que fera le futur roi d’Israël.', 'Même un roi, avec tout un pays à conduire, avait rendez-vous chaque jour avec la Parole. Ton rendez-vous compte aussi.'],
      ['19.119.147', 'e', 'Le psalmiste prie avant le lever du jour.', 'Certains se levaient avant le soleil pour espérer en Dieu. Ton moment à toi peut être tout petit : ce qui compte, c’est d’y venir.'],
      ['46.9.24', 'd', 'Paul prend l’image des courses, bien connue à Corinthe.', 'Une course se gagne foulée après foulée. Ta foulée du jour, c’est cette lecture.'],
      ['53.3.13', 'd', 'Paul termine sa deuxième lettre aux chrétiens de Thessalonique.', 'Le bien se fait aussi les jours ordinaires, sans grand élan. Continue, même doucement.'],
      ['14.15.7', 'p', 'Un prophète encourage le roi Asa et son peuple.', 'Ce que tu fais avec fidélité n’est pas perdu. Reprends courage, et avance d’un chapitre.'],
      ['19.138.8', 'p', 'David remercie Dieu, puis lui confie la suite.', 'Tu n’as pas à tout porter : Dieu n’abandonne pas ce qu’il a commencé. Fais ta part du jour, simplement.'],
      ['50.3.14', 'e', 'Paul écrit de prison, et il regarde encore en avant.', 'Paul ne comptait pas ses ratés : il regardait le but, et il courait. On regarde devant, nous aussi ?'],
      ['58.10.36', 's', 'La lettre s’adresse à des croyants fatigués par les épreuves.', 'La persévérance n’est pas un don réservé à quelques-uns. Elle se construit un jour après l’autre, et aujourd’hui en fait partie.'],
      ['58.3.13', 'd', 'L’auteur rappelle l’histoire d’Israël au désert.', 'Il y a un mot que j’aime beaucoup dans ce passage : aujourd’hui. Pas hier, pas lundi prochain. Aujourd’hui.'],
    ]],
    temps: ['', [
      ['42.10.42', 'e', 'Marthe s’affaire en cuisine. Sa sœur Marie s’est assise pour écouter Jésus.', 'Marie avait du travail, elle aussi. Elle s’est assise quand même, et Jésus a dit que c’était la bonne part.'],
      ['49.5.16', 'd', 'Paul invite les chrétiens d’Éphèse à vivre avec sagesse.', 'Le temps ne se trouve pas toujours, il se met de côté. Quelques minutes mises à part pour Dieu, c’est déjà beaucoup.'],
      ['21.3.1', 'd', 'Le début d’un poème célèbre sur les saisons de la vie.', 'Il y a un temps pour courir, et un temps pour s’asseoir. Et si c’était celui-ci ?'],
      ['40.14.23', 'e', 'Jésus vient de nourrir une foule immense.', 'Après une journée pleine de monde, Jésus s’est gardé un moment seul avec son Père. Tu peux te garder le tien.'],
      ['19.5.3', 'e', 'Une prière de David, pour le matin.', 'David donnait à Dieu sa première heure, avant que la journée la prenne. Essaie, même cinq minutes.'],
      ['19.88.13', 'e', 'Un psaume écrit dans une grande détresse.', 'Même au plus dur, cet homme parlait à Dieu dès le matin. Ta journée peut commencer par une voix qui fait du bien.'],
      ['42.5.16', 'e', 'La réputation de Jésus grandit, et les foules le suivent.', 'Plus on demandait Jésus, plus il se retirait pour prier. Les jours chargés sont justement ceux où l’on a besoin de souffler.'],
    ]],
    distraction: ['', [
      ['44.17.21', 's', 'Paul découvre Athènes, où tout le monde parle des dernières nouvelles.', 'Il y a deux mille ans, on passait déjà ses journées à courir après les nouvelles. Ici, tu lis une nouvelle qui ne vieillit pas.'],
      ['20.4.25', 'd', 'Un père apprend à son fils à garder son cœur.', 'Pose tes yeux sur une seule chose pendant quelques minutes. Le reste t’attendra.'],
      ['51.3.2', 'd', 'Paul écrit aux chrétiens de Colosses.', 'Notre cœur va là où vont nos pensées. Offre-leur un beau paysage : la Parole.'],
      ['19.46.10', 'r', 'Le psaume parle de guerres et de tremblements de terre. Et là, tout s’arrête.', 'Au milieu du bruit, une invitation à s’arrêter. Respire, éteins le reste, et écoute.'],
      ['41.14.38', 's', 'À Gethsémané, Jésus trouve ses amis endormis.', 'Jésus savait qu’on peut avoir envie, et que le corps ne suive pas. Fais simple : lis debout, ou à voix haute.'],
      ['20.23.5', 's', 'Un conseil sur ce qui brille et ne reste pas.', 'Beaucoup de choses passent devant nos yeux et s’envolent. Ce que tu lis ici, tu peux le garder.'],
      ['42.10.41', 'r', 'Jésus est reçu chez Marthe et Marie.', 'Jésus appelle Marthe par son prénom, deux fois, avec tendresse. Laisse tes soucis un instant, et écoute-le.'],
    ]],
    comprendre: ['', [
      ['44.8.31', 'e', 'Un haut fonctionnaire éthiopien lit Ésaïe dans son char. Philippe s’approche.', 'Un haut fonctionnaire a dit franchement qu’il ne comprenait pas. Il a demandé de l’aide, et sa route a changé.'],
      ['27.10.12', 'p', 'Daniel cherche à comprendre depuis trois semaines. Un messager lui répond.', 'Daniel a été entendu dès le premier jour où il a voulu comprendre. Ton désir de comprendre compte déjà.'],
      ['24.33.3', 'p', 'Jérémie est enfermé, et Dieu lui parle encore.', 'Pose ta question à Dieu, simplement. Il y a dans ces pages des choses que tu n’imagines pas encore.'],
      ['20.2.6', 'r', 'Un père encourage son fils à chercher la sagesse.', 'Comprendre n’est pas une affaire de diplômes. La sagesse est un cadeau : demande-la avant de lire.'],
      ['40.13.23', 's', 'Jésus explique la parabole du semeur.', 'Une graine comprise porte du fruit. Une seule phrase bien comprise vaut mieux que dix pages survolées.'],
      ['43.12.16', 'e', 'Jésus vient d’entrer à Jérusalem sur un petit âne.', 'Même les disciples n’ont pas tout compris sur le moment ! Le sens est venu plus tard. Continue, il viendra pour toi aussi.'],
      ['49.1.17', 'r', 'Paul raconte ce qu’il demande à Dieu pour les chrétiens d’Éphèse.', 'Paul priait pour que ses amis comprennent. Fais-en ta prière avant d’ouvrir le chapitre.'],
      ['20.2.5', 'p', 'La fin d’une longue phrase qui commence par : si tu cherches.', 'Celui qui cherche finit par trouver, et ce qu’il trouve, c’est Dieu lui-même. Cherche encore un peu aujourd’hui.'],
      ['19.119.27', 'd', 'Une prière au milieu du plus long des psaumes.', 'Voilà une prière toute simple, à dire avant de lire. Redis-la, puis commence.'],
    ]],
    fatigue: ['Reprendre des forces', [
      ['23.40.29', 'p', 'Ésaïe console un peuple épuisé, loin de son pays.', 'Dieu ne reproche rien à ceux qui sont fatigués : il leur donne de la force. Viens comme tu es.'],
      ['16.8.10', 'p', 'Le peuple pleure en entendant la lecture de la loi. Ses chefs le consolent.', 'Ce jour-là, tout le peuple venait d’écouter la Parole. Et la force est venue de la joie, pas de l’effort.'],
      ['24.31.25', 'p', 'Dieu promet au peuple exilé un nouveau départ.', 'Ton âme aussi a besoin d’eau fraîche. Quelques versets, lentement, comme un verre d’eau.'],
      ['19.73.26', 'r', 'Asaph a traversé une période de doute et d’épuisement.', 'Quand tout faiblit, il reste un rocher. Tu peux t’appuyer là, sans rien prouver.'],
      ['47.4.16', 'p', 'Paul raconte ses difficultés aux chrétiens de Corinthe.', 'Le corps se fatigue, et pourtant quelque chose en toi peut se renouveler chaque jour. C’est là que la Parole travaille.'],
      ['50.4.13', 'r', 'Paul est en prison. Il a appris à vivre avec peu comme avec beaucoup.', 'Paul ne parlait pas de sa propre force. Il s’appuyait sur quelqu’un, et tu peux faire pareil pour ce petit moment.'],
      ['11.19.8', 'e', 'Élie n’en peut plus. Un ange lui donne du pain, de l’eau, et le laisse dormir.', 'Élie était à bout. Dieu lui a d’abord donné du pain et du repos, puis la route a repris. Commence par une petite portion.'],
      ['23.42.3', 'r', 'Ésaïe décrit le serviteur que Dieu envoie.', 'S’il ne te reste qu’une toute petite flamme, elle est en de bonnes mains. Lis peu, mais lis en paix.'],
    ]],
    retour: ['', [
      ['24.8.4', 's', 'Dieu parle à son peuple, qui s’est éloigné de lui.', 'Quand on tombe, on se relève : c’est aussi simple que ça. Et c’est ce que tu fais en ce moment.'],
      ['19.37.24', 'p', 'David, devenu vieux, raconte ce qu’il a vu dans sa vie.', 'On peut trébucher sans rester par terre, parce qu’une main nous tient. Reprenons d’ici.'],
      ['23.44.22', 'r', 'Dieu parle à Israël en exil.', 'La porte est ouverte, et le ciel est dégagé. Reviens, tout simplement.'],
      ['42.15.20', 'r', 'La parabole du fils parti loin de la maison.', 'Le fils était encore loin quand son père a couru vers lui. Fais le premier pas, et regarde qui vient à ta rencontre.'],
      ['45.8.1', 'p', 'Paul vient de raconter ses propres luttes.', 'Pas de reproche à l’entrée. Tu peux ouvrir ta Bible le cœur léger.'],
      ['19.103.12', 'p', 'David compte les bienfaits de Dieu.', 'Ce qui est derrière est vraiment derrière. Il reste une belle page à lire aujourd’hui.'],
      ['38.1.3', 'r', 'Le peuple est rentré d’exil, et tout est à reconstruire.', 'Revenir vers Dieu, c’est le trouver qui revient aussi vers toi. Un chapitre suffit pour commencer.'],
      ['12.22.10', 'e', 'Pendant des travaux au temple, on retrouve le livre de la loi, oublié depuis longtemps.', 'Tout un peuple avait oublié le Livre au fond du temple. On l’a retrouvé, on l’a lu, et tout a recommencé.'],
    ]],
    peur: ['Quand j’ai peur', [
      ['60.5.7', 'r', 'Pierre écrit à des chrétiens qui souffrent à cause de leur foi.', 'Dépose ce qui t’inquiète, même les petites choses. Quelqu’un prend soin de toi.'],
      ['55.1.7', 'p', 'Paul encourage Timothée, un jeune responsable plutôt timide.', 'La peur n’est pas ce que Dieu a mis en toi. Il y a mis de la force, de l’amour et de la sagesse.'],
      ['40.6.34', 'd', 'Jésus parle à des gens qui se demandent comment ils vont vivre.', 'Demain peut attendre demain. Occupe-toi d’aujourd’hui, et de ce petit moment avec la Parole.'],
      ['19.34.4', 'e', 'David vient d’échapper à un danger.', 'David a eu peur, et il l’a dit à Dieu. Il raconte ici ce qui s’est passé ensuite.'],
      ['19.55.22', 'r', 'David a été trahi par un ami proche.', 'Ce poids que tu portes, tu peux le remettre à plus solide que toi.'],
      ['58.13.6', 's', 'Les derniers conseils de la lettre aux Hébreux.', 'Le courage commence souvent par une phrase qu’on se répète. En voici une à dire à voix haute.'],
      ['45.8.31', 's', 'Paul arrive au sommet de sa lettre aux Romains.', 'Quand la peur fait l’addition, elle oublie toujours de compter Dieu. Refais le calcul avec lui.'],
      ['41.5.36', 'r', 'Jaïrus vient d’apprendre une terrible nouvelle au sujet de sa fille.', 'Jésus n’a pas grondé Jaïrus d’avoir peur. Il lui a parlé doucement, et il a marché avec lui.'],
      ['19.27.1', 'r', 'David chante sa confiance.', 'Dans le noir, on n’a pas besoin de tout voir : une lumière suffit.'],
      ['1.15.1', 'p', 'Abram a quitté son pays, et il attend toujours un enfant.', 'Abram avait mille raisons de s’inquiéter. La première chose qu’il a entendue, c’est de ne pas craindre.'],
    ]],
    tristesse: ['Quand je suis triste', [
      ['19.42.5', 'e', 'Le psalmiste est loin du temple, et il a le cœur lourd.', 'Ce psaume a été écrit par quelqu’un qui pleurait. Il parle à son âme avec douceur : tu peux en faire autant.'],
      ['19.126.5', 'p', 'Un chant des pèlerins, après le retour d’exil.', 'Les larmes ne sont pas la fin de l’histoire. Elles peuvent même devenir une semence.'],
      ['40.5.4', 'p', 'Jésus commence le Sermon sur la montagne.', 'Jésus ne demande pas de sourire à tout prix. Il promet la consolation à ceux qui pleurent.'],
      ['19.147.3', 'r', 'Un psaume qui chante la bonté de Dieu envers son peuple.', 'Celui qui connaît toutes les étoiles se penche aussi sur les cœurs blessés. Sur le tien aussi.'],
      ['66.21.4', 'p', 'Jean voit la nouvelle création, à la fin de la Bible.', 'La dernière image de la Bible, c’est une main qui essuie les larmes. L’histoire va vers là.'],
      ['42.7.13', 'r', 'À Naïn, Jésus croise une veuve qui enterre son fils unique.', 'Jésus a vu cette femme avant même qu’elle demande quelque chose. Il voit ta peine, à toi aussi.'],
      ['19.56.8', 'r', 'David est en fuite, entre les mains des Philistins.', 'Pas une de tes larmes ne passe inaperçue. Dieu en garde la mémoire.'],
      ['43.11.35', 'r', 'Jésus est devant le tombeau de son ami Lazare.', 'C’est l’un des versets les plus courts de la Bible, et il dit tout : Jésus sait ce que c’est que pleurer.'],
    ]],
    solitude: ['Quand la solitude pèse', [
      ['5.31.8', 'p', 'Moïse va mourir. Il passe le relais à Josué devant tout le peuple.', 'Quelqu’un marche devant toi, et avec toi. Tu ne fais pas cette route en solitaire.'],
      ['23.49.15', 'r', 'Le peuple en exil se croit oublié de Dieu.', 'Même l’amour d’une mère n’est pas aussi sûr que celui-là. Tu n’es pas oublié de Dieu.'],
      ['40.28.20', 'p', 'Les dernières paroles de Jésus dans l’Évangile de Matthieu.', 'Tous les jours, cela veut dire celui-ci aussi. Jésus est là pendant que tu lis.'],
      ['19.27.10', 'p', 'David dit sa confiance au milieu des dangers.', 'Il arrive que nos proches ne soient pas là. Dieu, lui, ouvre encore les bras.'],
      ['43.14.18', 'p', 'Jésus prépare ses amis à son départ.', 'Jésus savait que ses amis se sentiraient perdus, et il leur a promis de venir. La promesse tient toujours.'],
      ['43.16.32', 'e', 'La veille de sa mort, Jésus sait que ses amis vont se disperser.', 'Jésus aussi a été laissé par ses amis. Il savait pourtant que son Père restait avec lui.'],
      ['19.68.6', 'p', 'Un grand chant de victoire de David.', 'Dieu aime donner une famille à ceux qui n’en ont plus. Une église près de chez toi peut en être le début.'],
      ['1.28.15', 'p', 'Jacob fuit son frère. Il dort dehors, la tête sur une pierre.', 'Jacob se croyait au milieu de nulle part, et c’est là que Dieu lui a parlé. Ton endroit d’aujourd’hui peut suffire.'],
      ['40.18.20', 'd', 'Jésus parle de la vie de ses disciples ensemble.', 'Et si tu lisais ce chapitre avec quelqu’un, même au téléphone ? À deux, c’est déjà une assemblée.'],
      ['1.16.13', 'r', 'Agar, servante en fuite, est seule dans le désert. Dieu vient à sa rencontre.', 'Agar pensait que personne ne la voyait. Elle a découvert que Dieu avait les yeux sur elle.'],
    ]],
    decision: ['Faire un choix', [
      ['19.32.8', 'p', 'David a retrouvé la paix après avoir avoué sa faute.', 'Tu n’as pas à deviner toute la route. Dieu enseigne, conseille, et garde les yeux sur toi.'],
      ['23.30.21', 'p', 'Ésaïe annonce des jours où le peuple saura de nouveau écouter.', 'Pour entendre une voix, on commence par faire un peu de silence. Ta lecture peut être ce silence.'],
      ['19.25.4', 'd', 'Une prière de David, qui cherche son chemin.', 'Avant de choisir, David demandait. Fais de cette phrase ta prière du jour.'],
      ['20.16.9', 's', 'Un proverbe sur nos projets et la conduite de Dieu.', 'Faire des plans, c’est bien. Les poser devant Dieu, c’est mieux dormir.'],
      ['19.143.8', 'd', 'David est poursuivi, et il ne sait plus où aller.', 'David écoutait dès le matin, avant de choisir où marcher. Lis d’abord, décide ensuite.'],
      ['19.43.3', 'r', 'Le psalmiste voudrait retrouver le chemin du temple.', 'Demande de la lumière avant de demander des réponses. Souvent, un pas éclairé suffit.'],
      ['11.3.9', 'e', 'Dieu propose au jeune roi Salomon de lui donner ce qu’il désire.', 'Salomon pouvait tout demander. Il a choisi un cœur qui sait écouter, et c’est ce que lire te donne peu à peu.'],
      ['1.24.12', 'e', 'Le serviteur d’Abraham est chargé de trouver une épouse pour Isaac.', 'Le serviteur d’Abraham avait une mission délicate. Il s’est arrêté pour prier avant d’agir : bonne idée pour aujourd’hui.'],
      ['14.20.12', 'e', 'Une grande armée approche. Le roi Josaphat prie devant le peuple.', 'Un roi a osé dire devant tout le monde qu’il ne savait pas quoi faire. Il savait seulement où regarder.'],
      ['23.42.16', 'p', 'Dieu promet de reconduire son peuple.', 'Un chemin que tu ne connais pas n’est pas un chemin sans guide.'],
    ]],
    foi: ['', [
      ['43.20.29', 'p', 'Thomas a demandé à voir pour croire, et Jésus est venu à lui.', 'Tu fais partie de ceux dont Jésus parlait : ceux qui n’ont pas vu, et qui font confiance.'],
      ['42.17.5', 'e', 'Jésus vient de demander à ses disciples de pardonner encore et encore.', 'Même les apôtres trouvaient leur foi trop petite. Ils ont demandé, tout simplement. Demande avec eux.'],
      ['47.5.7', 's', 'Paul parle de ce qui le fait tenir.', 'Marcher par la foi, c’est faire le pas suivant sans voir toute la route. Le tien, ce soir ou ce matin, c’est cette page.'],
      ['60.1.8', 'r', 'Pierre écrit à des croyants qui n’ont jamais rencontré Jésus en personne.', 'Pierre avait vu Jésus de ses yeux. Il admirait ceux qui l’aiment sans l’avoir vu : des gens comme toi.'],
      ['40.14.31', 'r', 'Pierre marche sur l’eau vers Jésus, puis prend peur.', 'Pierre a douté, et Jésus l’a attrapé aussitôt. La main est venue avant la question.'],
      ['58.11.6', 's', 'L’auteur parle des grands exemples de foi.', 'La foi commence par s’approcher. Ouvrir ta Bible, c’est déjà t’approcher.'],
      ['1.15.6', 'e', 'Dieu montre les étoiles à Abram et lui promet une descendance.', 'Abram n’avait encore rien vu venir. Il a fait confiance à une parole, et tout est parti de là.'],
      ['43.20.31', 's', 'Jean explique pourquoi il a écrit son Évangile.', 'Ce livre a un but, et il l’annonce : te donner de croire et de vivre. Voilà pourquoi chaque page compte.'],
      ['45.4.20', 'e', 'Paul rappelle l’histoire d’Abraham, très âgé et toujours sans enfant de Sara.', 'Abraham a tenu sans rien voir venir, appuyé sur une promesse. Aujourd’hui, choisis la tienne en lisant.'],
    ]],
    valeur: ['Connaître ma valeur', [
      ['19.139.14', 's', 'David s’émerveille : Dieu le connaît entièrement.', 'Tu n’es pas un brouillon. Lis ce verset comme si quelqu’un te décrivait, toi.'],
      ['1.1.27', 's', 'Le tout premier chapitre de la Bible.', 'Dès la première page, la Bible dit de qui tu portes l’image. Ta valeur n’est pas à gagner.'],
      ['23.43.4', 'r', 'Dieu parle à Israël, un petit peuple en exil.', 'Du prix, de l’honneur, de l’amour : voilà les mots de Dieu pour un peuple qui se croyait sans importance.'],
      ['49.2.10', 's', 'Paul vient d’expliquer que le salut est un cadeau.', 'Tu es un ouvrage, fait avec soin et avec une idée en tête. Découvre-la en marchant avec Dieu.'],
      ['62.3.1', 'r', 'Jean, âgé, écrit à ceux qu’il appelle ses petits enfants.', 'Enfant de Dieu : ce n’est pas une façon de parler. Jean insiste, et moi aussi.'],
      ['42.12.7', 'r', 'Jésus encourage ses disciples à ne pas avoir peur.', 'Quelqu’un connaît même le nombre de tes cheveux. Et parole de colombe, tu vaux plus que beaucoup d’oiseaux !'],
      ['36.3.17', 'r', 'La fin du livre de Sophonie, après des paroles très graves.', 'Imagine Dieu qui se réjouit et qui chante à ton sujet. C’est l’image que ce prophète a gardée pour la fin.'],
      ['9.16.7', 's', 'Samuel cherche le futur roi parmi huit frères.', 'On regarde souvent l’extérieur. Dieu, lui, a choisi David en regardant son cœur.'],
      ['24.31.3', 'p', 'Dieu parle à un peuple qui a tout perdu.', 'Un amour qui a commencé avant toi ne s’arrête pas à une mauvaise semaine.'],
      ['42.19.5', 'r', 'Zachée, un riche collecteur d’impôts mal aimé, est monté dans un arbre pour voir Jésus.', 'Toute la ville évitait Zachée. Jésus, lui, l’a appelé par son nom et s’est invité à sa table.'],
      ['23.49.16', 'r', 'Dieu répond à Jérusalem, qui se croit oubliée.', 'On écrit sur sa main ce qu’on ne veut pas oublier. Dieu dit qu’il l’a fait pour les siens.'],
    ]],
    travail: ['Mon travail, mes études', [
      ['51.3.23', 's', 'Paul s’adresse à des gens dont le travail était rude et peu reconnu.', 'Ce que tu fais aujourd’hui a du prix, même si personne ne le remarque. Commence ta tâche avec cette pensée.'],
      ['20.16.3', 'd', 'Un proverbe sur nos projets.', 'Avant d’ouvrir tes dossiers ou tes cahiers, confie-les à Dieu. Cela prend une minute.'],
      ['19.90.17', 'd', 'La fin de la prière de Moïse sur la vie qui passe.', 'Belle prière pour un jour de travail. Lis-la à voix haute avant de t’y mettre.'],
      ['46.10.31', 's', 'Paul parle de choses très ordinaires, comme les repas.', 'Il n’y a pas les moments pour Dieu d’un côté et la vraie vie de l’autre. Même ton déjeuner peut lui être offert.'],
      ['51.3.17', 'd', 'Paul résume la vie de tous les jours avec le Christ.', 'Choisis une seule tâche de ta journée, et fais-la en disant merci.'],
      ['46.3.7', 'p', 'Les Corinthiens se disputent pour savoir quel responsable est le meilleur.', 'Tu plantes, tu arroses, et la croissance vient de Dieu. Cela enlève un grand poids des épaules.'],
      ['19.1.3', 'p', 'Le psaume décrit quelqu’un qui médite la Parole jour et nuit.', 'Un arbre ne force pas ses fruits : il reste près de l’eau. Ta lecture, c’est l’eau.'],
      ['16.2.4', 'e', 'Néhémie est au travail, devant le roi, quand celui-ci lui pose une question.', 'Néhémie a prié en plein travail, entre une question et sa réponse. Tu peux le faire aussi, sans que personne le voie.'],
      ['42.5.5', 'e', 'Pierre et ses collègues rentrent d’une nuit de pêche ratée.', 'Pierre était fatigué et n’avait rien pris. Il a réessayé sur une parole de Jésus, et la suite vaut la peine d’être lue.'],
      ['14.31.21', 'e', 'Le bilan du roi Ézéchias, après de grandes réformes.', 'Ézéchias cherchait Dieu et travaillait de tout son cœur. L’un nourrissait l’autre.'],
    ]],
    paix: ['', [
      ['23.26.3', 'p', 'Un chant pour les jours où Dieu relèvera son peuple.', 'La paix ne vient pas quand tout est réglé. Elle vient quand on sait sur qui s’appuyer.'],
      ['51.3.15', 'd', 'Paul décrit la vie des croyants ensemble.', 'Laisse la paix décider, pour une fois, à la place de l’inquiétude. Un verset, une respiration, et on recommence.'],
      ['19.131.2', 'e', 'L’un des psaumes les plus courts. David y parle comme un enfant.', 'Un petit enfant contre sa mère ne demande rien : il est bien. Tu peux lire comme ça, sans rien réussir.'],
      ['53.3.16', 'p', 'Un souhait de Paul, à la fin de sa lettre.', 'En tout temps, et de toute manière : la paix a donc plus d’un chemin pour arriver jusqu’à toi.'],
      ['4.6.26', 'r', 'La bénédiction que les prêtres prononçaient sur le peuple d’Israël.', 'Reçois ces mots comme une bénédiction, lus et relus depuis plus de deux mille ans.'],
      ['43.14.1', 'r', 'La veille de sa mort, Jésus rassure ses amis.', 'C’était la nuit la plus difficile, et Jésus prenait encore le temps de calmer le cœur de ses amis.'],
      ['41.4.39', 'e', 'Une tempête se lève pendant que Jésus dort dans la barque.', 'Les disciples criaient, le vent hurlait. Une parole de Jésus a suffi pour ramener le calme.'],
      ['19.85.8', 'd', 'Le peuple est rentré d’exil et attend encore des jours meilleurs.', 'La paix commence par une décision : écouter. Tu es au bon endroit pour ça.'],
    ]],
    joie: ['', [
      ['19.118.24', 'd', 'Un psaume chanté lors des grandes fêtes.', 'Cette journée est un cadeau. Trouve une chose dont tu peux dire merci, même petite.'],
      ['42.17.15', 'e', 'Jésus a guéri dix lépreux. Un seul revient vers lui.', 'Dix malades ont été guéris, un seul est revenu dire merci. Prends une minute pour être celui-là.'],
      ['59.1.17', 's', 'Jacques parle de ce qui vient de Dieu.', 'Tout ce qui est vraiment bon a une adresse d’expéditeur. Lis bien l’étiquette.'],
      ['49.5.20', 'd', 'Paul invite les croyants à chanter et à remercier.', 'Nomme trois choses dont tu peux dire merci aujourd’hui. Voilà, ta prière est faite.'],
      ['9.7.12', 'e', 'Israël vient d’être délivré. Samuel dresse une pierre pour s’en souvenir.', 'Samuel a posé une pierre pour ne pas oublier jusqu’où Dieu l’avait conduit. Regarde ton chemin, toi aussi.'],
      ['19.107.1', 's', 'Le début d’un psaume qui raconte quatre sauvetages.', 'La bonté de Dieu n’a pas de date de fin. Voilà une bonne raison de sourire.'],
      ['15.3.11', 'e', 'Les exilés sont rentrés, et on pose les fondations du nouveau temple.', 'Le temple n’était pas fini, il n’y avait que les fondations. Et tout le peuple a fêté ça ! Fête tes débuts.'],
    ]],
    soir: ['', [
      ['20.3.24', 'p', 'Un père décrit la vie de celui qui garde la sagesse.', 'Tu peux fermer les yeux sans crainte. Que ton sommeil soit doux.'],
      ['19.63.6', 'e', 'David est au désert, et il ne dort pas toujours bien.', 'David, dans son lit, pensait à Dieu. C’est une belle façon de laisser la journée partir.'],
      ['19.3.5', 'e', 'David est en fuite devant son propre fils.', 'David avait toutes les raisons de ne pas dormir. Il s’est couché quand même, parce que Dieu veillait.'],
      ['19.42.8', 'r', 'Le psalmiste a le cœur lourd, et il chante quand même.', 'La nuit aussi peut avoir sa prière. Une phrase suffit, dite tout bas.'],
      ['19.119.55', 'e', 'Le psalmiste raconte ses nuits.', 'Avant de dormir, il se rappelait un nom. Emporte-le avec toi dans la nuit.'],
      ['19.121.5', 'r', 'Un chant des pèlerins en route vers Jérusalem.', 'Quelqu’un te garde, tout près, comme une ombre à tes côtés. Tu peux te reposer.'],
      ['20.6.22', 'p', 'Un père parle de ses enseignements à son fils.', 'Une parole gardée le soir veille sur toi, et te parle encore au réveil.'],
      ['19.127.2', 's', 'Un chant de Salomon sur le travail et le repos.', 'Tout ne dépend pas de toi. Dieu donne aussi pendant que tu dors.'],
      ['25.3.26', 'd', 'Le poète pleure Jérusalem, et retrouve l’espoir.', 'Finis la journée par un peu de silence. Tu n’as plus rien à faire, seulement à attendre avec confiance.'],
    ]],
    lecture: ['', [
      ['58.4.12', 's', 'L’auteur vient d’inviter ses lecteurs à écouter Dieu aujourd’hui.', 'Tu ne lis pas un vieux livre : cette parole est vivante. C’est elle qui vient te lire.'],
      ['45.15.4', 's', 'Paul explique à quoi servent les livres de l’Ancien Testament.', 'Ces pages anciennes ont été écrites pour donner de l’espoir à des gens comme nous. Viens chercher le tien.'],
      ['43.6.63', 's', 'Beaucoup trouvent les paroles de Jésus trop difficiles.', 'Tu lis des mots, et tu reçois de la vie. Voilà pourquoi ces quelques minutes comptent.'],
      ['43.6.68', 'e', 'Beaucoup de gens s’en vont. Jésus demande aux Douze s’ils veulent partir aussi.', 'Pierre n’avait pas tout compris. Mais il savait où trouver des paroles qui font vivre.'],
      ['43.8.31', 'd', 'Jésus parle à des gens qui viennent de croire en lui.', 'Demeurer, ce n’est pas passer en courant. Installe-toi quelques minutes dans sa parole.'],
      ['42.24.32', 'e', 'Deux disciples ont marché avec Jésus vers Emmaüs, sans le reconnaître.', 'Deux amis marchaient le cœur éteint, et ce cœur s’est mis à brûler pendant qu’on leur ouvrait les Écritures.'],
      ['42.8.15', 's', 'Jésus explique la parabole du semeur.', 'Une graine ne donne pas du fruit le jour même. Ce que tu lis aujourd’hui travaille déjà sous la terre.'],
      ['60.1.23', 's', 'Pierre rappelle aux croyants ce qui a changé leur vie.', 'Tout passe si vite. Cette parole-là reste, et elle fait naître quelque chose de neuf.'],
      ['19.119.50', 's', 'Le psalmiste traverse un moment pénible.', 'Quelqu’un était dans le malheur, et une promesse de Dieu lui a rendu la vie. La tienne est peut-être dans la page du jour.'],
      ['24.23.29', 's', 'Dieu compare sa parole aux rêves des faux prophètes.', 'Un feu réchauffe, un marteau casse la pierre. La Parole sait faire les deux, avec soin.'],
      ['6.21.45', 'p', 'Le peuple s’installe enfin dans le pays promis.', 'À la fin de la route, ils ont fait le compte : aucune promesse n’avait manqué. Viens en lire une.'],
      ['15.7.10', 'e', 'Esdras, spécialiste de la loi, revient de Babylone à Jérusalem.', 'Esdras a décidé dans son cœur d’étudier, puis de vivre ce qu’il lisait. Tout a commencé par cette décision.'],
      ['19.12.6', 's', 'David est entouré de gens qui mentent.', 'On entend tellement de paroles creuses. Celles-ci ont été éprouvées comme de l’argent pur.'],
      ['43.5.39', 'r', 'Jésus parle à des spécialistes des Écritures.', 'Toutes ces pages parlent de quelqu’un. Pendant ta lecture, cherche où tu vois Jésus.'],
    ]],
    proximite: ['', [
      ['23.55.6', 'd', 'Dieu invite tous ceux qui ont soif.', 'Dieu est proche en ce moment. Pas besoin d’attendre un meilleur jour pour le chercher.'],
      ['19.27.8', 'e', 'David dit sa confiance au milieu des dangers.', 'David a senti une invitation dans son cœur, et il a répondu oui. Peut-être que tu la sens aussi.'],
      ['5.4.29', 'p', 'Moïse parle d’un temps où le peuple sera loin de chez lui.', 'Même de loin, même après longtemps, celui qui cherche Dieu de tout son cœur le trouve.'],
      ['43.15.5', 'r', 'Jésus parle à ses amis la veille de sa mort.', 'Une branche ne fait pas d’effort pour vivre : elle reste attachée. Lire, c’est rester attaché à Jésus.'],
      ['19.84.10', 'e', 'Un chant de pèlerins qui aiment le temple.', 'Un seul jour avec Dieu, plus beau que mille ailleurs : voilà ce que chantaient les pèlerins. Offre-toi quelques minutes de ce jour-là.'],
      ['43.14.23', 'p', 'Jésus répond à une question de Jude, l’un des Douze.', 'Dieu ne passe pas seulement te voir : il vient habiter. Garder sa parole, c’est lui ouvrir la maison.'],
      ['19.105.4', 'd', 'Un chant qui raconte l’histoire d’Israël.', 'Chercher Dieu n’est pas un exploit d’un jour. C’est une habitude douce, à reprendre maintenant.'],
      ['19.119.10', 'e', 'Le psalmiste prie au début du psaume 119.', 'Cet homme cherchait de tout son cœur, et il demandait quand même de l’aide pour ne pas se perdre. Prie comme lui.'],
      ['58.4.16', 'r', 'L’auteur vient de dire que Jésus comprend nos faiblesses.', 'Tu peux t’approcher sans crainte, et sans avoir tout réussi. On t’attend avec de la grâce.'],
      ['19.119.151', 'r', 'Le psalmiste se sent menacé.', 'Trois mots suffisent parfois : tu es proche. Dis-les à Dieu, puis lis.'],
      ['42.10.39', 'e', 'Jésus est reçu dans la maison de Marthe et Marie.', 'Marie s’est assise aux pieds de Jésus, et elle a écouté. C’est exactement ce que tu fais en lisant.'],
    ]],
    esprit: ['', [
      ['45.8.26', 'r', 'Paul parle de la prière quand les mots manquent.', 'Quand tu ne sais pas quoi dire à Dieu, l’Esprit t’aide. Tu n’es jamais à court de mots avec lui.'],
      ['48.5.22', 's', 'Paul compare deux façons de vivre.', 'Un fruit pousse lentement, sans bruit. Lequel aimerais-tu voir grandir en toi cette semaine ?'],
      ['43.15.26', 'r', 'Jésus prépare ses disciples à son départ.', 'L’Esprit parle de Jésus. Demande-lui de te le montrer dans ta lecture.'],
      ['46.2.10', 'p', 'Paul parle d’une sagesse que personne n’avait devinée.', 'Celui qui connaît les profondeurs de Dieu est aussi celui qui t’aide à lire. Demande-lui de t’éclairer.'],
      ['46.3.16', 'r', 'Paul écrit à une église divisée.', 'Dieu n’habite pas loin. Paul dit même que son Esprit habite en ceux qui croient.'],
      ['48.4.6', 'r', 'Paul explique ce que change le fait d’être enfant de Dieu.', 'Un enfant dit papa sans réfléchir. L’Esprit t’apprend à parler à Dieu avec cette simplicité.'],
      ['38.4.6', 'p', 'Zorobabel doit rebâtir le temple avec très peu de moyens.', 'Ce qui compte n’est pas la force que tu as aujourd’hui. L’Esprit de Dieu sait travailler avec peu.'],
    ]],
    autres: ['Aimer ceux qui m’entourent', [
      ['43.13.34', 'e', 'Jésus vient de laver les pieds de ses disciples.', 'Aimer comme Jésus commence souvent par un geste tout simple. À qui penses-tu ?'],
      ['48.6.2', 'd', 'Paul écrit à des églises de Galatie traversées par des tensions.', 'Quelqu’un près de toi porte peut-être quelque chose de lourd. Envoie-lui un petit mot après ta lecture.'],
      ['49.4.32', 'd', 'Paul décrit une vie renouvelée.', 'La bonté est contagieuse. Choisis une personne, et commence par elle.'],
      ['62.4.7', 's', 'Jean écrit sur ce qu’il a compris de plus important.', 'L’amour ne vient pas de nous : on le reçoit, puis on le fait passer. Viens d’abord le recevoir ici.'],
      ['58.10.24', 'd', 'La lettre encourage des croyants qui se découragent.', 'On avance mieux quand on s’encourage. Partage un verset à quelqu’un aujourd’hui.'],
      ['40.5.16', 's', 'Jésus parle à ses disciples dans le Sermon sur la montagne.', 'Une lampe ne fait pas de bruit, elle éclaire. Remplis-la ici, puis va.'],
      ['51.3.13', 'd', 'Paul parle à des gens qui vivent et prient ensemble.', 'Pardonner n’est pas facile, et Paul le sait. Commence par le demander à Dieu, avec un seul prénom.'],
      ['40.5.9', 'p', 'Jésus commence le Sermon sur la montagne.', 'Faire la paix, c’est ressembler à son Père. Quelle petite paix peux-tu faire aujourd’hui ?'],
      ['20.15.1', 'd', 'Un proverbe sur la force des mots.', 'Avant la prochaine discussion difficile, garde cette phrase dans ta poche.'],
      ['43.1.41', 'e', 'André a passé l’après-midi avec Jésus.', 'André a trouvé quelque chose de si beau qu’il est allé chercher son frère. Avec qui partagerais-tu ta lecture ?'],
    ]],
    memoire: ['', [
      ['51.3.16', 'd', 'Paul décrit la vie d’une église qui chante et qui s’encourage.', 'La Parole ne veut pas être une visiteuse. Fais-lui une place : un verset, répété trois fois.'],
      ['42.2.19', 'e', 'Les bergers viennent de raconter ce qu’ils ont vu la nuit de Noël.', 'Marie n’a pas tout compris sur le moment. Elle a gardé ces choses, et elle y revenait. Fais comme elle.'],
      ['20.7.3', 'd', 'Un père veut que ses conseils restent près de son fils.', 'Ce qu’on aime, on le garde sous la main. Quel verset vas-tu garder aujourd’hui ?'],
      ['19.119.16', 's', 'La fin d’une strophe sur la parole gardée dans le cœur.', 'On retient bien ce qu’on aime. Choisis un verset qui te plaît, pas un verset compliqué.'],
      ['24.31.33', 'p', 'Dieu annonce une alliance nouvelle.', 'Dieu lui-même écrit dans les cœurs. Toi, tu relis, et la mémoire suit doucement.'],
      ['43.15.7', 'r', 'Jésus vient de parler de la vigne et des sarments.', 'Ses paroles peuvent demeurer en toi, même quand ta Bible est fermée. Gardes-en une aujourd’hui.'],
      ['19.77.11', 'e', 'Asaph passe des nuits difficiles et repense au passé.', 'Dans la nuit, Asaph s’est souvenu, et cela l’a relevé. Ce que tu retiens aujourd’hui servira un autre jour.'],
      ['19.119.93', 's', 'Le psalmiste raconte ce que la Parole a fait pour lui.', 'On n’oublie pas des paroles qui nous ont redonné vie. Lesquelles t’ont fait du bien ?'],
    ]],
    connaissance: ['', [
      ['43.14.9', 'r', 'Philippe demande à Jésus de lui montrer le Père.', 'Tu veux savoir comment est Dieu ? Regarde Jésus : ses gestes, ses mots, ses larmes.'],
      ['50.3.8', 'e', 'Paul avait une belle carrière religieuse, et il l’a laissée.', 'Paul avait tout pour lui, et il a trouvé mieux : connaître Jésus. Viens voir ce qu’il a vu.'],
      ['2.34.6', 's', 'Moïse a demandé à Dieu de lui montrer sa gloire.', 'Quand Dieu s’est présenté à Moïse, son premier mot a été la compassion. Voilà qui tu viens rencontrer.'],
      ['23.40.28', 's', 'Ésaïe parle à un peuple découragé.', 'Celui que tu cherches ne se fatigue jamais, même pas de toi. Lis ce qu’Ésaïe en dit.'],
      ['18.42.5', 'e', 'Après de longues souffrances et beaucoup de questions, Job parle enfin à Dieu.', 'Job connaissait Dieu par ce qu’on lui en disait. À la fin, il l’a rencontré. Lis pour toi-même.'],
      ['45.11.33', 's', 'Paul termine une réflexion longue et difficile.', 'Même Paul, après toutes ses explications, s’est arrêté pour s’émerveiller. On n’a jamais fini de découvrir Dieu.'],
    ]],
    confiance: ['', [
      ['19.62.8', 'd', 'David attend le secours de Dieu, dans le calme.', 'Vide ton sac devant Dieu, sans trier. Ensuite, lis, et laisse-le te répondre.'],
      ['23.26.4', 'p', 'Un chant pour les jours où Dieu relèvera son peuple.', 'Un rocher qui tient depuis des siècles peut bien porter ta journée.'],
      ['45.8.28', 'p', 'Paul parle de l’espérance au milieu des souffrances.', 'Tout n’est pas bon, mais Dieu sait tirer du bien de tout. C’est l’assurance de Paul, et il avait beaucoup traversé.'],
      ['19.20.7', 's', 'Une prière pour le roi avant la bataille.', 'Chacun s’appuie sur quelque chose. Et toi, sur quoi vas-tu t’appuyer aujourd’hui ?'],
      ['58.13.5', 'p', 'L’auteur parle d’argent et de soucis matériels.', 'Quand on a peur de manquer, une promesse demeure : Dieu ne lâche pas les siens.'],
      ['27.3.17', 'e', 'Trois jeunes hommes refusent d’adorer la statue du roi.', 'Trois amis, une fournaise, et une confiance tranquille. Leur histoire donne du courage.'],
      ['2.14.14', 'p', 'Le peuple est coincé entre la mer et l’armée d’Égypte.', 'Parfois, la chose la plus courageuse à faire, c’est de se taire et de regarder Dieu agir.'],
    ]],
    epreuve: ['', [
      ['60.5.10', 'p', 'La fin de la lettre de Pierre à des croyants éprouvés.', 'La souffrance a une fin, et Dieu s’occupe lui-même de te remettre debout.'],
      ['23.43.2', 'p', 'Dieu parle à Israël en exil.', 'Le texte ne dit pas que tu éviteras les eaux. Il dit que tu ne les traverseras pas sans Dieu.'],
      ['1.50.20', 'e', 'Joseph, vendu par ses frères, est devenu puissant en Égypte. Il leur parle.', 'Joseph a mis des années à voir le sens de son histoire. La tienne n’est pas finie non plus.'],
      ['47.4.8', 'e', 'Paul raconte ce qu’il vit pour l’Évangile.', 'Paul était pressé de tous côtés, et pourtant il tenait. Quelque chose de plus fort que lui le portait.'],
      ['19.23.3', 'r', 'David parle de Dieu comme de son berger.', 'Un berger connaît le chemin, même quand la brebis ne voit rien. Laisse-toi conduire ligne après ligne.'],
      ['45.8.18', 's', 'Paul parle de l’espérance de toute la création.', 'Paul ne minimise pas la douleur : il la pose à côté de quelque chose d’immense qui vient.'],
    ]],
    pratique: ['', [
      ['41.4.20', 's', 'Jésus explique la parabole du semeur.', 'Une seule graine peut donner cent fois plus. Quelle parole vas-tu semer dans ta journée ?'],
      ['41.12.30', 'd', 'Un spécialiste demande à Jésus quel est le plus grand commandement.', 'Si tu ne devais retenir qu’une phrase pour aujourd’hui, Jésus propose celle-ci.'],
      ['33.6.8', 'd', 'Le peuple se demande quels sacrifices offrir à Dieu.', 'Trois choses simples, à vivre dès aujourd’hui. Choisis celle qui te parle le plus.'],
      ['50.4.9', 'p', 'Paul termine sa lettre par des conseils pratiques.', 'Lis, puis essaie. C’est en marchant que la paix de Dieu nous accompagne.'],
      ['62.3.18', 'd', 'Jean écrit à ceux qu’il appelle ses petits enfants.', 'Choisis un geste, un seul, pour que ce que tu lis devienne vrai aujourd’hui.'],
      ['45.12.2', 's', 'Paul passe des grandes explications à la vie de tous les jours.', 'La Parole change d’abord notre façon de penser. Le reste suit, un jour après l’autre.'],
      ['42.10.37', 'e', 'Jésus vient de raconter l’histoire du bon Samaritain.', 'Jésus n’a pas demandé de tout savoir sur l’amour. Il a montré un homme qui s’arrête pour aider.'],
    ]],
  };
  // Façon d'argumenter des versets déjà présents dans mascotte.js, selon leur thème.
  const LEVIER = { proximite: 'r', perseverance: 'd', connaissance: 's', comprendre: 'p', memoire: 'd', foi: 'r', confiance: 'p', epreuve: 'p', pratique: 'd', esprit: 'r', lecture: 's', gout: 's', paix: 'p', temps: 'd', distraction: 'd', retour: 'p', soir: 'p', joie: 'd' };

  /** Toute la bibliothèque : { theme: [titre, [{ ref, theme, levier, contexte, parole }]] } */
  const THEMES = {};
  for (const t of new Set([...Object.keys(Mas.THEMES), ...Object.keys(VERSETS)])) {
    const a = Mas.THEMES[t], n = VERSETS[t], vus = new Set((n?.[1] || []).map(x => x[0]));
    THEMES[t] = [a?.[0] || n[0], [...(n?.[1] || []).map(([ref, l, contexte, parole]) => ({ ref, theme: t, levier: L[l], contexte, parole })),
      ...(a?.[1] || []).filter(x => !vus.has(x[0])).map(([ref, contexte]) => ({ ref, theme: t, levier: L[LEVIER[t]], contexte, parole: Mas.PAROLES[ref] }))]];
  }
  const PROPOSES = ['proximite', 'paix', 'fatigue', 'peur', 'tristesse', 'solitude', 'epreuve', 'valeur', 'decision', 'travail', 'autres', 'gout', 'perseverance', 'comprendre', 'foi', 'esprit', 'joie', 'soir'].filter(t => THEMES[t]);

  /* ---------- Petits outils ---------- */
  const numJour = d => Math.floor(Date.parse(d) / 864e5);
  const sansAccent = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');
  const pris = (l, k) => l[((k % l.length) + l.length) % l.length];
  // Un hasard qui donne toujours la même chose pour le même jour : la carte ne change pas à chaque ouverture.
  const hasard = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

  /* ---------- Observer : seulement ce qui est vraiment enregistré ---------- */
  /** @param S l'état de l'application ; j le jour regardé, sans nouvelle lecture d'ici là
      @param o { nbChap(l), nom(l), resume(chapitres) }
      @returns {{cle, themes, dire: {doux, direct, taquin}, note}[]} du plus parlant au plus général */
  function observer(S, j, o) {
    const f = [], lect = (S.lectures || []).map(x => ({ j: numJour(x.du || x.d), ch: x.ch || [] })).filter(x => x.j <= j);
    const lus = new Set(lect.map(x => x.j)), c = S.coeur || {}, dernier = lus.size ? Math.max(...lus) : null, premier = lus.size ? Math.min(...lus) : null;
    const compte = (a, b) => { let n = 0; for (let k = a; k <= b; k++) n += lus.has(k); return n; };
    const dit = (cle, themes, note, doux, direct, taquin) => f.push({ cle, themes, note, dire: { doux, direct, taquin } });

    if (c.sortie < j && c.sortie >= j - 2 && !(dernier >= c.sortie)) dit('sortie', { retour: 2, fatigue: 2, temps: 1 }, 'La dernière fois, ce n’était pas le bon moment pour lire. Je choisis des paroles qui rendent des forces.',
      'La dernière fois, ce n’était pas le bon moment, et ce n’est pas grave. On essaie tout doucement ?', 'La dernière fois, ça n’a pas pu se faire. Aujourd’hui est une page neuve.', 'La dernière fois, on s’est croisés sans se voir. Je t’ai gardé la meilleure branche.');

    const e = S.encours; // une lecture commencée
    if (e?.ch && !e.hist && e.i > 0 && e.i < e.ch.length && e.rdv !== 'essai') { const deja = o.resume(e.ch.slice(0, e.i)), reste = o.resume(e.ch.slice(e.i)); dit('inacheve', { perseverance: 2 }, `Tu as commencé ta lecture : il reste ${reste}.`,
      `Tu as déjà lu ${deja}. Il reste ${reste}, quand tu veux.`, `${deja}, c’est fait. Il reste ${reste} : on termine ?`, `${deja}, c’est lu ! ${reste} se demande si tu reviens.`); }

    // un livre presque terminé
    const parLivre = {}; for (const x of lect) for (const r of x.ch) { const [l, ch] = r.split('.').map(Number); (parLivre[l] = parLivre[l] || new Set()).add(ch); }
    const recents = [...new Set(lect.filter(x => x.j >= j - 14).sort((a, b) => b.j - a.j).flatMap(x => x.ch.map(r => +r.split('.')[0])))];
    const l = recents.find(l => { const n = o.nbChap(l), lu = parLivre[l].size; return n >= 4 && lu < n && n - lu <= 3; });
    if (l) { const k = o.nbChap(l) - parLivre[l].size, n = o.nom(l), ch = pl(k, 'chapitre'); dit('presque', { perseverance: 2, joie: 1 }, `Il te reste ${ch} pour finir ${n}.`,
      `Plus que ${ch}, et tu auras lu ${n} en entier. Quel beau chemin.`, `Encore ${ch}, et ${n} est terminé !`, `Plus que ${ch} avant la fin de ${n}. Je prépare les confettis.`); }

    // elle vient de reprendre après une pause
    if (dernier === j - 1 && lus.size > 1) { const avant = Math.max(...[...lus].filter(x => x < dernier)); if (dernier - avant > Mas.PAUSE) dit('reprise', { perseverance: 2, joie: 1 }, 'Tu viens de reprendre après une pause.',
      'Tu as repris hier, et ça m’a fait chaud au cœur. Un deuxième jour, tout simplement ?', 'Tu as repris hier : le plus dur est fait. On enchaîne !', 'Tu es là deux jours de suite ? Je sens que mes plumes repoussent.'); }

    // l'élan : jours de suite jusqu'à hier (ou aujourd'hui)
    let serie = 0; for (let k = lus.has(j) ? j : j - 1; lus.has(k); k--) serie++;
    if (serie >= 5) dit('elan', { gout: 1.5, joie: 1.5, connaissance: 1 }, `Tu lis depuis ${serie} jours de suite.`,
      `${serie} jours de suite avec la Parole. Cette habitude prend racine en toi.`, `${serie} jours de suite ! Tu tiens bon, continue.`, `${serie} jours de suite ! Même les coqs me demandent ton secret.`);

    // un jour de la semaine plus difficile : au moins trois manqués sur quatre, alors que les autres jours vont bien
    const ancien = premier !== null && j - premier;
    if (ancien >= 28 && compte(j - 28, j - 1) >= 14) { const manques = [7, 14, 21, 28].filter(k => !lus.has(j - k)).length, nom = JOURS[(j + 4) % 7]; if (manques >= 3) dit('jourfaible', { temps: 2, fatigue: 1.5 }, `Le ${nom}, tu lis moins souvent que le reste de la semaine.`,
      `Le ${nom} est souvent plus chargé pour toi. On fait tout petit aujourd’hui ?`, `Le ${nom} est ton jour le plus difficile. Et si on le gagnait aujourd’hui ?`, `Ah, le ${nom}… notre vieil ami compliqué. Cette fois, je viens avec toi.`); }

    // la semaine comparée à la précédente
    const a = compte(j - 7, j - 1), b = compte(j - 14, j - 8);
    if (ancien >= 14 && a > b && a >= 3 && a < 7) dit('progres', { perseverance: 1.5, joie: 1 }, `${pl(a, 'jour')} de lecture ces 7 derniers jours, contre ${b} la semaine d’avant.`,
      `Tu as lu ${pl(a, 'jour')} cette semaine, plus que la semaine d’avant. Ça grandit doucement.`, `${pl(a, 'jour')} cette semaine, contre ${b} avant : tu progresses !`, `${pl(a, 'jour')} cette semaine ! J’ai dû recompter sur mes plumes.`);
    else if (ancien >= 14 && a + b >= 2 && a + b <= 7 && dernier > j - 1 - Mas.PAUSE) dit('irregulier', { perseverance: 2.5, temps: 1, retour: .5 }, `${pl(a + b, 'jour')} avec la Parole en deux semaines : le rythme se cherche encore.`,
      `${pl(a + b, 'jour')} avec la Parole ces deux dernières semaines. Chacun a compté. On en ajoute un ?`, `${pl(a + b, 'jour')} en deux semaines. Aujourd’hui, on en gagne un de plus !`, `${pl(a + b, 'jour')} en deux semaines. J’ai de la place pour un de plus sous mon aile.`);

    // ce qu'elle a répondu après une lecture
    const apres = c.apres?.[0] >= j - 3 && c.apres[0] >= dernier ? c.apres[1] : '';
    if (apres === 'compris') dit('pascompris', { comprendre: 3 }, 'Tu m’as dit que tout n’était pas clair dans ta dernière lecture.',
      'La dernière fois, tout n’était pas clair. C’est normal, on avance à ton rythme.', 'La dernière fois, un passage t’a résisté. Aujourd’hui, cherche une seule idée claire.', 'La dernière fois, le texte jouait à cache-cache. On retourne le chercher ?');
    if (apres === 'concentration') dit('concentration', { distraction: 3 }, 'Tu m’as dit que tu avais eu du mal à te concentrer.',
      'La dernière fois, c’était dur de te concentrer. Pose le reste, respire, et lis lentement.', 'La dernière fois, tes pensées filaient. Aujourd’hui : une pause à chaque point.', 'La dernière fois, tes pensées avaient des ailes, elles aussi. On les invite à se poser ?');
    return f;
  }

  /* ---------- Comprendre ce que la personne lui a confié ---------- */
  // Des débuts de mots, sans accents ; « $ » : le mot entier. Reste dans l'application : jamais utilisé pour un rappel.
  const MOTS = {
    fatigue: 'fatigu,epuis,sommeil,dormir,insomni,burn,surmen', peur: 'peur,angoiss,anxi,stress,inquiet,panique,crain', tristesse: 'trist,deprim,pleur,chagrin,deuil,decede,mort$,perdu ma$,perdu mon$,malheureu,coeur brise',
    solitude: 'seul$,seule$,solitud,isole,sens abandonne,celibat,rejete', decision: 'choix,choisir,decision,decider,orientation,hesit,avenir', valeur: 'nul$,nulle$,inutile,incapable,confiance en moi,complexe$,complexes$,moche,estime de moi',
    travail: 'travail,boulot,emploi,chomage,patron$,collegue,etudes$,examen,bac$,universit,ecole$,concours,stage$', autres: 'famille,mari$,femme$,couple$,enfants$,ami$,amis$,amie$,copain,copine,parents$,pere$,mere$,frere,soeur,pardonner,conflit,dispute,colere',
    comprendre: 'comprendre,comprends pas,complique,difficile a lire', temps: 'le temps$,de temps$,horaire,tres charge,occupe$,occupee$,planning', distraction: 'telephone,ecran,reseaux,tiktok,instagram,youtube,distrai,concentr,jeux video', perseverance: 'regulier,regularite,constan,disciplin,habitude,j abandonne',
    gout: 'ennui$,ennuy,envie de lire,aime pas lire,aime pas trop lire,motivation,flemme', epreuve: 'epreuve,malad,souffr,dur$,dure$,hopital,douleur,problemes,dettes', foi: 'doute$,doutes$,ma foi$,du mal a croire', esprit: 'saint esprit', proximite: 'loin de dieu,proche de dieu,rapprocher de dieu,prier$,priere', retour: 'recommenc,reprendre,rechut,peche$,peches$,culpab',
  };
  const RACINES = Object.entries(MOTS).map(([t, s]) => [t, s.split(',').map(m => ' ' + m.replace('$', ' '))]);
  function comprendre(texte) {
    const x = ' ' + sansAccent(texte).replace(/[^a-z0-9]+/g, ' ') + ' ', r = {};
    for (const [t, l] of RACINES) { const n = l.filter(m => x.includes(m)).length; if (n) r[t] = Math.min(n, 2); }
    return r;
  }
  /** Des mots qui demandent une vraie personne, pas une colombe. */
  const detresse = texte => /suicid|\b(me|m) (tuer|supprimer)\b|\ben finir( avec (la|ma) vie| *$| (?!avec|de|d ))|\b(veux|voudrais|envie de|prefere|prefererais) (mourir|disparaitre|crever)\b|plus envie de vivre|(veux|envie de) plus vivre|me faire du mal|automutil|scarif/.test(sansAccent(texte).replace(/[^a-z0-9]+/g, ' '));

  /* ---------- Apprendre : quels arguments sont suivis d'une lecture ? ---------- */
  /** @returns {Object<string, {n, oui, poids}>} poids : 1 en moyenne, entre 0,5 et 1,6 environ. On ne croit pas une façon de parler sur un seul jour. */
  function apprendre(coeur, lus, j) {
    const r = Object.fromEntries(Object.keys(LEVIERS).map(l => [l, { n: 0, oui: 0 }])); let n = 0, oui = 0;
    for (const [d, , l] of coeur?.essais || []) { if (!r[l] || d === j && !lus.has(d)) continue; const ok = lus.has(d); r[l].n++; n++; if (ok) { r[l].oui++; oui++; } } // la journée en cours n'est pas finie
    const base = (oui + 2) / (n + 4);
    for (const x of Object.values(r)) x.poids = ((x.oui + 4 * base) / (x.n + 4)) / base;
    return r;
  }

  /* ---------- Choisir ---------- */
  const REPOS = 45; // jours avant de redonner le même verset
  const DEPART = ['jour', 'premiere', 'retour', 'invite', 'bientot', 'maintenant'];
  const ANNONCES = ['Voici une phrase que tu vas lire aujourd’hui, dans {chap}. Sauras-tu la repérer ?', 'Avant de commencer, écoute ceci. Tu le retrouveras dans {chap}.', 'J’ai jeté un œil à ta lecture du jour. Cette phrase t’attend, dans {chap}.', 'Une phrase de {chap} m’a arrêtée en plein vol. Que se passe-t-il autour ? Va voir.'];

  /** De quoi la personne a besoin : { theme: poids }. o.rappel : rien d'intime, le message peut s'afficher devant quelqu'un. */
  function besoins(p, c, quoi, o = {}) {
    const b = {}, plus = (t, x) => { if (THEMES[t]) b[t] = (b[t] || 0) + x; };
    if (quoi === 'soir') { plus('soir', 4); if (o.rappel) return b; }
    else if (['lu', 'livre', 'parcours', 'serie', 'fini'].includes(quoi)) { plus('joie', 3); plus('pratique', 2); return b; }
    else {
      plus('lecture', 1); plus('gout', .5); if (quoi === 'retour' || quoi === 'invite') plus('retour', 6); if (quoi === 'premiere') plus('lecture', 2);
      for (const k of p?.but || []) if (Mas.MOTIFS[k]) { const ts = Mas.MOTIFS[k][1].split(' '); for (const t of ts) plus(t, 2 / ts.length); }
      for (const k of p?.frein || []) if (Mas.FREINS[k]) plus(Mas.FREINS[k][1], 2.5);
      for (const f of c.faits || []) for (const [t, x] of Object.entries(f.themes)) plus(t, x);
    }
    if (o.rappel) return b;
    const confie = `${p?.autre || ''} . ${p?.mots || ''}`, x = quoi === 'soir' ? .4 : 1;
    if (detresse(confie)) return { proximite: 2, solitude: 2, tristesse: 2, valeur: 2 };
    for (const [t, n] of Object.entries(comprendre(confie))) plus(t, 2 * n * x);
    for (const [t, d] of Object.entries(o.coeur?.aide || {})) if (c.jour - d <= 7) plus(t, 2 * x); // ce qu'elle a demandé ces derniers jours sur la page de Rhema
    return b;
  }

  /** Le verset du moment : le besoin le plus fort a le plus de chances, sans être toujours le seul. */
  function choisir(p, c, quoi, o = {}) {
    const b = besoins(p, c, quoi, o), coeur = o.coeur || {}, lev = apprendre(coeur, o.lus || new Set(), c.jour), livres = new Set((c.chs || []).map(r => +r.split('.')[0]));
    const grave = !o.rappel && detresse(`${p?.autre || ''} . ${p?.mots || ''}`);
    let l = Object.entries(b).flatMap(([t, x]) => THEMES[t][1].map(f => ({ ...f, poids: x / Math.sqrt(THEMES[t][1].length) })));
    if (grave) l = l.filter(f => f.levier === 'relation' || f.levier === 'promesse');
    else if (DEPART.includes(quoi)) for (const r of c.chs || []) { // une phrase de la lecture du jour, choisie d'avance pour chaque chapitre
      const [li, ch] = r.split('.').map(Number), v = o.cles?.[li]?.[ch - 1];
      if (v) l.push({ ref: `${li}.${ch}.${v}`, theme: 'jour', levier: 'curiosite', contexte: 'Dans ta lecture du jour.', parole: pris(ANNONCES, c.jour).replace('{chap}', o.titre ? o.titre(r) : `le chapitre ${ch}`), poids: 1.6 / c.chs.length });
    }
    const neufs = l.filter(f => !(c.jour - coeur.vus?.[f.ref] < REPOS) && !o.pris?.has(f.ref)); if (neufs.length) l = neufs;
    else { const autres = l.filter(f => !o.pris?.has(f.ref)); if (autres.length) l = autres; }
    let choix, mieux = -1;
    for (const f of l) { const w = f.poids * lev[f.levier].poids * (f.levier !== 'curiosite' && livres.has(+f.ref.split('.')[0]) ? 1.4 : 1), s = Math.pow(hasard(`${c.jour}|${quoi}|${f.ref}|${f.theme}`), 1 / w); if (s > mieux) { mieux = s; choix = f; } }
    return choix;
  }

  /** Pourquoi ce verset : dit en clair sur la page « Rhema et moi ». */
  function pourquoi(p, c, f, o = {}) {
    if (!f) return '';
    if (!o.rappel && detresse(`${p?.autre || ''} . ${p?.mots || ''}`)) return 'J’ai pensé à ce que tu m’as confié.';
    if (f.levier === 'curiosite') return 'Cette phrase vient des chapitres que tu vas lire.';
    const fait = (c.faits || []).find(x => x.themes[f.theme]), frein = (p?.frein || []).find(k => Mas.FREINS[k]?.[1] === f.theme), but = (p?.but || []).find(k => Mas.MOTIFS[k]?.[1].split(' ').includes(f.theme));
    if (f.theme === 'retour' && c.sans >= Mas.PAUSE) return 'Tu reviens après quelques jours : j’ai cherché une parole pour recommencer.';
    if (frein) return `Tu m’as parlé de ce qui te freine : « ${Mas.FREINS[frein][0]} ».`;
    if (comprendre(`${p?.autre || ''} . ${p?.mots || ''}`)[f.theme]) return 'J’ai pensé à ce que tu m’as confié.';
    if (c.jour - o.coeur?.aide?.[f.theme] <= 7) return `Tu as cherché de l’aide ces jours-ci : « ${THEMES[f.theme][0]} ».`;
    if (fait) return fait.note;
    if (but) return `Tu m’as dit ce qui te motive : « ${Mas.MOTIFS[but][0]} ».`;
    return { soir: 'C’est le soir : j’ai cherché une parole paisible.', joie: 'Ta lecture est faite : c’est le moment de dire merci.', pratique: 'Ta lecture est faite : il reste à la vivre.' }[f.theme] || 'J’ai cherché ce qui donne envie d’ouvrir la Bible.';
  }

  /* ---------- Parler ---------- */
  const TAIRE = 4; // jours avant de redire la même remarque
  const tonDe = (p, k) => !p?.ton || p.ton === 'melange' ? pris(['doux', 'direct', 'taquin'], k) : p.ton;
  /** Le message complet. o : { coeur, lus, cles, titre(chapitre), rappel, pris: Set des versets déjà donnés, garde: le choix déjà fait aujourd'hui } */
  function message(p, c, quoi = Mas.situation(p, c), o = {}) {
    const intime = o.rappel ? {} : comprendre(`${p?.autre || ''} . ${p?.mots || ''}`), doux = !o.rappel && (detresse(`${p?.autre || ''} . ${p?.mots || ''}`) || intime.tristesse);
    const q = doux ? { ...p, ton: 'doux' } : p, m = Mas.message(q, c, quoi);
    if (!m.ref) return m;
    const f = o.garde ? retrouver(o.garde.ref, o.garde.theme, c, o) || choisir(q, c, quoi, o) : choisir(q, c, quoi, o);
    // une remarque vraie sur son chemin remplace la phrase de motivation, sans se répéter chaque jour
    if (['jour', 'bientot', 'maintenant'].includes(quoi)) {
      const dit = o.coeur?.dit || {}, fait = (c.faits || []).find(x => !o.rappel && dit[x.cle] === c.jour || !(c.jour - dit[x.cle] < TAIRE) && !o.tus?.has(x.cle));
      if (fait) { m.texte = quoi === 'jour' ? (c.nom ? `${pris(['Coucou', 'Bonjour', 'Contente de te voir'], c.jour)}, ${c.nom} ! ` : '') + fait.dire[tonDe(q, c.jour)] : `${Mas.phrase(quoi, q, c)} ${fait.dire[tonDe(q, c.jour)]}`; m.fait = fait.cle; }
    }
    return { ...m, ...f, pourquoi: pourquoi(q, c, f, o) };
  }
  function retrouver(ref, theme, c, o) {
    if (theme !== 'jour') return THEMES[theme]?.[1].find(f => f.ref === ref);
    const ch = ref.replace(/\.\d+$/, ''); if (!(c.chs || []).includes(ch)) return null;
    return { ref, theme, levier: 'curiosite', contexte: 'Dans ta lecture du jour.', parole: pris(ANNONCES, c.jour).replace('{chap}', o.titre ? o.titre(ch) : 'ta lecture') };
  }
  /** Un verset sur un thème demandé, l'un après l'autre. */
  const pour = (theme, k) => pris(THEMES[theme][1], k);

  /* ---------- Se souvenir ---------- */
  /** Note qu'un verset a été donné. Une même façon de parler ne compte qu'une fois par jour. */
  function retenir(coeur, j, m) {
    if (!m?.ref) return coeur;
    coeur.vus = { ...coeur.vus, [m.ref]: j }; for (const r in coeur.vus) if (j - coeur.vus[r] > 2 * REPOS) delete coeur.vus[r];
    if (m.levier && !(coeur.essais || []).some(x => x[0] === j && x[2] === m.levier)) coeur.essais = [...(coeur.essais || []), [j, m.ref, m.levier]].slice(-90);
    if (m.fait) coeur.dit = { ...coeur.dit, [m.fait]: j };
    return coeur;
  }
  /** Les rappels dont l'heure est passée ont été montrés : ils deviennent des souvenirs. */
  function passer(coeur, t) {
    for (const [quand, j, ref, levier, fait] of coeur.prevus || []) if (quand <= t) retenir(coeur, j, { ref, levier, fait });
    coeur.prevus = (coeur.prevus || []).filter(x => x[0] > t); return coeur;
  }

  /** Ce qu'elle remarque, en phrases simples, pour la page « Rhema et moi ». */
  function remarques(faits, coeur, lus, j) {
    const r = faits.map(f => f.note), lev = Object.entries(apprendre(coeur, lus, j)).filter(([, x]) => x.n >= 4 && x.oui >= 3 && x.poids > 1.05).sort((a, b) => b[1].poids - a[1].poids)[0];
    if (lev) r.push(`Tu lis plus souvent quand je te parle avec ${LEVIERS[lev[0]]}. Je le ferai davantage.`);
    return r;
  }

  return { VERSETS, THEMES, LEVIERS, DEPART, PROPOSES, ANNONCES, REPOS, numJour, observer, comprendre, detresse, apprendre, besoins, choisir, message, pour, retenir, passer, remarques };
})();
if (typeof module !== 'undefined') module.exports = Coeur;
