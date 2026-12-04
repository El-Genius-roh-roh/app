# 07 — Questions ouvertes et valeurs par défaut

Points sans décision explicite. Claude Code applique la **valeur par défaut** en attendant. Quand une décision est prise, elle passe dans `00-historique-decisions.md` et la ligne est barrée ici.

| # | Question | Valeur par défaut appliquée |
|---|----------|-----------------------------|
| ~~Q1~~ | ~~Combien de points pour avoir joué, et par joueur battu ?~~ | **Décidé (D15)** : 10 pts de participation, 10 pts par joueur battu |
| Q2 | Un joueur qui n'a pas joué compte-t-il comme « battu » par ceux qui ont joué ? | Non : seuls les joueurs ayant joué comptent |
| Q3 | Le cours est-il réparti sur toutes les saisons, ou chaque saison reprend-elle tout le cours ? | Réparti sur l'ensemble des jours de toutes les saisons (N × S jours), à la suite |
| Q4 | Joue-t-on aussi le week-end ? | Oui, tous les jours (option « sans week-end » possible plus tard) |
| Q5 | Qui peut créer une matière dans un groupe ? | Les admins du groupe uniquement |
| Q6 | Limite de temps par question ? | Aucune limite par question ; tentative clôturée après 15 min au total |
| Q7 | Comment additionner les matières dont les saisons ne sont pas alignées, pour le classement général ? | Somme de tous les points, « depuis le début » ou « 30 derniers jours » |
| Q8 | Import des slides PowerPoint dès le MVP ? | Non : PDF uniquement au MVP (on exporte ses slides en PDF), .pptx en phase 5 |
| Q9 | Qui paie les appels à l'API IA (modèle économique) ? | Une seule clé API côté serveur, payée par le propriétaire de l'app ; pas de paiement dans le MVP |
| Q10 | Nom de l'application ? | Nom provisoire configurable (`APP_NAME`), à définir |
| Q11 | Un joueur peut-il signaler une question fausse ? | Non (décision D1 : pas de validation humaine). À reconsidérer après les tests réels |
| Q12 | Seuils des ligues | Bronze 0, Argent 100, Or 250, Platine 500, Diamant 800, Maître 1 200 trophées dans le groupe (`LIGUES` dans `src/config/constants.ts`) — à ajuster après quelques semaines de jeu |
| Q13 | « 1er du jour » et « le plus rapide » quand on est seul à jouer ? | Non attribués : il faut au moins 2 joueurs ce jour-là (`TROPHEES.MIN_JOUEURS_DUEL`) |
| Q14 | Peut-on modifier la date de début, le nombre de jours ou de saisons d'une matière existante ? | Non : seul le nom est modifiable (D22). Supprimer et recréer la matière si besoin |
| Q15 | Faut-il garder une trace de qui a modifié une question ? | Non : simple marqueur `manuelle`, pas d'historique |
| Q16 | Un joueur qui rejoint un groupe en cours perd-il des trophées pour les jours manqués avant son arrivée ? | Non : la pénalité d'absence ne s'applique qu'après sa première partie dans la matière |
| Q17 | Que faire si l'IA est indisponible ? | Le générateur simulé prend le relais pour que le quiz du jour existe toujours |
| Q16 | Taille et formats de la photo de profil ? | 15 Mo maximum à l'envoi, JPEG/PNG/WebP ; stockée en 256 × 256 WebP. Le HEIC brut n'est pas lu (les iPhone convertissent en JPEG à l'envoi) |
| Q18 | Le retard d'un rattrapage change-t-il le rang du jour ? | Non : il ne réduit que les gemmes (−10 % par jour) |
| Q19 | Qui compte dans le classement de fin de saison (trophées) ? | Seulement les joueurs qui ont joué au moins un quiz de la saison : un membre inactif ne rapporte pas de trophées aux autres |
| Q20 | Quand les trophées d'une saison sont-ils acquis ? | Dès le lendemain du dernier jour de la saison (pas d'attente de la fin du rattrapage) |
| Q21 | « +20 » : seulement pour le 1er de la semaine ? | Oui, le 1er (ex æquo compris) ; `TROPHEES.SEMAINE_GAINS` est une liste par rang, pour récompenser un podium plus tard. Personne ne gagne une semaine où personne n’a marqué |
| Q22 | Quiz manqués comptés à partir de quand (D36) ? | Depuis l’arrivée du joueur dans le groupe (`group_members.joined_at`), pour les matières qu’il suit, une fois le rattrapage impossible. Remplace Q16 : on perd aussi des trophées sans avoir encore joué la matière |
| Q23 | Plafond des gemmes solo (D37) ? | 5 par session, 15 par jour et par groupe (`SOLO`). Plafond appliqué au calcul : toutes les sessions sont gardées |
| Q24 | Quelles activités solo comptent ? | Flashcards, Memory, Arène contre des bots (au moins une réponse). Pas le jeu de plateau (multijoueur, souvent avec des bots) |
| Q19 | (obsolète depuis D36) | Les trophées ne dépendent plus des saisons ; Q19 et Q20 ne s’appliquent plus |
| Q25 | Notions : IA ou détection simple ? | L’IA si `OPENAI_API_KEY` / `OPENAI_BASE_URL` sont définis, sinon (ou si elle échoue ou ne trouve rien) la détection simple. Toujours relisibles dans le glossaire |
| Q26 | Comment éviter les définitions inventées par l’IA ? | On ne garde une notion que si son terme apparaît (sans accents ni casse) dans le texte de la page citée, avec une définition de 12 à 220 caractères différente du terme |
| Q27 | Une nouvelle extraction écrase-t-elle les corrections ? | Non : elle ne remplace que les notions « ia » / « auto » du document ; les notions écrites ou corrigées à la main restent |
| Q28 | Les notions dévoilent-elles le quiz du jour ? | Non : ce sont les définitions du cours, que les joueurs ont déjà (D13 : on sait à l’avance sur quelles diapos porte un jour). Seules les questions restent limitées aux jours passés |
| Q29 | Memory : notions et questions mélangées ? | Non, une source par partie (notions s’il y en a au moins 4 paires, sinon les QCM) pour que les paires restent du même genre ; les flashcards, elles, mélangent les deux |
| Q30 | Mini-jeu du jour : faut-il retirer les modes illimités de l’Arène ? | Non pour l’instant : l’Arène libre (tous les modes, jeu de plateau) reste sous le mini-jeu du jour (« garde l’accès à l’arène »). À retirer si l’équipe veut que le mini-jeu soit le seul jeu du jour |
| Q31 | Mini-jeu du jour : une seule partie par jour ? | Non, on peut rejouer ; les gemmes solo restent plafonnées (15 par jour et par groupe, D37). Le défi du jour est coché dès la première partie |
| Q30 | (obsolète depuis D41) | Le mini-jeu du jour de l’Arène est retiré : c’est le quiz du jour qui change de format |
| Q31 | (obsolète depuis D41) | Idem |
| Q32 | Défi du jour : pourquoi pas de Memory comme format ? | Le Memory se joue à l’aveugle sur des positions de cartes : impossible à vérifier côté serveur et à classer équitablement. Il reste un outil de révision (gratuit) |
| Q33 | Relier : réponse en double dans la réserve ? | Une seule case par texte ; une réponse est juste si son texte est celui de la bonne réponse (deux questions peuvent avoir la même) |
| Q34 | Comment devient-on premium sans paiement ? | En démo (`DEMO_MODE=1`), depuis son profil (activer / retirer). Hors démo, en base : `update revision_app.profiles set premium=true where …`. Les comptes existants sont gratuits après la migration 013 |
| Q34 | (obsolète depuis D45) | Plus de premium |
| Q35 | Quels « jeux » sont verrouillés avant le défi ? | Depuis D49 : seulement l'Arène et le jeu de plateau. Memory, Relier, flashcards et glossaire restent ouverts |
| Q36 | Un rattrapage en retard bloque-t-il les jeux ? | Non : seuls les défis du jour comptent ; les rattrapages restent facultatifs (avec leur pénalité de gemmes) |
| Q37 | Memory du jour : classé au temps ou aux erreurs ? | Au **temps** seul : toutes les paires finissent par être trouvées, et chaque paire ratée coûte du temps. Les paires ratées sont affichées (et 0 raté = badge « Sans faute ») |
| Q38 | Mort subite : comment classer ? | Par la longueur de la série (stockée comme 10 − série erreurs, pour réutiliser « erreurs puis temps »), puis le temps |
| Q39 | Combien de paires au Memory du jour ? | 8 (16 cartes, 4 × 4), les nouvelles notions du jour d'abord ; moins de 4 QCM utilisables : le jour se joue en QCM |
| Q40 | Que deviennent les gemmes solo (D37) avec les trophées de fin de saison ? | Supprimées : seules les gemmes des jeux du jour comptent (classement de saison, donc trophées). Les sessions solo restent comptées pour les succès et les défis |
| Q41 | Les trophées se perdent-ils ? Peut-on descendre de ligue ? | Non (comme D30) : les trophées sont acquis à la fin de chaque saison |
| Q42 | Le classement des trophées d'un groupe compte-t-il les autres groupes ? | Non : il compte les trophées gagnés dans les matières du groupe. La ligue affichée à côté, elle, est la ligue unique du joueur (tous groupes) |
| Q43 | Combien de bonus pour le dernier quart ? | +20 % des gemmes du jeu du jour (« un tout petit peu plus ») ; réglable dans `CONFIG.BONUS_DERNIER_QUART` |
| Q44 | Dernier quart avec 2 ou 3 joueurs ? | Le quart est arrondi au-dessus : avec 2 à 4 joueurs classés, le dernier en profite |
| Q45 | Qui reçoit la notification d'un record ou d'un sans-faute ? | Les membres du groupe de la matière et les amis du joueur (pas lui-même), au plus 5 par jour et par joueur |
| Q46 | Qu'est-ce qu'un record ? | La meilleure partie jamais faite dans la matière pour ce jeu (QCM, Relier, Memory…), selon le critère du classement du jour ; pas de record à la toute première partie |
| Q47 | À quelle heure le rappel ? | 18 h (Paris), un seul par jour, seulement s'il reste des jeux du jour (`NOTIF.RAPPEL_HEURE`) |
| Q48 | Le lien d'invitation d'ami demande-t-il une acceptation ? | Non : celui qui ouvre le lien devient ami directement (le lien a été envoyé exprès). La recherche par pseudo, elle, envoie une demande |
| Q49 | Les comptes existants n'ont pas de mot de passe : que faire ? | Le premier mot de passe saisi à la connexion devient le leur (simple, rien à envoyer) ; un bandeau les invite à le choisir au plus vite. Risque : quelqu'un qui le fait avant eux prend le compte (l'organisateur peut réinitialiser) |
| Q50 | Mot de passe oublié sans e-mail configuré ? | Pas de lien à l'écran (il ouvrirait n'importe quel compte) : l'organisateur efface le mot de passe en base, la personne en choisit un nouveau à sa prochaine connexion |
| Q51 | Que devient un joueur exclu ? | Il quitte le groupe (plus dans les classements ni la discussion), ses anciens résultats restent en base ; il ne peut plus revenir avec le code, sauf si l'admin l'y autorise |
| Q52 | Un changement de mini-jeux s'applique quand ? | Dès aujourd'hui si personne n'a encore commencé le jeu du jour, sinon dès demain (un même jour, tout le monde a le même jeu) |
| Q53 | Peut-on décocher tous les mini-jeux ? | Non : rien de coché = les trois jeux |
| Q54 | Faut-il une notification pour les messages de la discussion ? | Non pour l'instant (éviter l'avalanche) : les notifications restent rappel, exploits et demandes d'ami |
| Q55 | Qui gère les matières créées avant D62 par un membre ? | Leur créateur reste gestionnaire (cours, questions) ; seuls les mini-jeux sont réservés à l'admin du groupe |
| Q56 | Qui devient admin si l'admin quitte le groupe ? | Le membre le plus ancien (premier arrivé) ; s'il n'y a personne d'autre, il faut supprimer le groupe |
| Q57 | Reprendre une question d'un jour précédent, n'est-ce pas un doublon ? | Accepté : c'est une question de révision déjà vérifiée, bien meilleure qu'une question simulée approximative ; jamais deux fois la même dans un même jour |
| Q58 | Peut-on corriger un quiz déjà commencé ? | Non : un jour commencé garde ses questions (classement équitable) ; seuls les jours pas encore commencés sont refaits |
| Q59 | Comment noter le Memory dans la moyenne ? | Il n'est pas compté (demande explicite) ; Mort subite compte sa série sur 10 |
| Q60 | Quelle progression « type F1 » pour les trophées ? | 1, 2, 4, 7, 11… par jour depuis la dernière place gagnante (écart +1 à chaque place) : nette prime au podium sans exploser les ligues |
| Q61 | Égalité sur la dernière place gagnante (on dépasse alors 50 %) ? | Tous les ex æquo gagnent : départager arbitrairement serait injuste |
| Q62 | Le nouveau barème change-t-il les trophées des saisons déjà finies ? | Oui : ils sont recalculés à chaque affichage (pas stockés), donc les ligues peuvent baisser ; le plus simple et cohérent pour tout le monde |
| Q63 | Comment reconnaître un doublon de PDF ? | Même nom de fichier dans la même rubrique de la matière (le plus simple) ; une nouvelle version du même nom doit remplacer l'ancienne via Supprimer puis Importer |
| Q64 | Le numéro de page affiché est-il celui imprimé dans le PDF ? | Non : c'est la position dans le fichier (1 = première page du PDF), comme dans la visionneuse ; un cours avec page de garde ou sommaire peut donc imprimer un autre numéro |
| Q65 | Corriger la page même si elle tombe dans un autre chapitre ? | Oui : la page affichée doit contenir la réponse ; la chronologie du calendrier n'en dépend pas (elle est fixée par les pages données à l'IA) |
| Q66 | Relancer toute la matière ou seulement la saison en cours ? | Seulement la saison en cours (les trophées des saisons finies restent acquis) |
| Q67 | Les questions écrites à la main sont-elles gardées au reset ? | Non : elles sont liées à un jour de la saison effacée (le plus simple) ; c'est dit dans la description du bouton |
| Q68 | Quel modèle prendre si le modèle par défaut disparaît ? | Le premier disponible de la liste de secours (qwen4-35b-moe, qwen3-8-27b, gemma4-26b-moe), voir D74. |
