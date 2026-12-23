// Research Agenda tagging (rule-based, no AI service). Plain JS with no imports so Node can import it too.
// Tags are computed live from title + abstract + keywords; only an administrator's manual correction is stored
// (record.agendaOverride), so the list never goes stale when a record is edited.

// The agenda list is our assumption (no official list was provided). `kw`: lower-case keyword stems, matched at the
// START of a word ("educat" → education, educator). A leading "=" means whole word only ("=ai").
export const AGENDAS = [
  { id: 'education', label: 'Education and Learning', color: '#1F3A93',
    kw: ['educat', 'learning', 'teach', 'curriculum', 'school', 'pedagog', 'classroom', 'literacy', 'tutor', 'k-12', 'instruction', 'mother tongue', 'blended', 'academic motivation'] },
  { id: 'health', label: 'Health and Wellness', color: '#2E7D4F',
    kw: ['health', 'nurs', 'patient', 'hospital', 'medic', 'clinical', 'infectious', 'chronic', 'illness', 'therap', 'rehabilitat', 'fitness', 'mental', 'hypertension', 'wellness', 'antimicrobial', 'antioxidant', 'anti-inflammatory', 'pharm', 'metabolic', 'exercise', 'burnout', 'stroke', 'inflammation'] },
  { id: 'ict', label: 'Information Technology, AI and Data', color: '#6B4FBB',
    kw: ['machine learning', 'artificial intelligence', '=ai', 'neural', 'deep learning', 'software', 'algorithm', 'data science', 'chatbot', 'language model', 'natural language', '=nlp', '=cnn', 'digital transformation', 'digital platform', 'mobile', 'information system', 'sentiment', 'edge device', 'automated', 'prediction', 'cyber', '=iot', 'computing', 'code-switch'] },
  { id: 'engineering', label: 'Engineering and Built Environment', color: '#B7791F',
    kw: ['engineer', 'structur', 'infrastructure', 'construction', 'building', 'architect', 'bridge', 'microgrid', 'photogrammetry', '=uav', 'drone', 'sensor', 'housing', 'urban planning', 'load forecasting', 'strain', 'cooling'] },
  { id: 'environment', label: 'Environment and Energy', color: '#0E8A7D',
    kw: ['environment', 'ecolog', 'climate', 'pollut', 'waste', 'water quality', 'river', '=bay', 'marine', 'sediment', 'microplastic', 'renewable', 'solar', 'energy', 'biodiversity', 'flood', 'disaster', 'coastal', 'emission', 'conservation', 'recycl', 'biochar', 'waterway', 'heavy metal'] },
  { id: 'business', label: 'Business, Finance and Economy', color: '#9B1B1B',
    kw: ['business', 'enterprise', 'msme', '=sme', 'smes', 'entrepreneur', 'financ', 'econom', 'market', 'consumer', 'brand', 'accounting', 'audit', 'payment', 'vendor', 'productivity', 'investment', 'wallet', 'workload', 'telework', 'human resource', 'engagement'] },
  { id: 'governance', label: 'Governance, Law and Public Policy', color: '#5C6B7A',
    kw: ['govern', 'public administration', 'policy', 'legal', '=law', 'court', 'justice', 'regulat', 'barangay', 'citizen', 'legislat', 'judicial', 'budget', 'property law', 'security', 'compliance', 'incident'] },
  { id: 'society', label: 'Culture, Language and Society', color: '#C8A12A',
    kw: ['cultur', 'language attitude', 'language use', 'linguistic', 'literature', 'identity', 'television', 'media', 'communication', 'social', 'communit', 'narrative', 'graphic novel', 'decoloniz', 'youth', 'indigenous', 'attitude'] },
  { id: 'science', label: 'Natural and Applied Sciences', color: '#2B6CB0',
    kw: ['chemi', 'biolog', 'phytochem', 'bioactive', 'compound', 'extract', 'microb', 'physic', 'mathemat', 'laborator', 'assay', 'pathogen', 'plant', 'molecular', 'biochem', 'colorimetric', 'bacteri', 'herb', 'natural product'] },
  { id: 'tourism', label: 'Tourism, Hospitality and Heritage', color: '#A6841C',
    kw: ['touris', 'hospitality', 'heritage', 'culinary', 'destination', 'hotel', 'restaurant', 'travel', 'intramuros', 'recreation'] },
];
export const GENERAL = { id: 'general', label: 'General / Unclassified', color: '#6B7280' }; // used when no keyword matches
export const AGENDA_OPTIONS = [...AGENDAS, GENERAL];
export const agendaLabel = (id) => (AGENDA_OPTIONS.find((a) => a.id === id) || GENERAL).label;

// Sustainability: a separate Yes/No flag, so a paper can be "Health and Wellness" AND sustainability-related.
const SUSTAIN_KW = ['sustainab', 'renewable', 'solar', 'climate', 'waste', 'recycl', 'biodiversity', 'emission', 'carbon', 'conservation', 'energy', 'green',
  'resilien', 'disaster risk', 'pollut', 'microplastic', 'water quality', 'ecolog', 'environment', 'circular', 'flood', 'biochar', 'microgrid', 'heavy metal', 'waterway', 'low-cost sensor'];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rx = new Map();
function pattern(k) {
  if (!rx.has(k)) rx.set(k, k.startsWith('=') ? new RegExp(`(^|[^a-z0-9])${esc(k.slice(1))}($|[^a-z0-9])`) : new RegExp(`(^|[^a-z0-9])${esc(k)}`));
  return rx.get(k);
}
const hits = (text, list) => list.filter((k) => pattern(k).test(text)).length;

// Weights: a hit in the title counts 3, in the keywords 2, in the abstract 1.
const score = (r, list) => {
  const t = (r.title || '').toLowerCase(); const k = (r.keywords || '').toLowerCase(); const a = (r.abstract || '').toLowerCase();
  return hits(t, list) * 3 + hits(k, list) * 2 + hits(a, list);
};

export function classify(r) {
  let best = GENERAL.id; let top = 0;
  AGENDAS.forEach((a) => { const s = score(r, a.kw); if (s > top) { top = s; best = a.id; } }); // ties keep the earlier agenda
  return { agenda: best, sustainable: score(r, SUSTAIN_KW) >= 2 };
}

// The tag shown everywhere: the administrator's correction when there is one, otherwise the rule-based result.
// `agendaTag` is the same result already worked out by the API.
export function agendaOf(r) {
  if (r.agendaTag) return r.agendaTag;
  const o = r.agendaOverride;
  if (o) return { agenda: o.agenda, sustainable: !!o.sustainable, manual: true };
  return { ...classify(r), manual: false };
}
