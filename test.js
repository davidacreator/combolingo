// Node test harness for the ComboLingo rules engine.
const path = require('path');
const engine = require('./engine.js');
const deck = require('./deck.json');

const byId = {};
deck.cards.forEach(c => { byId[c.id] = c; });
const B = (...ids) => ids.map(id => {
  if (!byId[id]) throw new Error('unknown card ' + id);
  return byId[id];
});
const opts = { minCards: deck.minCards, handLimit: deck.handLimit };

const cases = [
  { name: 'Spanish mono, full NP', cards: B('ES-P1', 'ES-V1', 'ES-D1', 'ES-D2', 'ES-N1'), legal: true, score: 24, note: 'face 8 + ES 2x8' },
  { name: 'Spanish + French NP', cards: B('ES-P1', 'ES-V1', 'FR-D1', 'FR-D2', 'FR-N1'), legal: true, score: 24, note: 'face 8 + ES 2x3 + FR 2x5' },
  { name: 'Pronoun clash', cards: B('ES-P2', 'ES-V1', 'ES-D1', 'ES-D2', 'ES-N1'), legal: false, field: 'PRONOUN' },
  { name: 'Agreement clash', cards: B('ES-P1', 'ES-V1', 'FR-D1', 'FR-D2', 'ES-N2'), legal: false, field: 'AGREEMENT' },
  { name: 'Tense clash with time marker', cards: B('ES-P1', 'ES-V1', 'ES-C2', 'ES-D1', 'ES-D2', 'ES-N1'), legal: false, field: 'TENSE' },
  { name: 'Past verb with past marker', cards: B('ES-P1', 'ES-V3', 'ES-C2', 'ES-D1', 'ES-D2', 'ES-N1'), legal: true, score: 27, note: 'face 9 + ES 2x9' },
  { name: 'Japanese frame B with particles', cards: B('JA-P1', 'JA-C1', 'JA-D1', 'JA-N1', 'JA-C2', 'JA-V1'), legal: true, score: 24, note: 'face 8 + JA 2x8' },
  { name: 'Japanese frame B, no particles', cards: B('JA-P1', 'JA-D1', 'JA-N1', 'JA-V1'), legal: true, score: 18, note: 'face 6 + JA 2x6' },
  { name: 'German verb-second legal', cards: B('DE-P1', 'DE-V1', 'DE-D1', 'DE-D2', 'DE-N1'), legal: true, score: 24, note: 'face 8 + DE 2x8' },
  { name: 'German verb at 5 in frame B', cards: B('DE-P1', 'DE-D1', 'DE-D2', 'DE-N1', 'DE-V1'), legal: false, field: 'SLOT', note: 'R7 breach' },
  { name: 'German case clash', cards: B('DE-P1', 'DE-V1', 'DE-D1', 'DE-D2', 'DE-N3'), legal: false, field: 'AGREEMENT' },
  { name: 'Japanese verb plus English verb', cards: B('EN-P1', 'EN-V1', 'JA-D1', 'JA-N1', 'JA-V1'), legal: false, field: 'VERB' },
  { name: 'English + Japanese frame B', cards: B('EN-P1', 'JA-D1', 'JA-N1', 'JA-V1'), legal: true, score: 16, note: 'face 6 + JA 2x5, no English read' },
  { name: 'Slot inversion', cards: B('ES-P1', 'ES-V1', 'ES-N1', 'ES-D1', 'ES-D2'), legal: false, field: 'SLOT' },
  { name: 'Two clauses, seven-card hand', cards: B('ES-P1', 'ES-V1', 'ES-C1', 'ES-P2', 'ES-V2', 'ES-D1', 'ES-N1'), legal: true, score: 30, note: 'face 10 + ES 2x10' },
  { name: 'French needs its pronoun', cards: B('FR-V1', 'FR-D1', 'FR-D2', 'FR-N1'), legal: false, field: 'PRONOUN' },
  { name: 'Spanish pronoun licenses French verb', cards: B('ES-P1', 'FR-V1', 'FR-D1', 'FR-D2', 'FR-N1'), legal: true, score: 23, note: 'face 8 + ES 1x1 + FR 2x7' },
  { name: 'Conditional verb, no rarity bonus any more', cards: B('ES-P1', 'ES-V4', 'FR-D1', 'FR-D2', 'FR-N1'), legal: true, score: 24, note: 'face 8 + ES 2x3 + FR 2x5' },
  { name: 'English -s agreement', cards: B('EN-P1', 'EN-V3', 'EN-D1', 'EN-D2', 'EN-N1'), legal: false, field: 'PRONOUN' },
  { name: 'English glue sentence, no bonus', cards: B('EN-P1', 'EN-V1', 'EN-D1', 'EN-D2', 'EN-N1'), legal: true, score: 8, note: 'face 8, English pays no bonus' },
  { name: 'Connector at the start', cards: B('ES-C1', 'ES-P1', 'ES-V1', 'ES-D1', 'ES-D2', 'ES-N1'), legal: false, field: 'CONNECTOR' },
  { name: 'Hand limit is seven', cards: B('ES-P1', 'ES-V1', 'ES-D1', 'ES-D2', 'ES-N1', 'ES-C2', 'FR-D1', 'FR-N1'), legal: false, field: 'COUNT' },
  { name: 'Below the minimum', cards: B('ES-V1', 'ES-N1'), legal: false, field: 'COUNT' },
  { name: 'Italian pro-drop', cards: B('IT-P1', 'IT-V1', 'IT-D1', 'IT-D2', 'IT-N1'), legal: true, score: 24, note: 'face 8 + IT 2x8' },
  { name: 'Italian without pronoun', cards: B('IT-V1', 'IT-D1', 'IT-D2', 'IT-N1'), legal: true, score: 21, note: 'face 7 + IT 2x7' },

  // expressions
  { name: 'Fixed saying floats in a clause', cards: B('ES-P1', 'ES-V1', 'ES-E3', 'ES-D1', 'ES-N1'), legal: true, score: 24, note: 'face 8 incl. saying' },
  { name: 'A saying alone is not a clause', cards: B('ES-E3', 'EN-E3', 'ES-E4'), legal: false, field: 'VERB' },
  { name: 'Predicate expression carries the verb', cards: B('ES-E1', 'ES-D1', 'ES-N1'), legal: true, score: 24, note: 'face 6 + ES 3x6' },
  { name: 'Predicate expression and pronoun clash', cards: B('ES-P2', 'ES-E1', 'ES-D1', 'ES-N1'), legal: false, field: 'PRONOUN' },
  { name: 'English saying sits inside an English clause', cards: B('EN-P1', 'EN-V1', 'EN-E3', 'EN-D1', 'EN-N1'), legal: true, score: 8, note: 'face 8, no bonus' },

  // picture cards
  { name: 'Picture verb in English', cards: B('EN-P2', 'EN-I1', 'EN-D1', 'EN-N2'), legal: true, score: 7, note: 'face 7, no bonus' },
  { name: 'Picture noun and verb in Chinese', cards: B('ZH-P1', 'ZH-I2', 'ZH-D1', 'ZH-I1'), legal: true, score: 15, note: 'face 9 + ZH 2x3; pictures carry no language' },
  { name: 'Japanese picture verb, frame B', cards: B('JA-P1', 'JA-N1', 'JA-C2', 'JA-I1'), legal: true, score: 9, note: 'face 6 + JA 1x3; pictures carry no language' },
  { name: 'Translation pair, one card per language', cards: B('ES-P1', 'FR-P1'), legal: true, score: 1, translation: true, note: 'the same word in two languages scores one point' },
  { name: 'Two cards of one language are no translation', cards: B('ES-P1', 'ES-P2'), legal: false, field: 'COUNT' },
  { name: 'Punctuation floats in an English clause', cards: B('EN-P1', 'EN-V1', 'EN-D1', 'EN-D2', 'EN-N1', 'EN-PN1'), legal: true, score: 9, note: 'the full stop floats and adds its face value' }
];

// synthetic: a card with no A position forces the frame decision
const synthetic = Object.assign({}, byId['EN-N1'], { id: 'SYN-N', slot: { A: null, B: 4 } });
cases.push({ name: 'No frame A position for one card', cards: [byId['EN-P1'], byId['EN-V1'], synthetic], legal: false, field: 'SLOT' });

let fails = 0;
cases.forEach((c, i) => {
  const r = engine.evaluate(c.cards, opts);
  let ok = r.legal === c.legal;
  if (ok && c.field) ok = r.primary && r.primary.field === c.field;
  if (ok && c.score != null) ok = r.score === c.score;
  if (ok && c.translation) ok = !!r.translation;
  if (!ok) {
    fails++;
    console.log(`FAIL ${i + 1}. ${c.name}`);
    console.log(`   expected legal=${c.legal}${c.field ? ' field=' + c.field : ''}${c.score != null ? ' score=' + c.score : ''}`);
    console.log(`   got legal=${r.legal} score=${r.score} primary=${r.primary ? r.primary.field + ': ' + r.primary.message : '—'}`);
    if (c.note) console.log('   note: ' + c.note);
  } else {
    console.log(`ok   ${i + 1}. ${c.name} — ${r.legal ? 'legal ' + r.score : 'rejected ' + r.primary.field}`);
  }
});

/* deck shape */
const imgCards = deck.cards.filter(c => c.group === 'image');
if (imgCards.length !== 22) { fails++; console.log('FAIL image card count ' + imgCards.length); }
if (imgCards.some(c => !c.img || !c.word)) { fails++; console.log('FAIL an image card is missing its picture or its word'); }
const expr = deck.cards.filter(c => c.group === 'expression');
if (expr.length !== 34) { fails++; console.log('FAIL expression card count ' + expr.length); }
if (expr.filter(c => c.floats).length !== 17) { fails++; console.log('FAIL floating sayings ' + expr.filter(c => c.floats).length); }
if (deck.handLimit !== 7) { fails++; console.log('FAIL hand limit ' + deck.handLimit); }
if (deck.cards.length !== 309) { fails++; console.log('FAIL deck size ' + deck.cards.length); }
if (deck.cards.filter(function (c) { return c.punctuation; }).length !== 36) { fails++; console.log('FAIL punctuation cards ' + deck.cards.filter(function (c) { return c.punctuation; }).length); }

console.log(fails ? `\n${fails} failing` : '\nall cases pass');
process.exit(fails ? 1 : 0);
