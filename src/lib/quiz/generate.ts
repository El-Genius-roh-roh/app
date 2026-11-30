// GÉNÉRATION SIMULÉE (aucune clé API) des questions. Même contrat que docs/03 (format de sortie).
// Les questions sont construites à partir des faits (puces) des slides ; les distracteurs viennent d'AUTRES notions.
import { CONFIG } from "@/config/constants";
import { rng, shuffled } from "../rng";

export type SrcPage = { id: string; document_id: string; numero: number; texte: string; notion: string };
export type GenQuestion = {
  type: "qcm" | "vrai_faux";
  kind: "new" | "revision";
  enonce: string;
  choix: string[];
  correct_index: number;
  explication: string;
  source: { document_id: string; pages: number[]; page_ids: string[] };
  notion: string;
};

export const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Longueur max d'un fait utilisé comme réponse : au-delà on l'écarte (jamais de réponse coupée au milieu). */
const MAX_FACT = 220;

/** Informations hors matière : enseignant, contact, organisation, évaluation, bibliographie… */
const HORS_MATIERE = /@|https?:\/\/|www\.|(?<!\p{L})(e-?mail|courriel|t[ée]l[ée]phone|bureau \w*\d|permanences?|horaires? (du cours|des s[ée]ances)|enseignante?s? ?:|professeure? ?:|charg[ée]e? de (cours|td|tp)|intervenante?s? ?:|moodle|contr[ôo]le continu|partiels?|examen (final|terminal)|modalit[ée]s (de contr[ôo]le|d'[ée]valuation)|bar[èe]me|note finale|rattrapage|bibliographie|polycopi[ée]|plan du cours|objectifs? du cours|pr[ée]requis|organisation du cours|remerciements?)(?!\p{L})/iu;

/** Titre de slide d'exemple : ses données (valeurs, noms, chiffres) ne doivent pas devenir des réponses. */
export const EST_EXEMPLE = /^(exemples?|ex\.|illustrations?|cas pratique|application( num[ée]rique)?|exercices?|corrig[ée]s?)(?!\p{L})/iu;

/** Un fait qui contient surtout des données chiffrées d'un exemple (au moins 3 nombres). */
const DONNEES_CHIFFREES = (f: string) => (f.match(/\d+(?:[.,]\d+)?/g) ?? []).length >= 3;

export const horsMatiere = (s: string) => HORS_MATIERE.test(s);

/** Mots qui ne terminent jamais une phrase : une ligne qui finit ainsi a été coupée (retour à la ligne du PDF). */
const MOT_DE_LIAISON = /(?<!\p{L})(de|des|du|la|le|les|l'|d'|un|une|et|ou|à|au|aux|en|par|pour|sur|dans|avec|sans|que|qui|dont|où|est|sont|son|sa|ses|ce|cette|ces|on|il|elle|ne|si|car|mais|donc|soit|comme|the|a|an|of|to|and|or|in|on|for|with|by|be|is|are|we|should|that|which)$/iu;
/** Références bibliographiques : éditeur, collection, édition, année entre parenthèses… */
const BIBLIO = /(?<!\p{L})(wiley|springer|dunod|economica|pearson|elsevier|cambridge university|oxford university|press|éd\.|ed\.|edition|édition|isbn|r[ée]f[ée]rences?|chapitre \d|chapter \d|pp?\. ?\d)(?!\p{L})|\(\d{4}\)/iu;
const paires = (f: string, a: string, b: string) => f.split(a).length - 1 === f.split(b).length - 1;

/**
 * Le fait est-il une vraie phrase, utilisable telle quelle comme réponse ou affirmation ? Écarte les morceaux de
 * phrase (ligne coupée par le PDF : commence par une minuscule ou finit par « de », « une », « should be »…), les
 * titres numérotés (« 6. Questions de cours »), les références bibliographiques, et les formules mal fermées.
 */
export function phraseComplete(f: string): boolean {
  const t = f.trim();
  if (t.split(/\s+/).length < 4) return false;
  if (/^[a-zà-ÿα-ω]/.test(t)) return false; // suite d'une phrase commencée à la ligne d'avant
  if (/^\d+(\.\d+)*[.)]?\s/.test(t)) return false; // titre numéroté
  if (/[,:;(\-–—/«]$/.test(t) || MOT_DE_LIAISON.test(t.replace(/[.\s]+$/, ""))) return false;
  if (/(\.\s*){2,}$|…$|\[\s*…?\s*\]$/.test(t)) return false; // points de suspension : texte tronqué
  if (BIBLIO.test(t)) return false;
  if (!paires(t, "(", ")") || !paires(t, "[", "]") || !paires(t, "«", "»") || (t.split("$").length - 1) % 2 !== 0) return false;
  return true;
}

/** Clé d'unicité d'une question : énoncé + bonne réponse (deux QCM sur la même notion mais avec une autre bonne réponse sont distincts). */
export const qkey = (q: { enonce: string; choix: string[]; correct_index: number }) => `${q.enonce}||${q.choix[q.correct_index]}`;

export function factsOf(p: SrcPage): string[] {
  const lines = p.texte.split("\n").map((l) => l.trim()).filter(Boolean);
  const bullets = lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim());
  // slide d'exemple ou administrative : aucune question (on interroge sur la méthode, pas sur les données)
  if (EST_EXEMPLE.test(p.notion ?? "") || EST_EXEMPLE.test(lines[0] ?? "") || horsMatiere(lines[0] ?? "")) return [];
  const facts = bullets.length ? bullets : lines.slice(1).filter((l) => l.length >= 30);
  return facts
    .map((f) => f.replace(/\s+/g, " ").trim())
    .filter((f) => f.length >= 20 && f.length <= MAX_FACT && !horsMatiere(f) && !DONNEES_CHIFFREES(f) && phraseComplete(f));
}

export type GenOptions = {
  kind: "new" | "revision";
  count: number;
  pages: SrcPage[]; // pages dont on tire les questions, par ordre de priorité
  pool: SrcPage[]; // toutes les pages du cours (distracteurs)
  used: Set<string>; // clés (qkey) des questions déjà posées dans la saison
  seed: number;
  round: number; // numéro de tentative de génération (varie les faits choisis)
  typeOffset?: number;
};

export const MARQUE_VF = "Vrai ou faux : ";

/** Prépare une seule fois les faits du cours (texte + forme normalisée) : évite de tout recalculer à chaque question. */
function indexPool(pool: SrcPage[]) {
  const facts: { f: string; n: string; notion: string }[] = [];
  const seenN = new Set<string>();
  for (const p of pool) for (const f of factsOf(p)) {
    const n = norm(f);
    if (seenN.has(n)) continue; // un même fait n'est proposé qu'une fois comme distracteur
    seenN.add(n);
    facts.push({ f, n, notion: p.notion });
  }
  return facts;
}

export function generateQuestions(o: GenOptions): GenQuestion[] {
  const rand = rng(o.seed + o.round * 7919);
  const out: GenQuestion[] = [];
  const maxLayer = Math.max(0, ...o.pages.map((p) => factsOf(p).length));
  const seen = new Set<string>();
  const all = indexPool(o.pool);
  const order = new Int32Array(all.length);

  /** Jusqu'à 3 distracteurs tirés au hasard (mélange partiel de Fisher-Yates : on s'arrête dès qu'on en a 3). */
  const pickDistractors = (notion: string, srcNorm: string, factNorm: string): string[] => {
    for (let i = 0; i < order.length; i++) order[i] = i;
    const res: string[] = [];
    for (let i = 0; i < order.length && res.length < 3; i++) {
      const j = i + Math.floor(rand() * (order.length - i));
      const k = order[j]; order[j] = order[i]; order[i] = k;
      const c = all[k];
      if (c.notion !== notion && c.n !== factNorm && !srcNorm.includes(c.n)) res.push(c.f);
    }
    return res;
  };

  for (let layer = 0; layer < maxLayer && out.length < o.count; layer++) {
    for (const page of o.pages) {
      if (out.length >= o.count) break;
      const facts = factsOf(page);
      if (!facts.length) continue;
      const fact = facts[(layer + o.round) % facts.length];
      const key = page.id + "|" + fact;
      if (seen.has(key)) continue;
      seen.add(key);

      const distinct = pickDistractors(page.notion, norm(page.texte), norm(fact));
      const wantVF = ((o.typeOffset ?? 0) + out.length) % 5 === 4 || distinct.length < 3;
      if (distinct.length < 1) continue;
      const title = page.notion;
      const ref = `slide ${page.numero}`;
      const source = { document_id: page.document_id, pages: [page.numero], page_ids: [page.id] };
      let q: GenQuestion;
      if (wantVF) {
        const vrai = rand() < 0.5;
        const shown = vrai ? fact : distinct[0];
        q = {
          type: "vrai_faux", kind: o.kind,
          enonce: `${MARQUE_VF}« ${title} » : ${shown}`,
          choix: ["Vrai", "Faux"], correct_index: vrai ? 0 : 1,
          explication: vrai ? `Vrai (${ref}) : ${fact}` : `Faux. D'après la ${ref}, à propos de « ${title} » : ${fact}`,
          source, notion: title,
        };
      } else {
        const choices = shuffled([fact, ...distinct.slice(0, 3)], rand);
        q = {
          type: "qcm", kind: o.kind,
          enonce: `À propos de « ${title} », quelle affirmation est correcte ?`,
          choix: choices, correct_index: choices.indexOf(fact),
          explication: `Bonne réponse (${ref}, « ${title} ») : ${fact}`,
          source, notion: title,
        };
      }
      // l'énoncé d'un QCM ne varie que par le titre : on le rend unique en ajoutant la notion quand elle se répète
      // même notion deux fois le même jour (peu de slides) : on distingue les énoncés
      if (q.type === "qcm" && out.some((x) => x.enonce === q.enonce)) q.enonce = q.enonce.replace(/ \?$/, ` ? (point ${layer + 1})`);
      if (o.used.has(qkey(q)) || out.some((x) => qkey(x) === qkey(q))) continue;
      out.push(q);
    }
  }
  return out;
}

export function validateTechnical(q: GenQuestion, used: Set<string>): string | null {
  if (!q.enonce || q.enonce.length > 500) return "énoncé invalide";
  if (q.type === "qcm" && (q.choix.length !== 4 || new Set(q.choix.map(norm)).size !== 4)) return "4 choix distincts requis";
  if (q.type === "vrai_faux" && (q.choix.length !== 2 || q.choix[0] !== "Vrai" || q.choix[1] !== "Faux")) return "choix vrai/faux invalides";
  if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index >= q.choix.length) return "correct_index hors bornes";
  if (used.has(qkey(q))) return "doublon de question";
  return null;
}

export const QCM_PAR_JOUR_MIN = Math.round(CONFIG.QUESTIONS_PAR_JOUR * CONFIG.RATIO_QCM);
