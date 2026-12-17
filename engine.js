/* ComboLingo Card Ledger — rules engine.
   Pure functions, no DOM. Loaded by index.html and by the Node test harness. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ComboLingo = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var FIELDS = ['PRONOUN', 'TENSE', 'CONJUGATION', 'AGREEMENT', 'SLOT', 'CONTEXT', 'RULE'];
  var CONCRETE_TENSE = function (t) { return t && t !== '—' && t !== '*'; };
  var isWild = function (v) { return !v || v === '*'; };
  var hasAnyConcrete = function (a) {
    return !!a && (!isWild(a.gender) || !isWild(a.number) || !isWild(a.case));
  };

  function agreementLabel(a) {
    if (!a) return '—';
    var bits = [];
    if (!isWild(a.gender)) bits.push(a.gender);
    if (!isWild(a.number)) bits.push(a.number);
    if (!isWild(a.case)) bits.push(a.case);
    return bits.length ? bits.join(' ') : '—';
  }

  function slotLabel(slot) {
    if (!slot) return '—';
    var bits = [];
    if (slot.A != null) bits.push(slot.A + '·A');
    if (slot.B != null) bits.push(slot.B + '·B');
    return bits.length ? bits.join(' / ') : '—';
  }

  function ruleLabel(rule) {
    if (!rule || !rule.length) return '—';
    return rule.join('·');
  }

  function groupLabel(g) {
    return ({
      verb: 'Verb, finite', pronoun: 'Pronoun', noun: 'Noun',
      detadj: 'Determiner / adjective', connector: 'Connector / particle',
      phrase: 'Phrase', expression: 'Expression / saying',
      image: 'Picture card'
    })[g] || g;
  }

  function personLabel(p) {
    if (!p || p === '—') return '—';
    if (p === '*') return 'any';
    return p.split(',').map(function (x) {
      return ({ '1s': '1st singular', '2s': '2nd singular', '3s': '3rd singular',
        '1p': '1st plural', '2p': '2nd plural', '3p': '3rd plural' })[x] || x;
    }).join(' / ');
  }

  /* Compare two agreement bundles. null = wildcard pair (no agreement created).
     {ok:true} = concrete, compatible pair. {ok:false, why} = clash. */
  function compareAgreement(a, b) {
    if (!hasAnyConcrete(a) || !hasAnyConcrete(b)) return null;
    var names = [['gender', 'gender'], ['number', 'number'], ['case', 'case']];
    for (var i = 0; i < names.length; i++) {
      var k = names[i][0];
      var av = a[k], bv = b[k];
      if (isWild(av) || isWild(bv)) continue;
      if (av !== bv) {
        return { ok: false, why: k + ' ' + av + ' vs ' + bv };
      }
    }
    return { ok: true };
  }

  function framesFor(card) {
    var out = [];
    if (card.slot) {
      if (card.slot.A != null) out.push('A');
      if (card.slot.B != null) out.push('B');
    }
    return out;
  }


  /* A translation set: two or more cards that carry the same meaning in
     different languages. D W, 2026-12-17: "if they have one word in one
     language and then the same word in another language, they can submit
     those for the round and get a point or more." */
  function translationSet(cards) {
    if (!cards || cards.length < 2) return null;
    var gloss = null;
    var langs = [];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (!c || c.lang === 'PIC' || c.punctuation || c.img) return null;
      var g = String(c.gloss || '').toLowerCase()
        .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!g) return null;
      if (gloss == null) gloss = g;
      else if (g !== gloss) return null;
      if (langs.indexOf(c.lang) !== -1) return null;   /* one card per language */
      langs.push(c.lang);
    }
    if (!gloss || langs.length < 2) return null;
    return { gloss: cards[0].gloss, langs: langs };
  }

  function evaluate(cards, opts) {
    opts = opts || {};
    var minCards = opts.minCards == null ? 3 : opts.minCards;
    var handLimit = opts.handLimit == null ? 99 : opts.handLimit;
    var violations = [];
    var pairs = [];
    var clauses = [];
    var v = function (field, message, clause, cardIds) {
      violations.push({ field: field, message: message, clause: clause, cardIds: cardIds || [] });
    };

    if (!cards.length) {
      v('COUNT', 'Nothing is on the table yet. Add at least ' + minCards + ' cards.', 0, []);
      return finish(cards, violations, clauses, pairs, opts, minCards, handLimit);
    }

    if (cards.length > handLimit) {
      v('COUNT', 'A hand is ' + handLimit + ' cards; this build has ' + cards.length + '.', 0, []);
    }
    if (cards.length < minCards) {
      v('COUNT', 'A sentence needs at least ' + minCards + ' cards; this build has ' + cards.length + '.', 0, []);
    }

    /* A set of direct translations is a legal submission on its own: one
       point for every extra language beyond the first. */
    var tr = translationSet(cards);
    if (tr) {
      var tpoints = cards.length - 1;
      return {
        legal: true,
        translation: { gloss: tr.gloss, langs: tr.langs, points: tpoints },
        score: tpoints,
        breakdown: {
          face: cards.reduce(function (s2, c) { return s2 + (c.value || 0); }, 0),
          bonus: 0, bonusLangs: [], langCount: tr.langs.length, langs: tr.langs,
          mono: false, pairCount: tpoints, translation: true
        },
        violations: [], clauses: [], pairs: [], primary: null,
        oneLine: 'Translation — ' + tr.gloss + ' in ' + tr.langs.join(', '),
        minCards: minCards, handLimit: handLimit, checks: []
      };
    }

    /* Split into clauses at clause-joining connectors. Particles and time
       markers float inside the clause they sit in. */
    var segments = [];
    var current = [];
    var lastWasJoiner = false;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var joiner = c.group === 'connector' && c.connectorType === 'clause';
      if (joiner) {
        if (current.length === 0) {
          v('CONNECTOR', '"' + c.word + '" joins nothing on its left.', segments.length + 1, [c.id]);
        } else {
          segments.push(current);
          current = [];
        }
        lastWasJoiner = true;
      } else {
        current.push(c);
        lastWasJoiner = false;
      }
    }
    if (lastWasJoiner) {
      v('CONNECTOR', 'The sentence ends on a connector; it joins nothing on its right.', segments.length + 1, []);
    }
    if (current.length) segments.push(current);

    segments.forEach(function (seg, si) {
      evalClause(seg, si + 1, v, pairs, clauses);
    });

    return finish(cards, violations, clauses, pairs, opts, minCards, handLimit);
  }

  function evalClause(seg, clauseNo, v, pairs, clauses) {
    /* Connectors and fixed sayings float: they add face value and language
       count but carry no slot, no tense and no finite verb of their own. */
    var isFloat = function (c) { return c.group === 'connector' || c.floats; };
    var solid = seg.filter(function (c) { return !isFloat(c); });
    var floats = seg.filter(isFloat);
    var finite = solid.filter(function (c) { return c.finite; });
    var clue = { index: clauseNo, cards: seg.map(function (c) { return c.id; }), frame: null, slots: [] };

    if (finite.length === 0) {
      v('VERB', 'No finite verb in clause ' + clauseNo + '.', clauseNo, seg.map(function (c) { return c.id; }));
      clauses.push(clue);
      return;
    }
    if (finite.length > 1) {
      v('VERB', 'Two finite verbs in one clause: "' + finite[0].word + '" and "' + finite[1].word + '".', clauseNo, finite.map(function (c) { return c.id; }));
    }
    var verb = finite[0];

    /* --- frame + slot order --- */
    var coverage = ['A', 'B'].filter(function (f) {
      return solid.every(function (c) { return c.slot && c.slot[f] != null; });
    });
    var frame = null;
    if (!coverage.length) {
      var lost = solid.filter(function (c) { return !c.slot || (c.slot.A == null && c.slot.B == null); })[0];
      v('SLOT', 'No single frame fits the clause' + (lost ? ': "' + lost.word + '" has no slot in either frame' : '') + '.', clauseNo, lost ? [lost.id] : []);
      clauses.push(clue);
      return;
    }
    for (var fi = 0; fi < coverage.length; fi++) {
      var f = coverage[fi];
      var ok = true;
      for (var j = 1; j < solid.length; j++) {
        if (solid[j].slot[f] <= solid[j - 1].slot[f]) { ok = false; break; }
      }
      if (ok) { frame = f; break; }
    }
    if (!frame) {
      var f0 = coverage[0];
      var bad = null;
      for (var k = 1; k < solid.length; k++) {
        if (solid[k].slot[f0] <= solid[k - 1].slot[f0]) { bad = [solid[k - 1], solid[k]]; break; }
      }
      if (bad) {
        v('SLOT', '"' + bad[1].word + '" sits at ' + bad[1].slot[f0] + '·' + f0 +
          ' but arrives after "' + bad[0].word + '" at ' + bad[0].slot[f0] + '·' + f0 +
          '; slot positions must strictly increase.', clauseNo, [bad[0].id, bad[1].id]);
      } else {
        v('SLOT', 'The clause cannot be put into one frame with increasing slots.', clauseNo, []);
      }
      clauses.push(clue);
      return;
    }
    clue.frame = frame;
    clue.slots = solid.slice().sort(function (a, b) { return a.slot[frame] - b.slot[frame]; })
      .map(function (c) { return { id: c.id, pos: c.slot[frame] }; });

    /* --- R7: verb second --- */
    if (verb.rule && verb.rule.indexOf('R7') !== -1 && verb.slot[frame] !== 2) {
      v('SLOT', 'R7: "' + verb.word + '" must be the second element; in frame ' + frame +
        ' it sits at ' + verb.slot[frame] + '.', clauseNo, [verb.id]);
    }

    /* --- pronoun <-> verb --- */
    var pronouns = seg.filter(function (c) { return c.group === 'pronoun'; });
    if (pronouns.length > 1) {
      v('PRONOUN', 'Two subject pronouns in one clause: "' + pronouns[0].word + '" and "' + pronouns[1].word + '".', clauseNo, pronouns.map(function (c) { return c.id; }));
    } else if (pronouns.length === 1) {
      var p = pronouns[0];
      if (verb.pronoun && verb.pronoun !== '*') {
        var allowed = verb.pronoun.split(',');
        if (allowed.indexOf(p.pronoun) === -1) {
          v('PRONOUN', '"' + p.word + '" is ' + p.pronoun + ' but "' + verb.word + '" is conjugated for ' + verb.pronoun + '.', clauseNo, [p.id, verb.id]);
        } else {
          pairs.push({ kind: 'pronoun-verb', a: p.id, b: verb.id, points: 2 });
        }
      } else if (verb.pronoun === '*') {
        /* No person marking: nothing to satisfy, nothing created. */
      }
    } else {
      if (verb.rule && verb.rule.indexOf('R1') !== -1 && !verb.selfSubject) {
        v('PRONOUN', '"' + verb.word + '" needs a pronoun in its clause (R1); none is present.', clauseNo, [verb.id]);
      }
    }

    /* --- determiner / adjective agreement --- */
    var orderedForAgr = solid.slice().sort(function (a, b) { return a.slot[frame] - b.slot[frame]; });
    orderedForAgr.forEach(function (noun, idx) {
      if (noun.group !== 'noun') return;
      ['determiner', 'adjective'].forEach(function (kind) {
        var mod = null;
        for (var q = idx - 1; q >= 0; q--) {
          var cand = orderedForAgr[q];
          if (cand.group === 'detadj' && cand.detType === kind) { mod = cand; break; }
        }
        if (!mod) return;
        var cmp = compareAgreement(mod.agreement, noun.agreement);
        if (!cmp) return;
        if (cmp.ok) {
          pairs.push({ kind: kind + '-noun', a: mod.id, b: noun.id, points: 2 });
        } else {
          v('AGREEMENT', '"' + mod.word + '" is ' + agreementLabel(mod.agreement) + ' but "' +
            noun.word + '" is ' + agreementLabel(noun.agreement) +
            ' (' + cmp.why + ').', clauseNo, [mod.id, noun.id]);
        }
      });
    });

    /* --- one live tense --- */
    var liveTense = verb.tense;
    seg.forEach(function (c) {
      if (c === verb) return;
      if (!CONCRETE_TENSE(c.tense)) return;
      if (c.tense === liveTense) return;
      if (c.rule && c.rule.indexOf('R6') !== -1) return;
      v('TENSE', '"' + c.word + '" carries ' + c.tense + ' but the clause\'s verb "' +
        verb.word + '" is ' + liveTense + '.', clauseNo, [c.id, verb.id]);
    });

    clauses.push(clue);
  }

  function finish(cards, violations, clauses, pairs, opts, minCards, handLimit) {
    var legal = violations.length === 0;
    /* Picture cards carry no language at all, so they never count towards a
       language's bonus and never make a sentence "mono" on their own. */
    var langs = [];
    cards.forEach(function (c) { if (c.lang === 'PIC') return; if (langs.indexOf(c.lang) === -1) langs.push(c.lang); });
    var face = cards.reduce(function (s, c) { return s + (c.value || 0); }, 0);

    /* Points are the numbers printed on the cards. A second layer pays for
       reading the same sentence in another language present on the table:
       the highest value in that language times the total value of its cards.
       A language reads only if every one of its cards sits in a clause that
       resolved in that language's own order (SVO, or SOV for Japanese). */
    var bonus = 0;
    var bonusLangs = [];
    var homeFrame = function (l) { return l === 'JA' ? 'B' : 'A'; };
    if (legal) {
      var clauseOf = {};
      clauses.forEach(function (cl) {
        (cl.cards || []).forEach(function (id) { clauseOf[id] = cl; });
      });
      langs.forEach(function (l) {
        if (l === 'EN') return;
        var mine = cards.filter(function (c) { return c.lang === l; });
        if (!mine.length) return;
        var reads = mine.every(function (c) {
          var cl = clauseOf[c.id];
          /* a clause-joining connector belongs to no clause and carries no
             word order, so it never blocks a language's read */
          if (!cl) return true;
          return cl.frame === homeFrame(l);
        });
        if (!reads) return;
        var top = Math.max.apply(null, mine.map(function (c) { return c.value || 0; }));
        var sum = mine.reduce(function (s, c) { return s + (c.value || 0); }, 0);
        var b = top * sum;
        bonus += b;
        bonusLangs.push({ lang: l, top: top, sum: sum, bonus: b });
      });
    }

    var breakdown = {
      face: face, bonus: bonus, bonusLangs: bonusLangs,
      langCount: langs.length, langs: langs, mono: langs.length <= 1,
      pairCount: pairs.length
    };
    breakdown.total = legal ? face + bonus : 0;

    var primary = violations[0] || null;
    var result = {
      legal: legal,
      score: breakdown.total,
      breakdown: breakdown,
      violations: violations,
      clauses: clauses,
      pairs: pairs,
      primary: primary,
      oneLine: primary ? primary.field + ' — ' + primary.message : (legal ? 'Legal.' : ''),
      minCards: minCards,
      handLimit: handLimit,
      checks: [
        { id: 1, label: 'One finite verb per clause', field: 'VERB', ok: !violations.some(function (x) { return x.field === 'VERB'; }) },
        { id: 2, label: 'Same frame, slots strictly increase', field: 'SLOT', ok: !violations.some(function (x) { return x.field === 'SLOT' || x.field === 'CONNECTOR'; }) },
        { id: 3, label: 'Pronoun matches the conjugation', field: 'PRONOUN', ok: !violations.some(function (x) { return x.field === 'PRONOUN'; }) },
        { id: 4, label: 'Determiner and adjective agree', field: 'AGREEMENT', ok: !violations.some(function (x) { return x.field === 'AGREEMENT'; }) },
        { id: 5, label: 'One live tense per clause', field: 'TENSE', ok: !violations.some(function (x) { return x.field === 'TENSE'; }) }
      ]
    };
    return result;
  }

  return {
    evaluate: evaluate,
    FIELDS: FIELDS,
    agreementLabel: agreementLabel,
    slotLabel: slotLabel,
    ruleLabel: ruleLabel,
    groupLabel: groupLabel,
    personLabel: personLabel
  };
});
