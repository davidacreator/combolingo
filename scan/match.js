/* ComboLingo Companion — card matching.
   Takes the raw text the camera read and finds which deck card it is. */
(function (root) {
  'use strict';

  var DIACRITICS = /[\u0300-\u036f]/g;

  function norm(s) {
    if (!s) return '';
    var t = String(s).normalize('NFD').replace(DIACRITICS, '');
    t = t.toLowerCase();
    t = t.replace(/[\u2019'\u0060\u00b4\u02bc]/g, '');
    t = t.replace(/[^a-z0-9\u00df\u00e6\u00f8\u00e5\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/g, ' ');
    return t.trim().replace(/\s+/g, ' ');
  }

  function squash(s) {
    return norm(s).replace(/\s+/g, '');
  }

  function lev(a, b) {
    if (a === b) return 0;
    var al = a.length, bl = b.length;
    if (!al) return bl;
    if (!bl) return al;
    var prev = new Array(bl + 1), cur = new Array(bl + 1), i, j;
    for (j = 0; j <= bl; j++) prev[j] = j;
    for (i = 1; i <= al; i++) {
      cur[0] = i;
      for (j = 1; j <= bl; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[bl];
  }

  function ratio(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var m = Math.max(a.length, b.length);
    return 1 - lev(a, b) / m;
  }

  function isCJK(s) {
    return /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(s);
  }

  var LANG_WORDS = {
    ES: ['spanish', 'espanol', 'esp'],
    FR: ['french', 'francais', 'fra'],
    IT: ['italian', 'italiano', 'ita'],
    DE: ['german', 'deutsch', 'deu'],
    EN: ['english', 'eng'],
    JA: ['japanese', 'nihongo', 'jpn'],
    ZH: ['chinese', 'mandarin', 'zhongwen', 'zho'],
    DA: ['danish', 'dansk', 'dan'],
    PIC: ['picture']
  };

  /* The language code printed on a card, read as a standalone capitalised token.
     "LEO ES 2" -> ES. A lowercase "es" inside a word never counts. */
  function langHint(raw) {
    var upper = String(raw || '');
    var codes = ['ES', 'FR', 'IT', 'DE', 'EN', 'JA', 'ZH', 'DA'];
    for (var i = 0; i < codes.length; i++) {
      var re = new RegExp('(^|[^A-Z])' + codes[i] + '([^A-Z]|$)');
      if (re.test(upper)) return codes[i];
    }
    return null;
  }

  function aliasesFor(card) {
    var out = [];
    var word = norm(card.word);
    var say = norm(card.say);
    var gloss = norm(card.gloss);
    if (word) out.push({ text: word, weight: 1, role: 'word' });
    if (say) {
      out.push({ text: say, weight: 1.05, role: 'say' });
      var joined = say.replace(/\s+/g, '');
      if (joined !== say) out.push({ text: joined, weight: 1.0, role: 'say' });
    }
    /* a gloss is shared by every language's card for that meaning, so it can only
       break a tie between them, never carry a card on its own */
    if (gloss) out.push({ text: gloss, weight: 0.74, role: 'gloss' });
    if (word && /\s/.test(word)) out.push({ text: word.replace(/\s+/g, ''), weight: 0.95, role: 'word' });
    return out;
  }

  function buildIndex(cards) {
    return cards.map(function (card) {
      return { card: card, aliases: aliasesFor(card) };
    });
  }

  function scoreText(text, alias) {
    var a = alias.text;
    if (!a) return 0;
    var minLen = isCJK(a) ? 1 : 3;
    if (a.length < minLen) return 0;
    if (text === a) return 1;

    var tokens = text.split(' ');
    var tokenIdx = tokens.indexOf(a);
    if (tokenIdx !== -1) {
      /* a whole-token hit is the strong signal; the role of the alias sets how
         much it is worth (word 1, reading 0.95, gloss 0.74) */
      var base = alias.role === 'gloss' ? 0.80 : (alias.role === 'say' ? 0.93 : 0.95);
      return base;
    }
    if (a.length >= 4 && text.indexOf(a) !== -1) return alias.role === 'gloss' ? 0.72 : (alias.role === 'say' ? 0.85 : 0.88);
    if (isCJK(a) && text.indexOf(a) !== -1) return 0.88;

    var best = 0;
    var n = a.split(' ').length;
    for (var w = 1; w <= Math.min(tokens.length, n + 1); w++) {
      for (var i = 0; i + w <= tokens.length; i++) {
        var chunk = tokens.slice(i, i + w).join(' ');
        var r = ratio(chunk, a);
        if (r > best) best = r;
      }
    }
    return best * 0.9;
  }

  function best(rawText, index, opts) {
    opts = opts || {};
    var text = norm(rawText);
    if (!text) return { card: null, score: 0 };
    var hint = opts.langHint || null;
    var top = null;
    var second = 0;
    for (var i = 0; i < index.length; i++) {
      var entry = index[i];
      var card = entry.card;
      var s = 0;
      for (var j = 0; j < entry.aliases.length; j++) {
        var alias = entry.aliases[j];
        var sc = scoreText(text, alias) * alias.weight;
        /* the card prints its word at the top, so the earliest hit in the read text
           is the likeliest one: "leo" beats a "book" that only turns up in the example */
        var at = text.indexOf(alias.text);
        if (at !== -1) {
          var posBonus = alias.role === 'word' ? 0.06 : (alias.role === 'say' ? 0.05 : 0);
          sc += posBonus * (1 - at / Math.max(1, text.length));
        }
        /* two letters match half the deck: only a whole-token hit counts, and softly */
        if (!isCJK(alias.text) && alias.text.length <= 2) sc = Math.min(sc, 0.7);
        if (sc > 1) sc = 1;
        if (sc > s) s = sc;
      }
      if (hint && card.lang === hint) s += 0.06;
      if (hint && card.lang !== hint && card.lang !== 'PIC') s -= 0.02;
      if (!top || s > top.score) {
        if (top) second = top.score;
        top = { card: card, score: s };
      } else if (s > second) {
        second = s;
      }
    }
    if (!top) return { card: null, score: 0 };
    top.second = second;
    top.text = text;
    return top;
  }

  var api = { norm: norm, squash: squash, ratio: ratio, lev: lev, buildIndex: buildIndex, best: best, langHint: langHint, aliasesFor: aliasesFor };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CLMatch = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
