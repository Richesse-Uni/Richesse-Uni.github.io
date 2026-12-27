/* Chercher des versets sur une situation : la peur, la honte, le mariage, la pureté… et les grandes histoires de la Bible.
   Les sujets écrits ici s'ajoutent aux thèmes de coeur.js. Eux ne servent jamais au message du jour ni aux rappels : ce que la personne cherche reste entre elle et cette page.
   NOUVEAUX : { cle: [titre, ce que Rhema dit en premier, [[référence, contexte, dans les mots de Rhema]]] } */
'use strict';
const Sujets = (() => {
  const C = typeof Coeur !== 'undefined' ? Coeur : require('./coeur.js');

  const NOUVEAUX = {
    honte: ['La honte', 'La honte pousse à se cacher. Dieu, lui, vient te chercher, et il relève ton visage.', [
      ['19.34.5', 'David remercie Dieu, après avoir été délivré d’un danger.', 'Lève les yeux vers lui. Un visage tourné vers Dieu retrouve sa lumière.'],
      ['43.8.11', 'Des hommes ont amené devant Jésus une femme prise en faute. Ils sont tous repartis.', 'Jésus n’a pas humilié cette femme. Il l’a relevée, puis il lui a ouvert un autre chemin.'],
      ['23.54.4', 'Dieu parle à son peuple abattu comme à une femme délaissée.', 'Ce qui te fait rougir en y repensant n’aura pas le dernier mot. Un jour, tu y penseras sans baisser la tête.'],
      ['45.10.11', 'Paul cite le prophète Ésaïe.', 'Tu peux miser toute ta vie sur Jésus : cette confiance-là, tu ne la regretteras pas.'],
      ['58.12.2', 'La lettre aux Hébreux encourage des croyants fatigués.', 'Jésus a connu les moqueries et le mépris, en public. Il sait ce que tu ressens, et il a traversé.'],
      ['23.61.7', 'Une promesse à un peuple humilié par l’exil.', 'Là où il y avait l’humiliation, Dieu promet une joie qui dure. Et il donne double part.'],
      ['36.3.19', 'Le prophète annonce que Dieu rassemblera les siens.', 'Dieu s’occupe d’abord de ceux qu’on a mis à l’écart. Il les remet debout, devant tout le monde.'],
    ]],
    pardon: ['Le pardon de Dieu', 'Tu peux tout lui dire : il sait déjà, et il t’écoute. Voici ce que la Bible dit de son pardon.', [
      ['62.1.9', 'Jean écrit à des croyants qui tombent encore.', 'Dis-lui les choses comme elles sont. Il pardonne vraiment, et il nettoie ce qui reste.'],
      ['19.103.12', 'David compte les bienfaits de Dieu.', 'Marche vers l’est toute ta vie : tu n’arriveras jamais à l’ouest. Dieu met cette distance entre ta faute et toi.'],
      ['23.1.18', 'Dieu parle à un peuple qui s’est beaucoup éloigné.', 'Même la tache qui te semble impossible à enlever, Dieu sait la rendre blanche comme la neige.'],
      ['33.7.19', 'Les derniers mots du livre de Michée.', 'Tes fautes confiées à Dieu sont au fond de la mer. Pas besoin d’aller les repêcher.'],
      ['45.8.1', 'Paul vient de raconter ses propres luttes.', 'En Jésus, le verdict est déjà tombé : pas de condamnation. Tu peux respirer.'],
      ['20.28.13', 'Un proverbe attribué à Salomon.', 'Cacher fatigue. Avouer et changer de route, c’est là que la bonté de Dieu t’attend.'],
      ['19.51.10', 'David prie après sa faute avec Bath-Schéba.', 'David n’a pas seulement demandé d’être excusé. Il a demandé un cœur neuf. Cette prière peut être la tienne.'],
      ['42.15.20', 'La parabole du fils parti loin de la maison.', 'Le fils avait préparé ses excuses. Son père, lui, courait déjà vers lui.'],
    ]],
    force: ['Être fort en Christ', 'Être fort en Christ, ce n’est pas ne jamais trembler. C’est s’appuyer sur quelqu’un de plus fort que toi.', [
      ['49.6.10', 'La fin de la lettre aux Éphésiens, juste avant les armes de Dieu.', 'La force que Paul propose n’est pas à fabriquer. Elle est à recevoir, dans le Seigneur.'],
      ['50.4.13', 'Paul est en prison. Il parle de vivre avec beaucoup ou avec peu.', 'Paul écrit cela en prison. Sa force ne venait pas de sa situation, mais de Christ.'],
      ['47.12.9', 'Paul a demandé trois fois d’être délivré d’une souffrance.', 'Ta faiblesse n’est pas un obstacle pour Christ. C’est souvent là qu’il montre ce qu’il sait faire.'],
      ['6.1.9', 'Moïse est mort. Josué doit conduire tout le peuple à sa place.', 'Josué devait avancer sans Moïse. Dieu ne lui a pas promis que ce serait facile : il lui a promis sa présence.'],
      ['23.41.10', 'Dieu rassure son peuple, loin de chez lui.', 'Écoute les verbes : je te fortifie, je te secours, je te soutiens. Tu n’as pas à tout porter.'],
      ['49.3.16', 'La prière de Paul pour les croyants d’Éphèse.', 'La vraie force commence à l’intérieur, là où personne ne regarde. C’est l’Esprit qui la fait grandir.'],
      ['19.28.7', 'David prie pendant une épreuve.', 'Une force pour avancer, un bouclier pour te garder : David avait trouvé les deux au même endroit.'],
      ['55.2.1', 'La dernière lettre de Paul, à Timothée, son fils dans la foi.', 'Timothée était plutôt timide. Paul ne lui dit pas de faire semblant : il l’envoie puiser dans la grâce.'],
    ]],
    masturbation: ['La masturbation', 'La Bible n’emploie pas ce mot, mais elle parle du désir, de l’impureté et de ce que l’on fait de son corps. Une chute n’est pas la fin : relève-toi, et avance avec Dieu.', [
      ['52.4.4', 'Paul explique aux Thessaloniciens comment vivre pour plaire à Dieu.', 'Ton corps, c’est toi qui le tiens, pas lui qui te tient. Cela s’apprend, et Dieu t’accompagne.'],
      ['52.4.5', 'La suite de la même phrase de Paul, sur le corps et le désir.', 'Paul nomme le problème : une passion qui commande. Quand on connaît Dieu, elle n’a plus à décider.'],
      ['46.6.18', 'Paul répond à ceux qui disaient que le corps ne compte pas.', 'Paul ne dit pas de discuter avec cette envie. Il dit de fuir : pose le téléphone, sors, change de pièce.'],
      ['46.6.19', 'Paul écrit à Corinthe, une ville où tout semblait permis.', 'Ton corps n’est pas un jouet. C’est un lieu où l’Esprit de Dieu habite.'],
      ['46.6.20', 'Paul vient de dire que le corps est un temple.', 'Tu as coûté très cher. Ton corps aussi peut dire merci à Dieu.'],
      ['45.13.14', 'Paul appelle à vivre en plein jour.', 'N’organise pas le terrain de la chute. Prépare plutôt ta soirée avec Jésus.'],
      ['51.3.5', 'Paul parle de la vie nouvelle avec Christ.', 'Un mauvais désir ne se négocie pas, et ne se nourrit pas. On le laisse mourir de faim.'],
      ['48.5.24', 'Paul vient de décrire le fruit de l’Esprit.', 'Tu appartiens à Jésus. Ces désirs ont été cloués à la croix, ils n’ont plus le dernier mot.'],
      ['60.2.11', 'Pierre écrit à des croyants qui vivent loin de chez eux.', 'Ce plaisir promet la paix, mais il fait la guerre à ton âme. Pierre te demande de la protéger.'],
      ['45.6.13', 'Paul parle du baptême et de la vie nouvelle.', 'Tes mains, tes yeux, ton corps : tu peux les donner à Dieu, un par un, dans une courte prière.'],
      ['55.2.22', 'Paul conseille Timothée, un jeune responsable.', 'Fuir, oui, mais aussi courir vers quelque chose, avec d’autres croyants. En parler à quelqu’un aide beaucoup.'],
      ['62.1.9', 'Jean écrit à des croyants qui tombent encore.', 'Si tu es tombé, ne reste pas par terre. Dis-le à Dieu : il pardonne, et il nettoie.'],
    ]],
    pornographie: ['La pornographie', 'Tout commence par les yeux. Voici ce que la Bible dit du regard, et comment le garder.', [
      ['40.5.28', 'Jésus va plus loin que les gestes : il parle du cœur.', 'Jésus regarde là où tout commence : le regard et le désir. C’est là aussi qu’il peut guérir.'],
      ['18.31.1', 'Job défend sa façon de vivre.', 'Job avait décidé d’avance ce que ses yeux ne suivraient pas. Une décision prise le matin aide le soir.'],
      ['19.101.3', 'David promet de vivre avec droiture dans sa maison.', 'Ce verset pourrait être collé sur un écran. Que laisses-tu passer devant tes yeux ?'],
      ['19.119.37', 'Le plus long des Psaumes, tout entier sur la Parole de Dieu.', 'Une prière courte, à dire au moment où l’image apparaît : détourne mes yeux.'],
      ['40.5.29', 'Jésus emploie une image très forte. Il ne demande pas de se blesser.', 'Jésus parle de couper ce qui fait tomber : une application, un compte, un téléphone dans la chambre.'],
      ['40.6.22', 'Jésus parle de l’œil comme d’une lampe.', 'Ce que tu regardes éclaire ou assombrit tout le reste. Choisis ta lumière.'],
      ['62.2.16', 'Jean compare ce qui vient de Dieu et ce qui passe.', 'La convoitise des yeux promet beaucoup et ne donne rien. Elle ne vient pas du Père.'],
      ['50.4.8', 'Paul donne une liste de belles choses à penser.', 'On ne vide pas sa tête, on la remplit autrement. Voici de quoi la remplir.'],
      ['19.119.11', 'Le Psaume parle de garder la Parole en soi.', 'Un verset appris par cœur est là quand l’envie arrive, même la nuit, même sans réseau.'],
      ['46.6.18', 'Paul répond à ceux qui disaient que le corps ne compte pas.', 'Fuir n’est pas une faiblesse. C’est fermer la page avant qu’elle ne t’attrape.'],
    ]],
    purete: ['L’impureté sexuelle', 'Dieu veut pour toi une vie propre et libre, dans ton corps comme dans ton cœur. Voici ce que dit la Bible.', [
      ['52.4.3', 'Paul explique aux Thessaloniciens comment vivre pour plaire à Dieu.', 'On cherche souvent la volonté de Dieu. Ici, elle est écrite en toutes lettres.'],
      ['52.4.7', 'La fin du passage de Paul sur la pureté.', 'Dieu ne t’appelle pas à te salir, il t’appelle à lui ressembler. C’est une invitation vers le haut.'],
      ['49.5.3', 'Paul compare la vie d’avant et la vie nouvelle.', 'Paul met la barre haut : même pas un peu, même pas pour rire. Il sait que cela commence petit.'],
      ['48.5.19', 'Paul oppose les œuvres de la chair et le fruit de l’Esprit.', 'Paul appelle les choses par leur nom. Lis aussi la suite : le fruit de l’Esprit est bien plus beau.'],
      ['46.6.13', 'Paul cite un dicton de Corinthe, puis il le corrige.', 'Ton corps est fait pour le Seigneur. Et le Seigneur veut du bien à ton corps.'],
      ['41.7.21', 'Jésus explique ce qui rend l’homme impur.', 'L’impureté part du cœur. C’est donc là que Jésus veut travailler, pas seulement sur les gestes.'],
      ['45.6.12', 'Paul parle du baptême et de la vie nouvelle.', 'Le désir se prend parfois pour un roi. Avec Jésus, il a perdu sa couronne.'],
      ['48.5.16', 'Paul explique la vie avec l’Esprit.', 'On ne chasse pas un désir en y pensant plus fort. On marche avec l’Esprit, et il prend la place.'],
      ['40.5.8', 'Les premiers mots de Jésus dans le sermon sur la montagne.', 'La pureté n’est pas une prison. Jésus en parle comme d’un bonheur : voir Dieu plus clairement.'],
      ['19.119.9', 'Le plus long des Psaumes, tout entier sur la Parole de Dieu.', 'Comment garder un chemin propre ? Un pas après l’autre, avec la Parole comme repère.'],
      ['46.6.11', 'Paul vient de citer une longue liste de péchés.', 'Regarde le verbe : vous étiez. Dieu lave vraiment, et il change une histoire.'],
      ['19.51.10', 'David prie après sa faute avec Bath-Schéba.', 'Après sa chute, David n’a pas fui Dieu. Il lui a demandé un cœur pur. Tu peux dire ces mots maintenant.'],
    ]],
    avantmariage: ['Le sexe avant le mariage', 'Dans la Bible, l’union des corps est un beau cadeau, gardé pour le mariage.', [
      ['1.2.24', 'Le tout premier couple de la Bible.', 'Regarde l’ordre : on quitte, on s’attache, puis on devient une seule chair.'],
      ['58.13.4', 'Les derniers conseils de la lettre aux Hébreux.', 'Attendre, c’est honorer ton mariage avant même qu’il commence.'],
      ['46.7.2', 'Paul répond aux questions des Corinthiens sur le couple.', 'Pour Paul, la place de l’intimité est claire : un homme et une femme, mariés.'],
      ['46.7.9', 'Paul parle à ceux qui ne sont pas mariés.', 'Paul ne se moque pas du désir. Il lui montre une maison : le mariage.'],
      ['52.4.3', 'Paul explique aux Thessaloniciens comment vivre pour plaire à Dieu.', 'Si l’autre t’aime vraiment, il ou elle peut respecter ce que Dieu te demande.'],
      ['46.6.18', 'Paul répond à ceux qui disaient que le corps ne compte pas.', 'Évite les moments où tu sais que tu vas craquer. Prévoir, c’est déjà fuir.'],
      ['22.8.4', 'La jeune femme du Cantique parle à ses amies.', 'L’amour a son heure. Le réveiller trop tôt peut l’abîmer.'],
      ['62.1.9', 'Jean écrit à des croyants qui tombent encore.', 'Et si c’est déjà arrivé ? Dieu pardonne, et tu peux choisir autrement dès aujourd’hui.'],
    ]],
    adultere: ['L’adultère', 'Dieu prend la fidélité très au sérieux, parce qu’il prend soin des personnes. Il y a aussi un chemin pour revenir.', [
      ['2.20.14', 'L’un des dix commandements.', 'Une phrase courte, pour protéger un couple, des enfants, et ton propre cœur.'],
      ['20.6.32', 'Un père met son fils en garde.', 'Le proverbe est direct : on croit gagner un plaisir, et on se perd soi-même.'],
      ['20.6.27', 'Le même père prend une image.', 'On ne joue pas avec le feu près de ses vêtements. Un message de trop peut suffire.'],
      ['40.5.28', 'Jésus va plus loin que les gestes : il parle du cœur.', 'L’adultère commence bien avant l’acte. Arrête-toi au premier regard, c’est plus facile.'],
      ['39.2.15', 'Malachie parle à des hommes qui trahissaient leur femme.', 'Prends garde en ton esprit : la fidélité se garde de l’intérieur, chaque jour.'],
      ['20.5.18', 'Un père conseille son fils.', 'La meilleure protection, c’est la joie dans ton propre couple. Prends-en soin aujourd’hui.'],
      ['1.39.9', 'La femme de Potiphar insiste chaque jour auprès de Joseph.', 'Joseph était loin de chez lui, et personne ne l’aurait su. Il a pensé à Dieu, et il a dit non.'],
      ['10.12.13', 'Le prophète Nathan vient de mettre David face à son adultère.', 'David n’a pas cherché d’excuse. Il a dit la vérité, et le pardon est arrivé dans la même phrase.'],
      ['43.8.11', 'Des hommes ont amené devant Jésus une femme surprise en adultère.', 'Jésus ne dit pas que ce n’est rien. Il dit : je ne te condamne pas, et change de route.'],
    ]],
    tentation: ['La tentation', 'Être tenté n’est pas encore tomber. Jésus lui-même a été tenté, et il connaît la sortie.', [
      ['46.10.13', 'Paul rappelle les erreurs du peuple dans le désert.', 'Il y a toujours une porte de sortie, même petite. Cherche-la tôt, avant que la pièce soit sombre.'],
      ['59.4.7', 'Jacques écrit à des croyants tiraillés.', 'D’abord se rapprocher de Dieu, ensuite dire non. Dans cet ordre, l’ennemi recule.'],
      ['40.26.41', 'Jésus prie à Gethsémané. Ses amis s’endorment.', 'Jésus connaît tes bonnes intentions, et ta fatigue aussi. Veille, prie, et ne reste pas sans appui.'],
      ['58.4.15', 'La lettre aux Hébreux présente Jésus comme notre prêtre.', 'Tu parles à quelqu’un qui comprend. Il a été tenté comme toi, et il a tenu.'],
      ['58.2.18', 'La lettre explique pourquoi Jésus est devenu homme.', 'Celui qui est passé par là peut vraiment aider. Appelle-le pendant, pas seulement après.'],
      ['59.1.14', 'Jacques explique comment naît la tentation.', 'Repère ce qui sert d’appât : une heure, un lieu, un écran, une humeur. Le connaître, c’est déjà se protéger.'],
      ['40.4.4', 'Jésus a faim, dans le désert. Le diable lui parle.', 'Pour répondre, Jésus n’a pas improvisé : il a cité un verset. Apprends-en un pour ces moments-là.'],
      ['59.1.12', 'Jacques encourage ceux qui tiennent bon.', 'Chaque petit non a du prix aux yeux de Dieu, même quand personne ne le voit.'],
    ]],
    dependance: ['Sortir d’une dépendance', 'Une chaîne peut se briser. Dieu t’aide, et il se sert aussi de personnes : un proche, un responsable, un médecin.', [
      ['43.8.36', 'Jésus parle à des gens qui se croyaient déjà libres.', 'La liberté que Jésus donne n’est pas une impression. Elle est réelle.'],
      ['46.6.12', 'Paul reprend une phrase à la mode à Corinthe.', 'Une bonne question à se poser : est-ce que je tiens cette chose, ou est-ce qu’elle me tient ?'],
      ['19.40.2', 'David raconte comment Dieu l’a sorti d’un trou.', 'David était dans la boue, et il ne pouvait pas en sortir seul. Dieu l’a tiré de là et lui a donné un sol ferme.'],
      ['48.5.1', 'Paul écrit à des croyants qui retournaient vers un vieux joug.', 'Tu as été rendu à la liberté pour y rester. Si tu retombes, relève-toi : ta place est dehors, pas dans la cage.'],
      ['45.6.14', 'Paul parle de la vie nouvelle.', 'Ce qui te dominait n’est plus ton maître. La grâce te donne une autre force que la volonté seule.'],
      ['19.107.14', 'Un Psaume qui raconte plusieurs délivrances.', 'Ils étaient dans le noir, attachés. Ils ont crié, et Dieu a rompu les liens. Il connaît ce travail.'],
      ['45.7.24', 'Paul raconte son combat intérieur. La réponse vient au verset suivant.', 'Même Paul a poussé ce cri. Continue ta lecture d’un verset : la réponse a un nom, Jésus-Christ.'],
      ['49.5.18', 'Paul donne des conseils pour la vie de tous les jours.', 'On ne laisse pas un vide derrière soi. Paul propose de remplacer l’ivresse par l’Esprit.'],
    ]],
    saintete: ['La sainteté', 'Être saint, c’est appartenir à Dieu, et lui ressembler un peu plus chaque jour. Il travaille en toi, et tu avances avec lui.', [
      ['60.1.15', 'Pierre écrit à des croyants dispersés.', 'Dieu t’appelle à lui ressembler dans tout : tes mots, ton travail, ton téléphone, tes amitiés.'],
      ['3.20.26', 'Dieu explique à Israël pourquoi il vit autrement.', 'Saint veut d’abord dire à part, pour quelqu’un. Derrière cet ordre, il y a une tendresse : sois à moi.'],
      ['45.12.1', 'Après onze chapitres sur la grâce, Paul passe à la pratique.', 'Dieu ne veut pas seulement tes dimanches. Ta journée entière peut devenir une offrande.'],
      ['52.5.23', 'La fin de la première lettre aux Thessaloniciens.', 'Relis qui fait le travail : c’est Dieu lui-même. Et il s’occupe de tout ton être.'],
      ['58.12.14', 'La lettre aux Hébreux encourage à tenir dans la course.', 'La paix avec les gens, la sainteté avec Dieu : les deux se cherchent ensemble, jour après jour.'],
      ['47.7.1', 'Paul vient de rappeler les promesses de Dieu.', 'On ne se purifie pas pour être aimé. On se purifie parce qu’on a déjà reçu des promesses.'],
      ['49.4.24', 'Paul compare la vie nouvelle à un vêtement.', 'Chaque matin, il y a un habit neuf à mettre. Dieu l’a taillé pour toi.'],
      ['50.1.6', 'Paul écrit de sa prison à ses amis de Philippes.', 'Tu es un chantier, et Dieu finit ses chantiers.'],
    ]],
    amour: ['L’amour de Dieu', 'S’il n’y avait qu’une chose à retenir de la Bible, ce serait celle-ci : tu es aimé. Écoute.', [
      ['43.3.16', 'Jésus parle de nuit avec Nicodème, un homme religieux.', 'Dieu a aimé, alors il a donné. Pas un objet : son Fils. Et cela te concerne.'],
      ['45.5.8', 'Paul montre la preuve de l’amour de Dieu.', 'Dieu n’a pas attendu que tu ailles mieux. Il t’a aimé au plus bas.'],
      ['62.4.10', 'Jean explique d’où vient l’amour.', 'L’amour n’a pas commencé avec toi, alors il ne dépend pas de tes bons jours.'],
      ['24.31.3', 'Dieu parle à un peuple qui a tout perdu.', 'Un amour éternel n’a pas de date de fin. Il était là avant toi, et il reste.'],
      ['45.8.35', 'Vers la fin d’un des plus beaux chapitres de Paul.', 'Paul fait la liste de tout ce qui pourrait te séparer de cet amour. Lis la suite : rien n’y arrive.'],
      ['36.3.17', 'Une promesse à Jérusalem.', 'Dieu ne te supporte pas du bout des lèvres. Tu le réjouis.'],
      ['48.2.20', 'Paul raconte ce qui a changé sa vie.', 'Remarque le petit mot : il m’a aimé. Paul le disait pour lui. Dis-le pour toi.'],
      ['62.4.19', 'Jean parle de l’amour entre croyants.', 'Aimer Dieu n’est pas un effort de départ. C’est une réponse.'],
    ]],
    mariage: ['Le mariage', 'Le mariage est une idée de Dieu. Il demande de l’amour, du pardon et du respect, des deux côtés. Mais personne n’a à subir des coups ou des menaces : dans ce cas, mets-toi à l’abri et demande de l’aide.', [
      ['1.2.24', 'Le tout premier couple de la Bible.', 'Quitter, s’attacher, devenir un : trois pas simples, et toute une vie pour les faire.'],
      ['49.5.25', 'Paul parle aux couples d’Éphèse.', 'Aimer comme Christ, c’est se donner, jamais dominer. La barre est haute, et elle est belle.'],
      ['49.5.33', 'Paul résume ses conseils aux couples.', 'De l’amour et du respect, chaque jour. Souvent, l’un fait grandir l’autre.'],
      ['21.4.12', 'L’Ecclésiaste parle de la force d’être ensemble.', 'À deux, on tient mieux. Avec Dieu dans la tresse, la corde devient solide.'],
      ['46.13.4', 'Paul décrit l’amour à une église divisée.', 'Remplace le mot charité par ton prénom, et relis. C’est un bon miroir pour un couple.'],
      ['58.13.4', 'Les derniers conseils de la lettre aux Hébreux.', 'La fidélité protège quelque chose de précieux. Dieu prend ton couple au sérieux.'],
      ['40.19.6', 'On interroge Jésus sur le divorce.', 'Pour Jésus, un couple n’est pas un simple contrat. Dieu lui-même a joint ces deux vies.'],
      ['60.3.7', 'Pierre s’adresse aux maris.', 'Pierre relie la prière et la façon de traiter sa femme. Honorer l’autre, c’est aussi honorer Dieu.'],
      ['22.8.7', 'Un poème d’amour entre un homme et une femme.', 'La Bible contient tout un chant d’amour. Un amour vrai ne s’achète pas, et il résiste aux tempêtes.'],
      ['51.3.14', 'Paul décrit la vie des croyants ensemble.', 'Les bonnes habitudes sont les vêtements, l’amour est la ceinture qui tient le tout.'],
    ]],
    celibat: ['Le célibat et l’attente', 'Ta vie n’est pas en pause. Dieu connaît ton désir, et il a déjà des choses à vivre avec toi aujourd’hui.', [
      ['19.37.4', 'David, âgé, donne ses conseils.', 'David commence par la joie en Dieu, pas par la liste des souhaits. Et ton désir, tu peux le lui dire.'],
      ['22.8.4', 'La jeune femme du Cantique parle à ses amies.', 'L’amour a son heure. Attendre n’est pas perdre du temps : c’est le protéger.'],
      ['20.4.23', 'Un père conseille son fils.', 'Ton cœur est une source. Choisis avec soin qui tu laisses y puiser.'],
      ['46.7.35', 'Paul, sans épouse, parle du mariage et du célibat.', 'Pour Paul, être célibataire n’est pas être incomplet. C’est aussi une façon d’être tout à Dieu.'],
      ['21.3.11', 'L’Ecclésiaste réfléchit au temps.', 'Tu ne vois qu’un morceau du tableau. Dieu, lui, sait rendre belle chaque saison.'],
      ['19.27.14', 'La fin d’un Psaume de confiance.', 'David se parle à lui-même : espère, tiens bon, espère encore. Tu peux te le redire ce soir.'],
      ['47.6.14', 'Paul demande aux Corinthiens de choisir leurs liens.', 'Deux personnes attelées avancent dans la même direction. Regarde où va l’autre avant de t’engager.'],
      ['40.6.33', 'Jésus parle à des gens inquiets pour demain.', 'Mets le royaume à la première place. Le reste trouve sa place après.'],
    ]],
    famille: ['La famille', 'Une famille, c’est beau, et parfois compliqué. La Bible en est pleine. Voici de quoi avancer.', [
      ['6.24.15', 'Josué, âgé, demande au peuple de choisir.', 'Josué n’a pas choisi pour la terre entière. Il a commencé par sa maison.'],
      ['49.6.4', 'Paul s’adresse aux pères.', 'Un enfant a besoin de repères, et de douceur aussi. Paul demande les deux.'],
      ['2.20.12', 'L’un des dix commandements.', 'Honorer, c’est donner du poids à quelqu’un : un appel, un merci, du temps.'],
      ['20.22.6', 'Un proverbe sur l’éducation.', 'Ce que tu sèmes dans un enfant travaille longtemps, même quand on ne voit rien pousser.'],
      ['19.127.3', 'Un chant des pèlerins, sur la maison et les enfants.', 'Les jours de fatigue, souviens-toi : un enfant est un cadeau confié, pas une charge.'],
      ['5.6.7', 'Moïse explique comment transmettre la foi.', 'Pas besoin d’un cours. À table, en route, au coucher : la foi passe dans les petites conversations.'],
      ['55.1.5', 'Paul se souvient de la famille de Timothée.', 'Une grand-mère, une mère, puis Timothée. Ta foi discrète peut porter du fruit plus loin que toi.'],
      ['19.68.5', 'David chante le Dieu qui prend soin des plus fragiles.', 'Si un père ou un proche manque dans ta vie, Dieu se présente lui-même pour toi.'],
      ['19.103.13', 'David compare Dieu à un père.', 'Même si ton père a eu des manques, Dieu est ce père qui comprend et qui se penche.'],
    ]],
    pardonner: ['Pardonner à quelqu’un', 'Pardonner ne veut pas dire que ce n’était pas grave, ni que tu doives rester en danger. C’est remettre la dette à Dieu, et retrouver ta liberté.', [
      ['49.4.32', 'Paul parle de la vie entre croyants.', 'Tu pardonnes avec ce que tu as reçu. La source, c’est le pardon que Dieu t’a donné.'],
      ['40.18.22', 'Pierre demande combien de fois il faut pardonner.', 'Pierre voulait un chiffre. Jésus lui a donné un chemin : on recommence, autant de fois qu’il faut.'],
      ['51.3.13', 'Paul écrit à l’église de Colosses.', 'Paul sait que tu as peut-être de vraies raisons de te plaindre. Il t’invite quand même à la liberté.'],
      ['1.50.20', 'Joseph parle à ses frères, qui l’avaient vendu.', 'Joseph n’a pas nié le mal. Il a vu que Dieu avait écrit une suite plus grande.'],
      ['42.23.34', 'Jésus est sur la croix.', 'Jésus a prié pour eux pendant qu’il souffrait. Commence peut-être par là : une courte prière.'],
      ['45.12.18', 'Paul parle de la paix avec tous.', 'Autant que cela dépend de toi : tu réponds de ta part, pas de celle de l’autre.'],
      ['45.12.21', 'La fin d’un chapitre sur la vengeance.', 'Rendre le mal, c’est le laisser gagner. Un geste de bien change la partie.'],
      ['41.11.25', 'Jésus parle de la prière et de la foi.', 'Quand tu pries, un nom te vient ? C’est peut-être le bon moment pour le lâcher dans les mains de Dieu.'],
    ]],
    colere: ['La colère', 'Se mettre en colère arrive à tout le monde. Ce qui compte, c’est ce que tu en fais maintenant. Respire, et écoute.', [
      ['49.4.26', 'Paul donne des conseils très concrets.', 'Paul n’interdit pas de ressentir la colère. Il lui met une limite : ne la laisse pas dormir avec toi.'],
      ['59.1.19', 'Jacques donne trois conseils en une phrase.', 'Deux oreilles rapides, une bouche lente. Essaie dans la prochaine conversation.'],
      ['20.15.1', 'Un proverbe sur la façon de répondre.', 'Une voix douce fait descendre la température. C’est toi qui tiens le bouton.'],
      ['20.16.32', 'Un proverbe sur la vraie force.', 'Garder son calme demande plus de force que gagner une bataille.'],
      ['19.37.8', 'David parle à ceux que l’injustice révolte.', 'La colère promet de te soulager, puis elle te prend beaucoup. Tu peux la poser.'],
      ['45.12.19', 'Paul parle de la vengeance.', 'Ce qui est injuste, Dieu le voit. Tu peux lui confier le dossier.'],
      ['20.19.11', 'Un proverbe sur la patience.', 'Laisser passer une offense n’est pas perdre. La Bible appelle cela une gloire.'],
    ]],
    jalousie: ['La jalousie', 'Se comparer vole la joie. Dieu a un chemin pour toi, et il n’est pas à côté de celui du voisin.', [
      ['20.14.30', 'Un proverbe sur le cœur et le corps.', 'L’envie ronge de l’intérieur. Un cœur en paix fait du bien jusque dans le corps.'],
      ['43.21.22', 'Pierre se demande ce qui arrivera à Jean.', 'Pierre regardait la route de Jean. Jésus l’a ramené à la sienne : toi, suis-moi.'],
      ['19.73.3', 'Asaph avoue qu’il enviait des gens sans Dieu.', 'Asaph l’a dit franchement à Dieu. Lis la suite du Psaume : son regard change.'],
      ['50.4.11', 'Paul écrit de sa prison.', 'Être content, cela s’apprend. Paul l’a appris, et tu peux t’y exercer aujourd’hui.'],
      ['48.6.4', 'Paul conseille les croyants de Galatie.', 'Compare-toi à toi-même, hier et aujourd’hui. C’est la seule comparaison utile.'],
      ['59.3.16', 'Jacques compare deux sortes de sagesse.', 'Là où la jalousie s’installe, tout se mélange. La nommer remet déjà un peu d’ordre.'],
      ['58.13.5', 'La fin de la lettre aux Hébreux.', 'Tu as déjà ce que rien ne remplace : quelqu’un qui a promis de ne jamais te laisser.'],
    ]],
    orgueil: ['L’orgueil et l’humilité', 'S’humilier, ce n’est pas se rabaisser. C’est laisser Dieu être grand, et respirer enfin.', [
      ['59.4.6', 'Jacques cite un proverbe.', 'La grâce coule vers le bas, comme l’eau. Descends un peu : c’est là qu’on la trouve.'],
      ['20.16.18', 'Un proverbe bien connu.', 'Ce proverbe est un panneau sur la route. Le lire à temps, c’est une chance.'],
      ['50.2.3', 'Paul va parler de l’humilité de Jésus.', 'Essaie aujourd’hui : dans une conversation, donne à l’autre la meilleure place.'],
      ['42.18.14', 'Deux hommes prient : l’un se vante, l’autre demande pitié.', 'Dieu a écouté celui qui n’avait rien à montrer. Tu peux venir comme lui.'],
      ['33.6.8', 'Le peuple demande à Michée ce qui plaît à Dieu.', 'Tout tient en trois gestes : être juste, aimer la bonté, marcher humblement avec Dieu.'],
      ['60.5.6', 'Pierre écrit à des croyants éprouvés.', 'Pas besoin de te pousser vers le haut. Dieu sait lever quelqu’un au bon moment.'],
      ['40.11.29', 'Jésus invite ceux qui sont fatigués.', 'Jésus dit de lui-même qu’il est doux et humble. Avec lui, tu n’as rien à prouver.'],
    ]],
    argent: ['L’argent', 'L’argent est un bon outil et un mauvais maître. Jésus en a beaucoup parlé, sans détour.', [
      ['40.6.21', 'Jésus parle des trésors sur la terre et dans le ciel.', 'Regarde où part ton argent : tu sauras où va ton cœur.'],
      ['40.6.24', 'Jésus parle de l’argent. Mamon, c’est la richesse devenue un dieu.', 'On peut se servir de l’argent. On ne peut pas servir l’argent et Dieu à la fois.'],
      ['50.4.19', 'Paul remercie une église généreuse.', 'Paul parle de tes besoins, pas de toutes tes envies. Et il sait à qui les confier.'],
      ['54.6.10', 'Paul met Timothée en garde.', 'Paul n’accuse pas l’argent, mais l’amour de l’argent. La racine est dans le cœur.'],
      ['42.12.15', 'Un homme veut que Jésus règle une histoire d’héritage.', 'Ta vie vaut plus que ce que tu possèdes. Jésus le dit au milieu d’une dispute d’héritage.'],
      ['47.9.7', 'Paul organise une collecte pour des croyants pauvres.', 'Donne ce que tu as décidé dans ton cœur, sans pression. C’est la joie que Dieu regarde.'],
      ['20.22.7', 'Un proverbe sur les dettes.', 'Une dette lie les mains. En parler à quelqu’un et faire un plan, c’est déjà desserrer le nœud.'],
      ['20.30.8', 'La prière d’Agur, un sage peu connu.', 'Ni trop, ni trop peu : juste le pain de ce jour. Une prière simple à reprendre.'],
    ]],
    paroles: ['Mes paroles', 'Une parole peut blesser ou guérir. Voici de quoi veiller sur la tienne : mensonge, critique, moquerie, silence aussi.', [
      ['49.4.29', 'Paul parle de la vie entre croyants.', 'Avant de parler, une question suffit : est-ce que ces mots vont faire du bien ?'],
      ['20.18.21', 'Un proverbe sur le pouvoir des mots.', 'Tes mots plantent quelque chose. Tu mangeras de ce fruit, alors choisis la graine.'],
      ['19.141.3', 'David prie le soir.', 'David savait que sa bouche allait plus vite que lui. Il a demandé un gardien pour la porte.'],
      ['20.12.18', 'Un proverbe sur deux façons de parler.', 'Quelqu’un près de toi attend peut-être un mot qui soigne. Tu peux le dire aujourd’hui.'],
      ['49.4.25', 'Paul décrit la vie nouvelle.', 'Dire la vérité, même petite, allège la vie. Nous dépendons les uns des autres.'],
      ['59.3.5', 'Jacques compare la langue à un feu.', 'Une étincelle suffit pour une forêt. Un message non envoyé peut éviter un incendie.'],
      ['51.4.6', 'Paul conseille les croyants de Colosses.', 'De la grâce, et une pincée de sel : gentil sans être fade, vrai sans être dur.'],
      ['19.19.14', 'La fin d’un Psaume sur la création et la Parole.', 'Une courte prière avant de parler, d’écrire ou de publier.'],
    ]],
    combat: ['Le combat spirituel', 'Il y a un combat, mais Jésus a déjà gagné. Tu ne te bats pas pour la victoire, tu te tiens dans la sienne.', [
      ['49.6.11', 'Paul décrit l’armure du croyant, sans doute devant des soldats.', 'Dieu ne t’envoie pas les mains vides. Il donne tout l’équipement, à toi de le mettre.'],
      ['49.6.12', 'Paul explique qui est le véritable adversaire.', 'La personne qui te blesse n’est pas ton véritable ennemi. Cela change la façon de prier.'],
      ['62.4.4', 'Jean met en garde contre de faux enseignements.', 'Celui qui vit en toi est plus grand. Commence par là, avant de regarder le problème.'],
      ['45.8.37', 'Paul vient de citer la faim, le danger et l’épée.', 'Pas vainqueur de justesse : plus que vainqueur. Et toujours par celui qui t’aime.'],
      ['47.10.4', 'Paul répond à ceux qui le critiquent.', 'La prière et la vérité semblent petites. Elles font pourtant tomber des forteresses.'],
      ['60.5.8', 'Pierre écrit à des croyants éprouvés.', 'Pierre s’était endormi à Gethsémané. Il sait de quoi il parle quand il dit : veille.'],
      ['43.16.33', 'Jésus parle à ses amis, la nuit de son arrestation.', 'Jésus n’a pas caché que ce serait dur. Mais il a dit la fin avant le début : il a vaincu.'],
      ['46.15.57', 'La fin du grand chapitre sur la résurrection.', 'La victoire se reçoit, comme un cadeau. Dis merci avant même d’en voir les effets.'],
    ]],
    priere: ['La prière', 'Prier, c’est parler à Dieu comme tu es, avec tes mots. Une phrase suffit pour commencer.', [
      ['40.6.6', 'Jésus apprend à prier à ses disciples.', 'Une porte fermée, et quelqu’un qui t’attend déjà. Pas besoin de public, ni de grands mots.'],
      ['40.6.9', 'Jésus donne un modèle de prière.', 'Quand les mots manquent, commence par le premier : Père.'],
      ['50.4.6', 'Paul écrit de sa prison.', 'Prends ce qui t’inquiète et change-le en demande. Puis ajoute un merci.'],
      ['45.8.26', 'Paul parle de notre faiblesse.', 'Même un soupir compte. Quand tu ne sais plus quoi dire, l’Esprit prie avec toi.'],
      ['40.7.7', 'Jésus encourage à demander.', 'Demande, cherche, frappe : Jésus t’invite à insister.'],
      ['19.145.18', 'David loue Dieu, qui est proche.', 'Dieu ne demande pas une belle prière. Il demande une prière vraie.'],
      ['42.18.1', 'Jésus va raconter l’histoire d’une veuve qui insiste.', 'Jésus savait qu’on se lasse. Il a raconté une histoire exprès pour ces jours-là.'],
      ['62.5.14', 'La fin de la première lettre de Jean.', 'Tu n’as pas à crier pour qu’il entende. Il écoute déjà.'],
      ['41.1.35', 'La veille au soir, Jésus a guéri toute une foule.', 'Même Jésus, très occupé, se levait pour prier. Trouve ton moment, et protège-le.'],
    ]],
    salut: ['Être sauvé', 'C’est la bonne nouvelle au centre de la Bible : Dieu est venu te chercher. Tu peux lui répondre aujourd’hui.', [
      ['43.3.16', 'Jésus parle de nuit avec Nicodème, un homme religieux.', 'Toute la bonne nouvelle tient dans cette phrase. Le mot quiconque t’inclut.'],
      ['49.2.8', 'Paul rappelle aux Éphésiens ce qu’ils ont reçu.', 'On ne gagne pas un cadeau, on ouvre les mains. Dieu a tout payé.'],
      ['45.10.9', 'Paul explique comment on est sauvé.', 'Croire dans ton cœur, le dire avec ta bouche. C’est à ta portée, ici et maintenant.'],
      ['43.14.6', 'La veille de sa mort, Jésus répond à Thomas.', 'Jésus ne montre pas seulement le chemin. Il dit : c’est moi.'],
      ['66.3.20', 'Jésus parle à une église devenue tiède.', 'Il frappe, il ne force pas. La poignée est de ton côté.'],
      ['47.5.17', 'Paul explique ce que Christ change.', 'Ce n’est pas une réparation, c’est une création neuve. Ton passé ne tient plus le stylo.'],
      ['42.19.10', 'Jésus est chez Zachée, un homme mal vu, et la foule murmure.', 'Jésus cherche ceux qui se sont perdus. Si c’est toi, tu es la personne qu’il cherche.'],
      ['43.6.37', 'Jésus vient de nourrir une foule.', 'Viens comme tu es. Jésus a promis de ne pas te laisser dehors.'],
      ['44.2.38', 'Le jour de la Pentecôte, la foule demande à Pierre quoi faire.', 'Ils ont demandé : que ferons-nous ? Pierre a répondu simplement. Si tu veux avancer, parles-en à une église près de toi.'],
    ]],
    esperance: ['L’espérance', 'L’espérance n’est pas un peut-être. C’est une promesse sur laquelle poser le pied.', [
      ['24.29.11', 'Une lettre aux exilés de Babylone. Le retour prendra encore soixante-dix ans.', 'Dieu a dit cela à des gens loin de chez eux. Même là, il préparait une suite.'],
      ['25.3.22', 'Jérusalem est détruite. Le poète pleure, puis se souvient.', 'Au milieu des ruines, quelqu’un a écrit cette phrase. La bonté de Dieu n’est pas épuisée.'],
      ['45.15.13', 'Une bénédiction de Paul.', 'Reçois cette bénédiction comme si Paul la disait sur toi, à voix haute.'],
      ['58.6.19', 'La lettre aux Hébreux parle de la promesse de Dieu.', 'Une ancre ne supprime pas la tempête. Elle empêche de partir à la dérive.'],
      ['66.21.4', 'Jean voit le monde nouveau.', 'Un jour, Dieu essuiera lui-même les larmes. Pas une ne sera oubliée.'],
      ['47.4.18', 'Paul parle de ses souffrances.', 'Ce que tu vois passe. Ce que Dieu prépare reste.'],
      ['60.1.3', 'Le début de la première lettre de Pierre.', 'Ton espérance est vivante, parce que Jésus est vivant.'],
      ['19.130.5', 'Un chant des pèlerins, monté du fond de la détresse.', 'Attendre Dieu, c’est attendre le matin : la nuit peut être longue, mais il vient.'],
    ]],
    deuil: ['Le deuil', 'Je suis désolée pour ta peine. Il n’y a pas de bonne façon de pleurer. Prends ton temps, et reste avec des gens qui t’aiment.', [
      ['43.11.35', 'Jésus est devant le tombeau de son ami Lazare.', 'Jésus savait qu’il allait relever Lazare. Il a pleuré quand même. Tes larmes ont leur place.'],
      ['43.11.25', 'Jésus parle à Marthe, dont le frère vient de mourir.', 'Jésus n’a pas donné une explication à Marthe. Il s’est donné lui-même.'],
      ['19.23.4', 'Un Psaume de David, le berger.', 'On traverse la vallée, on n’y reste pas. Et on ne la traverse pas seul.'],
      ['40.5.4', 'Le début du sermon sur la montagne.', 'Jésus ne demande pas de cacher sa peine. Il promet la consolation.'],
      ['52.4.14', 'Paul écrit à des croyants qui ont perdu des proches.', 'Paul laisse la place aux larmes, puis il ouvre une fenêtre : ceux qui sont morts avec Jésus vivront avec lui.'],
      ['66.21.4', 'Jean voit le monde nouveau.', 'La mort n’aura pas toujours sa place dans l’histoire. Dieu a déjà écrit la fin.'],
      ['19.34.18', 'David parle après un grand danger.', 'Un cœur brisé n’éloigne pas Dieu. Il s’approche encore plus près.'],
      ['21.3.4', 'L’Ecclésiaste parle des temps de la vie.', 'Il y a un temps pour pleurer, et la Bible ne le presse pas. L’autre temps viendra.'],
    ]],
    maladie: ['La maladie', 'Tu peux demander la guérison à Dieu, et voir un médecin : l’un n’empêche pas l’autre. Je reste près de toi avec ces paroles.', [
      ['59.5.14', 'Jacques parle aux églises.', 'Ne porte pas la maladie en solitaire. Demande à des croyants de venir prier avec toi.'],
      ['24.17.14', 'La prière de Jérémie, moqué par beaucoup.', 'Une prière courte, pour les jours où l’on n’a plus la force d’en faire une longue.'],
      ['19.103.3', 'David compte les bienfaits de Dieu.', 'David parle à son âme pour lui rappeler qui est Dieu : celui qui pardonne et qui guérit.'],
      ['41.5.34', 'Une femme malade depuis douze ans a touché le vêtement de Jésus.', 'Elle avait tout essayé. Jésus s’est arrêté pour elle, et il l’a appelée ma fille.'],
      ['23.53.5', 'Ésaïe annonce un serviteur qui souffre pour les siens.', 'Celui qui te soigne a lui-même été blessé. Il ne regarde pas ta douleur de loin.'],
      ['47.4.16', 'Paul parle de son corps fatigué.', 'Le corps peut faiblir, et l’intérieur se renouveler. Un jour à la fois.'],
      ['47.12.9', 'Paul a demandé trois fois d’être délivré d’une souffrance.', 'Paul n’a pas reçu la réponse qu’il voulait. Il a reçu une présence assez grande pour tenir.'],
      ['23.38.5', 'Le roi Ézéchias est très malade. Il a prié en pleurant.', 'Dieu dit à Ézéchias deux choses : j’ai entendu ta prière, j’ai vu tes larmes. Les tiennes aussi, il les voit.'],
    ]],
    amitie: ['L’amitié', 'Un bon ami est un cadeau de Dieu. Et tu peux en être un pour quelqu’un.', [
      ['20.17.17', 'Un proverbe sur la fidélité.', 'Un ami se reconnaît les mauvais jours. Pense à celui ou celle qui est resté, et dis-lui merci.'],
      ['9.18.1', 'David vient de vaincre Goliath. Jonathan est le fils du roi.', 'Jonathan aurait pu voir un rival en David. Il a choisi d’en faire un ami.'],
      ['21.4.10', 'L’Ecclésiaste parle de la force d’être ensemble.', 'Qui te relève quand tu tombes ? Et qui peux-tu relever cette semaine ?'],
      ['43.15.15', 'Jésus parle à ses disciples, la veille de sa mort.', 'Jésus t’appelle son ami. Un ami à qui il raconte ce qui compte pour lui.'],
      ['20.13.20', 'Un proverbe sur les fréquentations.', 'On finit par ressembler à ceux avec qui l’on marche. Choisis tes compagnons de route.'],
      ['46.15.33', 'Paul cite un dicton connu à son époque.', 'Certaines amitiés tirent vers le bas. Prendre un peu de distance n’est pas manquer d’amour.'],
      ['20.27.6', 'Un proverbe sur la franchise.', 'Un vrai ami dit parfois ce qui pique. Cela vaut mieux qu’un compliment vide.'],
      ['8.1.16', 'Ruth parle à Naomi, sa belle-mère, qui a tout perdu.', 'Ruth n’avait rien à gagner. Elle est restée. C’est peut-être le plus beau mot de l’amitié.'],
    ]],
  };

  /** Les familles, dans l'ordre des pages. Les autres sujets viennent de coeur.js. */
  const FAMILLES = [
    ['Ce que je ressens', 'peur honte tristesse solitude fatigue colere jalousie deuil epreuve paix valeur joie'],
    ['Mes combats', 'purete masturbation pornographie avantmariage adultere tentation dependance force combat paroles orgueil argent retour distraction'],
    ['Ma vie', 'mariage celibat famille amitie pardonner autres travail decision maladie'],
    ['Avec Dieu', 'amour pardon salut saintete priere esprit foi confiance esperance perseverance connaissance comprendre'],
  ].map(([t, l]) => [t, l.split(' ')]);
  // Ce que Rhema dit en premier pour les thèmes de coeur.js.
  const ACCUEIL = {
    peur: 'Tu peux dire ta peur à Dieu, tout simplement. Voici des paroles pour respirer.', tristesse: 'Je m’assois près de toi. Ces paroles sont douces, prends-les une par une.', solitude: 'Tu comptes, et tu n’es pas invisible. Écoute ce que Dieu dit à ceux qui se sentent seuls.',
    fatigue: 'Tu as le droit de souffler. Dieu donne aussi du repos.', epreuve: 'C’est dur en ce moment. Voici des paroles sur lesquelles t’appuyer.', paix: 'On pose les bagages, et on respire. Voici des paroles de paix.', valeur: 'Dieu te connaît, et il tient à toi. Écoute comment il parle de toi.', joie: 'Quelle bonne idée, dire merci ! Voici de quoi nourrir ta joie.',
    retour: 'On recommence, tout simplement. La porte est ouverte.', distraction: 'On pose le reste, et on revient à l’essentiel.', autres: 'Aimer, ça s’apprend tous les jours. Voici de quoi t’aider avec ceux qui t’entourent.', travail: 'Ton travail et tes études comptent aussi pour Dieu.', decision: 'Prends le temps. Voici des paroles pour choisir avec Dieu.',
    esprit: 'Le Saint-Esprit est une personne, et il marche avec toi. Écoute.', foi: 'Même une petite foi compte. Voici des paroles pour la nourrir.', confiance: 'Faire confiance, c’est s’appuyer pour de vrai. Voici des appuis solides.', perseverance: 'Un pas aujourd’hui, un autre demain. Voici des paroles pour tenir.', connaissance: 'Dieu se laisse connaître. Voici comment il se présente.', comprendre: 'Ne pas tout comprendre, c’est normal. Voici des paroles pour avancer.',
  };

  const TITRE = {
    peur: 'La peur', tristesse: 'La tristesse', solitude: 'La solitude', fatigue: 'La fatigue', epreuve: 'L’épreuve', paix: 'La paix', valeur: 'Ma valeur', joie: 'Dire merci', retour: 'Recommencer', distraction: 'Les distractions', autres: 'Aimer mon prochain', travail: 'Travail et études',
    decision: 'Faire un choix', esprit: 'Le Saint-Esprit', foi: 'La foi', confiance: 'La confiance', perseverance: 'La persévérance', connaissance: 'Connaître Dieu', comprendre: 'Comprendre la Bible',
  };

  /** Tous les sujets : { cle: { titre, accueil, versets: [{ ref, contexte, parole }] } } */
  const TOUS = {};
  for (const [, l] of FAMILLES) for (const k of l) { const n = NOUVEAUX[k]; TOUS[k] = n ? { titre: n[0], accueil: n[1], versets: n[2].map(([ref, contexte, parole]) => ({ ref, contexte, parole })) } : { titre: TITRE[k], accueil: ACCUEIL[k], versets: C.THEMES[k][1] }; }

  /* ---------- Les grandes histoires ---------- */
  // [titre, premier chapitre, dernier chapitre, ce que Rhema en dit, mots pour la trouver]
  const HISTOIRES = [
    ['La création du monde', '1.1', '1.2', 'Au tout début, Dieu parle, et la lumière vient.', 'creation,adam,debut du monde'],
    ['Adam et Ève au jardin', '1.3', '1.3', 'Une question, un fruit, et tout bascule. Mais Dieu cherche encore l’homme.', 'adam,eve$,serpent,jardin d eden'],
    ['Caïn et Abel', '1.4', '1.4', 'Deux frères, et une jalousie que l’on n’arrête pas à temps.', 'cain,abel'],
    ['Noé et le déluge', '1.6', '1.9', 'Un homme construit un bateau immense, loin de la mer.', 'noe$,deluge,arche'],
    ['La tour de Babel', '1.11', '1.11', 'Des hommes veulent toucher le ciel pour se faire un nom.', 'babel'],
    ['L’appel d’Abraham', '1.12', '1.12', 'Il quitte tout, sans connaître l’adresse d’arrivée.', 'abraham,abram'],
    ['Abraham et Isaac', '1.22', '1.22', 'Une montagne, une question d’enfant, et un bélier dans un buisson.', 'isaac,abraham,sacrifice d'],
    ['Jacob et l’échelle', '1.28', '1.28', 'Il fuit, il dort par terre, et il découvre que Dieu est là.', 'jacob,echelle'],
    ['Joseph et ses frères', '1.37', '1.50', 'Vendu par les siens, il finit par leur sauver la vie. Une longue et belle histoire.', 'joseph,putiphar,potiphar'],
    ['Moïse et le buisson en feu', '2.3', '2.4', 'Un feu qui ne brûle pas, et un berger qui a beaucoup d’excuses.', 'moise,buisson'],
    ['La traversée de la mer Rouge', '2.14', '2.14', 'La mer devant, l’armée derrière. Et Dieu ouvre un passage.', 'mer rouge,moise,pharaon'],
    ['Les dix commandements', '2.20', '2.20', 'Dix paroles données à un peuple tout juste libéré.', 'commandement,sinai,moise'],
    ['Les murs de Jéricho', '6.6', '6.6', 'Marcher, se taire, puis crier : un drôle de plan, qui fonctionne.', 'jericho,josue'],
    ['Gédéon et ses trois cents hommes', '7.6', '7.7', 'Il se croyait trop petit. Dieu lui enlève encore des soldats.', 'gedeon'],
    ['Samson et Dalila', '7.13', '7.16', 'Une force immense, un secret, et une dernière prière.', 'samson,dalila'],
    ['Ruth et Naomi', '8.1', '8.4', 'Deux femmes qui ont tout perdu, et une fidélité qui change l’histoire.', 'ruth,naomi,noemi,boaz'],
    ['Samuel entend son nom', '9.3', '9.3', 'La nuit, un enfant entend une voix, et il croit que c’est quelqu’un d’autre.', 'samuel'],
    ['David et Goliath', '9.17', '9.17', 'Un berger, une fronde, et un géant qui parle trop.', 'david,goliath,geant'],
    ['David et Bath-Schéba', '10.11', '10.12', 'La chute d’un roi, puis un prophète courageux, et un vrai retour à Dieu.', 'bath scheba,bathsheba,bethsabee,nathan,adultere de david'],
    ['La sagesse de Salomon', '11.3', '11.3', 'Dieu lui propose de demander ce qu’il veut. Que répondrais-tu ?', 'salomon'],
    ['Élie au mont Carmel', '11.18', '11.19', 'Le feu tombe du ciel. Peu après, le prophète est à bout, et Dieu prend soin de lui.', 'elie$,carmel,jezabel'],
    ['Esther, reine courageuse', '17.1', '17.10', 'Une orpheline devient reine, et elle risque sa vie pour son peuple.', 'esther,mardochee'],
    ['Job dans l’épreuve', '18.1', '18.2', 'Il perd tout, et il pose à Dieu ses vraies questions.', 'job$'],
    ['Les trois amis dans la fournaise', '27.3', '27.3', 'Ils sont trois dans le feu. Le roi en compte quatre.', 'fournaise,schadrac,meschac,abed nego'],
    ['Daniel et les lions', '27.6', '27.6', 'On lui interdit de prier. Il ouvre sa fenêtre et il prie.', 'daniel,lions$'],
    ['Jonas et le grand poisson', '32.1', '32.4', 'Dieu dit d’aller à l’est. Jonas prend un bateau vers l’ouest.', 'jonas,poisson,ninive,baleine'],
    ['La naissance de Jésus', '42.1', '42.2', 'Une crèche, des bergers, et une joie pour tout le peuple.', 'noel,naissance de jesus,marie$,bergers'],
    ['Les mages d’Orient', '40.2', '40.2', 'Ils suivent une étoile, et ils trouvent un enfant.', 'mages,etoile'],
    ['Jésus calme la tempête', '41.4', '41.4', 'La barque se remplit, et Jésus dort.', 'tempete'],
    ['Pierre marche sur l’eau', '40.14', '40.14', 'Quelques pas sur les vagues, puis la peur, puis une main.', 'marche sur l eau,marcher sur l eau,pierre$'],
    ['La femme au puits', '43.4', '43.4', 'En plein midi, elle vient chercher de l’eau. Elle repart en laissant sa cruche.', 'samaritaine,puits'],
    ['La femme que Jésus relève', '43.8', '43.8', 'Des pierres dans les mains, un silence, et une phrase de Jésus.', 'femme adultere,premiere pierre'],
    ['Le bon Samaritain', '42.10', '42.10', 'Deux passent sans s’arrêter. Le troisième n’était pas attendu.', 'samaritain$'],
    ['Le fils prodigue', '42.15', '42.15', 'Il rentre avec un discours tout prêt. Son père court.', 'prodigue,fils perdu'],
    ['Zachée dans l’arbre', '42.19', '42.19', 'Un homme riche et mal vu grimpe pour voir Jésus.', 'zachee'],
    ['Lazare sort du tombeau', '43.11', '43.11', 'Jésus arrive quatre jours après. Il pleure, puis il appelle.', 'lazare,marthe'],
    ['La mort de Jésus', '42.22', '42.23', 'La nuit la plus longue, et des mots de pardon sur une croix.', 'croix$,crucifi,mort de jesus,vendredi saint'],
    ['La résurrection', '42.24', '42.24', 'Le tombeau est vide, et deux amis marchent sans reconnaître Jésus.', 'resurrection,paques,tombeau vide,emmaus'],
    ['Pierre pardonné', '43.21', '43.21', 'Un feu, du poisson, et trois fois la même question.', 'pierre$,reniement,renie'],
    ['La Pentecôte', '44.2', '44.2', 'Un bruit de vent, et des gens timides se mettent à parler.', 'pentecote'],
    ['Paul sur le chemin de Damas', '44.9', '44.9', 'L’ennemi des croyants tombe par terre, et se relève autrement.', 'paul$,saul$,damas'],
    ['Paul et Silas en prison', '44.16', '44.16', 'Blessés et enchaînés, ils chantent à minuit.', 'silas,paul$,prison'],
  ].map(([titre, de, a, parole, mots]) => ({ titre, de, a, parole, mots: mots.split(',').map(m => ' ' + m.replace('$', ' ')) }));

  /* ---------- Comprendre la demande ---------- */
  // Des débuts de mots, sans accents ; « $ » : le mot entier. Les mots de coeur.js servent aussi.
  const MOTS = {
    honte: 'honte,humili,gene de moi,me cacher,sali$,salie$,sale$,moqu', pardon: 'pardon,culpab,coupable,peche$,peches$,ma faute,mes fautes,regret,remord,repent,confess', force: 'fort en,forte en,fort$,forte$,force,fortifi,courag,faible,faibless,decourag',
    purete: 'impudi,impur,purete,pur$,pure$,sexe$,sexue,sexualit,luxure,convoit,fornicat,debauche,desir sexuel,desirs sexuels,desirs de la chair,envies sexuelles,chastet', masturbation: 'masturb,branle,onanis,plaisir solitaire,plaisirs solitaires,se donner du plaisir,me donner du plaisir,se toucher$,me toucher$,me touche$,plaisir a soi meme,plaisir a moi meme,plaisir soi meme,plaisir tout seul', pornographie: 'porno,porn$,video x$,videos x$,site x$,sites x$,films x$,image sexuel,images sexuel,video sexuel,videos sexuel,images impures,onlyfans',
    avantmariage: 'avant le mariage,hors mariage,hors du mariage,sans etre marie,avant de se marier,avant d etre marie,fornicat,virgin,vierge$,abstinen,coucher avec mon copain,coucher avec ma copine,coucher avec mon petit,coucher avec ma petite,concubinage', adultere: 'adulter,infidel,tromp,maitresse$,amant$,relation extraconjugale', tentation: 'tentation,tente$,tentee$,resister,peche$,peches$,succomb,craquer,rechut',
    dependance: 'addict,dependan,accro$,alcool,ivre,drogue,cigaret,tabac,fumer,cannabis,jeux d argent,paris sportifs,delivr,chaines,libere,liberation,liberte', saintete: 'saint$,sainte$,saintete,sanctif,consacr,obei,obeir,plaire a dieu', amour: 'amour de dieu,aime de dieu,aimee de dieu,dieu m aime,dieu maime,amour$',
    mariage: 'mariage,marie avec,marier,maries$,mari$,epou,femme$,couple$,conjug,divorc,fiance,fiancail', celibat: 'celibat,trouver une femme,trouver un mari,ame soeur,rencontrer quelqu,petit ami,petite amie,petit copain,petite copine,copain$,copine$,attente$,attendre$,amoureu', famille: 'famille,enfant,parents$,pere$,mere$,papa$,maman$,fils$,fille$,frere$,soeur$,belle mere,education,eduquer,bebe',
    pardonner: 'pardonner,rancun,rancoeur,trahi,vengean,venger,blesse par,m a blesse,m ont blesse,m a fait du mal,ennemi,reconcili', colere: 'colere,enerv,furieu,rage$,irrit,agressi,nerveu,impatien', jalousie: 'jalou,envieu,envier,comparer,comparaison,me compare', orgueil: 'orgueil,fier$,fiere$,fierte,arrogan,vantar,vanter,humilite,humble,ego$',
    argent: 'argent,dette,pauvre,richesse,riche$,riches$,finance,dime$,dimes$,offrande,avare,avarice,salaire,loyer,manquer de', paroles: 'mensonge,mentir,ment$,menteu,insult,injur,critiqu,medis,medire,commerage,ragot,gros mots,ma langue,mes paroles', combat: 'combat spirituel,demon,diable$,satan,sorcell,sorcier,envout,maledict,ennemi,armure,armes de dieu,cauchemar,attaque spirituel,occult,mauvais esprit',
    priere: 'prier,prie$,priere,intercess,jeune et priere,jeuner', salut: 'salut$,sauve$,sauvee$,etre sauv,vie eternelle,enfer$,paradis,conversion,convertir,bapteme,baptis,donner ma vie a,accepter jesus,nouveau croyant,nouvelle naissance,naitre de nouveau,grace$', esperance: 'esper,espoir,desespo,desesper,avenir,futur,promess', deuil: 'deuil,decede,deces$,enterrement,obsequ,funerail,est mort$,est morte$,perdu ma$,perdu mon$,perte de,mort$,la mort$',
    maladie: 'malad,guerison,guerir,gueri$,guerie$,cancer,hopital,operation,sante$,douleur,handicap,infirm', amitie: 'amitie,ami$,amis$,amie$,amies$,mauvaises frequentations,frequentation',
    joie: 'joie,joyeu,remerci,merci$,gratitude,reconnaissan,heureu,louange,louer dieu', paix: 'paix,calme$,repos$,tranquil,serein,apais', confiance: 'confiance,confier,dieu m abandonne,abandon', connaissance: 'connaitre dieu,qui est dieu,connaissance de dieu', valeur: 'identite,ma valeur,estime,confiance en moi,laid$,laide$,rejet,complex', perseverance: 'persever,tenir bon,abandonner,patien,endur', esprit: 'saint esprit,esprit saint,parler en langue,don spirituel,dons spirituels,fruit de l esprit',
    foi: 'foi$,croire,crois plus,crois pas,incredul,doute', retour: 'eloigne de dieu,loin de dieu,revenir a dieu,revenir vers dieu,retourner a dieu,recommencer', epreuve: 'epreuve,souffr,difficult,probleme,persecut', distraction: 'reseaux sociaux,telephone,ecran,distrai,procrastin,paress',
  };
  const net = t => ' ' + String(t || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const RACINES = Object.entries(MOTS).map(([k, s]) => [k, s.split(',').map(m => ' ' + m.replace('$', ' '))]);
  const TITRES = Object.entries(TOUS).map(([k, x]) => [k, net(x.titre)]);
  /** @returns les sujets de cette demande, du plus parlant au moins parlant (cinq au plus). */
  function trouver(q) {
    let x = net(q); const r = {}; if (!x.trim()) return [];
    const plus = (k, n) => { if (TOUS[k]) r[k] = (r[k] || 0) + n; };
    for (const [k, t] of TITRES) if (t === x) plus(k, 20);
    for (const [k, l] of RACINES) for (const m of l) if (x.includes(m)) plus(k, m.trim().includes(' ') ? 3 : 2);
    if (/ (saint esprit|esprit saint) /.test(x)) delete r.saintete;
    if (/ amour de l argent /.test(x)) delete r.amour;
    for (const k of ['masturbation', 'pornographie', 'avantmariage', 'adultere']) if (r[k]) { r[k] += 6; plus('purete', 3); } // le sujet nommé d'abord, puis ce qui l'entoure
    if (r.masturbation) plus('pornographie', 3); if (r.pornographie) plus('masturbation', 2);
    if (r.purete) { plus('purete', 2); plus('pardon', 1); plus('tentation', 1); delete r.amour; }
    if (/ (manque de foi|petite foi) /.test(x)) plus('foi', 3);
    if (/ (pardonner a|pardonner mon|pardonner ma|pardonner quelqu) /.test(x)) plus('pardonner', 2);
    if (/ (me|nous) pardonne/.test(x)) { plus('pardon', 4); }
    for (const [k, n] of Object.entries(C.comprendre(q))) plus(k, n);
    for (const k of ['famille', 'mariage', 'amitie', 'autres']) if (r[k]) r[k] -= 1.5; // « en colère contre ma femme » : d'abord la colère
    return Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 5).map(a => a[0]);
  }
  const histoires = q => { const x = net(q); return x.trim() ? HISTOIRES.filter(h => h.mots.some(m => x.includes(m)) || net(h.titre) === x) : []; };
  /** Quelqu'un subit peut-être des violences : il faut une vraie aide, pas seulement un verset. */
  const violence = q => / (violence conjugale|violences conjugales|abus sexuel|abuse de moi|abuse sexuellement|attouchement|harcel\w*|inceste) | (me|m|nous) (a |ont |)(frappe\w*|bats?|battu\w*|battent|tape\w*|viole\w*|menace\w*|agresse\w*|harcele\w*) | (ete|suis) (viole|violee|battu|battue|frappe|frappee|agresse|agressee|harcele|harcelee) /.test(net(q).replace(/ (je|tu|on) (me|m) /g, ' '));

  /** Ce que Rhema propose. À quelqu'un qui souffre ou qui subit des coups : des paroles qui rassurent, jamais un conseil sur le couple ou le pardon. */
  const proposer = q => C.detresse(q) ? ['solitude', 'tristesse', 'valeur', 'peur'] : violence(q) ? ['valeur', 'peur', 'solitude', 'tristesse'] : trouver(q);

  return { NOUVEAUX, FAMILLES, TOUS, HISTOIRES, trouver, proposer, histoires, violence };
})();
if (typeof module !== 'undefined') module.exports = Sujets;
