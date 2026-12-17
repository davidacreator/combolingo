/* ComboLingo Card Ledger — UI */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var TURNS_PER_ROUND = 4;
  var SEATS = [
    { key: 's', cls: 'seat-s', name: 'Player 1', dir: 'south' },
    { key: 'w', cls: 'seat-w', name: 'Player 2', dir: 'west' },
    { key: 'n', cls: 'seat-n', name: 'Player 3', dir: 'north' },
    { key: 'e', cls: 'seat-e', name: 'Player 4', dir: 'east' }
  ];
  /* D W, 2026-12-17: the English flag is split diagonally — the Union Jack with the Stars and Stripes */
  var FLAGS = { ES: 'es', FR: 'fr', IT: 'it', DE: 'de', EN: 'en', JA: 'jp', ZH: 'cn', DA: 'dk' };
  function flagHTML(l) {
    var f = FLAGS[l];
    return f ? '<img class="flag" src="assets/flags/' + f + '.png" alt="" width="18" height="12"> ' : '';
  }
  var LANG_NAMES = { ES: 'Spanish', FR: 'French', IT: 'Italian', DE: 'German', EN: 'English', JA: 'Japanese', ZH: 'Chinese', PIC: 'Picture', DA: 'Danish' };
  var CTX_ABBR = { neutral: 'neu', informal: 'inf', formal: 'fml', polite: 'pol', written: 'wrt' };
  var TENSE_ABBR = { PRES: 'PRE', PAST: 'PST', FUT: 'FUT', COND: 'CND', SUBJ: 'SBJ', IMP: 'IMP', '—': '—', '*': 'any' };

  var deck = null;
  var shuffled = null;   /* the deck's display order, reshuffled on every load */
  var HAND = 7;
  var game = null;
  var roundNo = 0;
  var bestTurn = 0;
  var showAllCards = true;   /* the left panel always shows the whole deck */
  var byId = {};
  var build = [];
  var dragId = null, dragFrom = null;
  var turnStart = [];   /* the sentence as it stood when this turn began */
  var attempts = [];
  var roundTotal = 0;
  var longest = 0;
  var langFilter = 'ALL';
  var LANG_ON = {};          /* D W, 2026-12-17: the languages in play; the whole game uses only these */
  var groupFilter = 'all';
  var query = '';
  var lastStamp = '';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function clamp(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  function conjShort(c) {
    if (!c || c === '—') return '—';
    if (/^irregular/.test(c)) return 'irr';
    var head = c.split(' (')[0];
    return clamp(head, 6);
  }

  function slotShort(card) {
    var s = card.slot || {};
    if (s.A == null && s.B == null) return '—';
    if (s.A != null && s.B != null) return s.A === s.B ? s.A + '·AB' : s.A + 'A/' + s.B + 'B';
    return (s.A != null ? s.A + '·A' : s.B + '·B');
  }

  function agrShort(card) {
    var a = card.agreement;
    if (!a) return '—';
    var bits = [];
    if (a.gender && a.gender !== '*') bits.push(a.gender);
    if (a.number && a.number !== '*') bits.push(a.number);
    if (a.case && a.case !== '*') bits.push(a.case.charAt(0));
    return bits.length ? bits.join('·') : '—';
  }

  function cardFieldValue(card, field) {
    switch (field) {
      case 'PRONOUN': return ComboLingo.personLabel(card.pronoun);
      case 'TENSE': return card.tense;
      case 'CONJUGATION': return card.conj;
      case 'AGREEMENT': return ComboLingo.agreementLabel(card.agreement);
      case 'SLOT': return ComboLingo.slotLabel(card.slot) + (card.slot && (card.slot.A != null || card.slot.B != null) ? ' · ' + (card.slot.A != null && card.slot.B != null ? 'both frames' : card.slot.A != null ? 'frame A' : 'frame B') : '');
      case 'CONTEXT': return card.context;
      case 'RULE': return ComboLingo.ruleLabel(card.rule);
    }
    return '';
  }

  /* The seven-field strip is off every card face by D W's call: the card
     shows its word, how to say it and one full example sentence. The fields
     still ride on the card data, so the ledger rules exactly as before. */
  function stripHTML() { return ''; }

  /* One full sentence in the card's own language, the card's own word marked. */
  function rubyHTML(word, map) {
    if (!map) return esc(word);
    return map.map(function (p) { return '<ruby>' + esc(p[0]) + '<rt>' + esc(p[1]) + '</rt></ruby>'; }).join('');
  }

  function exHTML(c) {
    var ex = c && c.example;
    if (!ex || !ex.text) return '';
    var t = ex.text, w = ex.word || '', k = t.toLowerCase().indexOf(String(w).toLowerCase());
    var body = k < 0 ? esc(t)
      : esc(t.slice(0, k)) + '<mark class="exword">' + esc(t.substr(k, w.length)) + '</mark>' + esc(t.slice(k + w.length));
    var say = ex.say ? '<span class="exsay">“' + esc(ex.say) + '”</span>' : '';
    /* the English of the sentence sits in brackets right after it */
    var enx = ex.en ? '<span class="exen">(' + esc(ex.en) + ')</span>' : '';
    return '<span class="exline"><em class="exlead">Example:</em> “' + body + '”</span>' + say + enx;
  }

  function cssLang(l) { return 'lang-' + l; }

  /* ---------------- deck ---------------- */
  function stampDeckIndexes() {
    if (!deck || !deck.cards) return;
    deck.cards.forEach(function (c, i) { c.deckIndex = i; });
  }

  function validateDeck(data) {
    var errs = [];
    if (!data || !Array.isArray(data.cards)) errs.push('No "cards" array.');
    else {
      if (!data.cards.length) errs.push('The deck is empty.');
      data.cards.forEach(function (c, i) {
        var where = 'Card ' + (i + 1) + (c && c.id ? ' (' + c.id + ')' : '');
        if (!c || !c.id) { errs.push(where + ': missing id.'); return; }
        ['lang', 'group', 'word', 'value', 'pronoun', 'tense', 'conj', 'context', 'rule', 'slot'].forEach(function (k) {
          if (c[k] === undefined || c[k] === null) errs.push(where + ': missing ' + k + '.');
        });
        if (c.slot && c.slot.A == null && c.slot.B == null && c.group !== 'connector' && c.group !== 'expression') {
          errs.push(where + ': no slot in either frame.');
        }
      });
    }
    return errs;
  }

  function loadDeck(data) {
    var errs = validateDeck(data);
    if (errs.length) {
      alert('That deck cannot be loaded:\n\n' + errs.slice(0, 6).join('\n') + (errs.length > 6 ? '\n…' : ''));
      return false;
    }
    deck = data;
    byId = {};
    deck.cards.forEach(function (c) { byId[c.id] = c; });
    stampDeckIndexes();
    shuffleOrder();   /* a fresh order every load; the filters still cut it */
    build = []; attempts = []; roundTotal = 0; longest = 0; bestTurn = 0;
    if (!deck.minCards) deck.minCards = 3;
    HAND = deck.handLimit || 7;
    $('factCards').textContent = deck.cards.length;
    $('factLangs').textContent = Object.keys(deck.cards.reduce(function (m, c) { if (c.lang !== 'PIC') m[c.lang] = 1; return m; }, {})).length;
    $('factHand').textContent = HAND;
    if ($('deckname')) $('deckname').textContent = deck.name || 'Loaded deck';
    buildLangChips();
    buildGroupFilter();
    buildCatLegend();
    renderRuleCodes();
    startRound();
    return true;
  }

  function scopeCards() {
    if (!game || showAllCards) return deck.cards;
    var hand = game.hands[game.active];
    return deck.cards.filter(function (c) { return hand.indexOf(c.id) !== -1; });
  }

  /* D W, 2026-12-17: "within the drop-down menu, select and deselect the
     languages that will be included in the library for the game being played" —
     a tick list of languages; unticking one removes its cards everywhere */
  function langList() {
    var seen = {};
    deck.cards.forEach(function (c) { if (c.lang !== 'PIC') seen[c.lang] = 1; });
    return Object.keys(seen).sort();
  }
  function initLangOn() {
    var list = langList();
    var any = false;
    list.forEach(function (l) { if (LANG_ON[l]) any = true; });
    if (!any) list.forEach(function (l) { LANG_ON[l] = true; });
  }
  function langOnCount() {
    var n = 0, total = 0;
    langList().forEach(function (l) { total++; if (LANG_ON[l]) n++; });
    return { on: n, total: total };
  }
  function applyLangSelection() {
    if (!game) return;
    /* cards of a language that is now off leave the hands, the table and the pack */
    game.parked = game.parked || [];
    SEATS.forEach(function (s2, i) {
      var h = game.hands[i];
      for (var k = h.length - 1; k >= 0; k--) {
        var c = byId[h[k]];
        if (c && c.lang !== 'PIC' && !LANG_ON[c.lang]) { game.parked.push(h[k]); h.splice(k, 1); }
      }
    });
    for (var b = build.length - 1; b >= 0; b--) {
      var cb = byId[build[b]];
      if (cb && cb.lang !== 'PIC' && !LANG_ON[cb.lang]) { game.parked.push(build[b]); build.splice(b, 1); }
    }
    var keep = [];
    game.pool.forEach(function (id) { var c2 = byId[id]; if (c2 && (c2.lang === 'PIC' || LANG_ON[c2.lang])) keep.push(id); else game.parked.push(id); });
    game.pool = keep;
    for (var j = game.parked.length - 1; j >= 0; j--) {
      var cp = byId[game.parked[j]];
      if (cp && (cp.lang === 'PIC' || LANG_ON[cp.lang])) game.pool.push(game.parked.splice(j, 1)[0]);
    }
    game.pool = shuffle(game.pool);
    SEATS.forEach(function (s2, i) {
      var h = game.hands[i];
      while (h.length < HAND && game.pool.length) h.push(game.pool.shift());
    });
  }
  function buildLangChips() {
    var host = $('langfilter');
    if (!host) return;
    initLangOn();
    var list = langList();
    var counts = {};
    scopeCards().forEach(function (c) { counts[c.lang] = (counts[c.lang] || 0) + 1; });
    var c = langOnCount();
    var label = c.on === c.total ? 'All languages' : c.on === 0 ? 'No languages' : list.filter(function (l) { return LANG_ON[l]; }).map(function (l) { return l; }).join(' · ');
    host.innerHTML = '<button type="button" class="btn small langpick-btn" id="langpickBtn" aria-expanded="false">' + esc(label) + ' ▾</button>' +
      '<div class="langmenu" id="langmenu" hidden>' +
      list.map(function (l) {
        return '<label class="langopt"><input type="checkbox" data-lang="' + l + '"' + (LANG_ON[l] ? ' checked' : '') + '>' +
          '<span>' + (LANG_NAMES[l] || l) + ' (' + (counts[l] || 0) + ')</span></label>';
      }).join('') + '</div>';
    var btn = $('langpickBtn'), menu = $('langmenu');
    if (btn && menu) {
      btn.onclick = function () {
        var open = menu.hidden;
        menu.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      Array.prototype.forEach.call(menu.querySelectorAll('input[data-lang]'), function (box) {
        box.onchange = function () {
          LANG_ON[box.getAttribute('data-lang')] = box.checked;
          applyLangSelection();
          render();
        };
      });
    }
  }

  function buildGroupFilter() {
    var sel = $('groupfilter');
    sel.innerHTML = '<option value="all">All groups</option>';
    var seen = {};
    deck.cards.forEach(function (c) { seen[c.group] = 1; });
    Object.keys(seen).forEach(function (g) {
      var o = document.createElement('option');
      o.value = g;
      o.textContent = ComboLingo.groupLabel(g);
      sel.appendChild(o);
    });
    sel.value = groupFilter;
  }

  function buildCatLegend() {
    var el = $('catlegend');
    if (!el) return;
    var seen = {};
    deck.cards.forEach(function (c) { seen[c.group] = 1; });
    el.innerHTML = '<span class="catlegendlabel">Category</span>' + Object.keys(seen).map(function (g) {
      return '<span class="catkey cat-' + g + '"><i></i>' +
        esc(ComboLingo.groupLabel(g).split(' ')[0].toLowerCase()) + '</span>';
    }).join('');
  }

  function cardFace(c) {
    if (c.img) {
      return '<span class="wordline pic"><img class="cardimg" src="' + esc(c.img) + '" alt="" aria-hidden="true" loading="lazy"></span>';
    }
    /* D W, 2026-12-17: "put the English bracketed translation of every word or
       phrase immediately after it" — ford (table), then the sound of the word */
    return '<span class="wordline"><b class="' + (c.lang === 'JA' ? 'jp' : c.lang === 'ZH' ? 'cn' : '') + '">' + rubyHTML(c.word, c.sayMap) + '</b>' +
      '<span class="gloss">(' + esc(c.gloss) + ')</span>' +
      (c.say ? '<span class="say">“' + esc(c.say) + '”</span>' : '') +
      '</span>';
  }

  /* one card, drawn once: the Library and the hand show exactly the same face
     (D W, 2026-12-17: "the cards in the rows are the same design as the library") */
  var deckMode = 'cards';
  try { if (localStorage.getItem('combolingo.deckmode') === '52') deckMode = '52'; } catch (e) {}
  /* D W, 2026-12-17 (voice): "add a view next to 52 deck called colour, and when
     you click this colour view it shows the version of all the cards we just had
     in the previous update" — the colour face: three quarters of the card in the
     language's colour, the last quarter in the card's group colour. */
  var colourMode = false;
  try { if (localStorage.getItem('combolingo.colourmode') === 'on') colourMode = true; } catch (e) {}
  function paintColourMode() {
    document.body.classList.toggle('colourview', colourMode);
    var b = $('colourModeBtn');
    if (!b) return;
    b.setAttribute('aria-pressed', colourMode ? 'true' : 'false');
    b.textContent = colourMode ? 'Colour · on' : 'Colour';
  }
  var SUITS = [['♠', 'spades'], ['♦', 'diamonds'], ['♥', 'hearts'], ['♣', 'clubs']];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function deckMark(c, flip) {
    if (deckMode !== '52') return '';
    var i = c.deckIndex || 0;
    var suit = SUITS[Math.floor(i / 13) % 4];
    var rank = RANKS[i % 13];
    return '<span class="pcmark ' + suit[1] + (flip ? ' flip' : '') + '"' +
      (flip ? ' aria-hidden="true"' : ' aria-label="' + rank + ' of ' + suit[1] + '"') + '>' + rank + suit[0] + '</span>';
  }

  function cardInner(c) {
    /* D W, 2026-12-17 (voice): "make sure that the word is right in the middle
       of the card and then you can put the English translation in brackets right
       below it. You can put the pronunciation inverted commas word just next to
       it on the right... the image and the example... and the bottom strip
       colour and the word type at the very bottom of the card." */
    var foot = '<span class="dc-foot"><span>' + esc(ComboLingo.groupLabel(c.group).split(' ')[0].toLowerCase()) + '</span></span>';
    var top = '<span class="dc-top">' +
      deckMark(c) +
      (c.img ? '' : '<span class="langtag">' + flagHTML(c.lang) + c.lang + '</span>') +
      '<span class="valuebadge">' + c.value + '</span>' +
      '</span>';
    if (c.img) {
      return '<span class="band l"></span>' + top +
        '<span class="wordline pic"><img class="cardimg" src="' + esc(c.img) + '" alt="" aria-hidden="true" loading="lazy"></span>' +
        '<span class="wordgloss picgloss">(' + esc(c.gloss) + ')</span>' +
        foot + stripHTML(c) + deckMark(c, true) + '<span class="band c"></span>';
    }
    return '<span class="band l"></span>' + top +
      '<span class="wordblock">' +
        '<span class="wordwrap">' +
          '<b class="wordmain ' + (c.lang === 'JA' ? 'jp' : c.lang === 'ZH' ? 'cn' : '') + '">' + rubyHTML(c.word, c.sayMap) + '</b>' +
          (c.say ? '<span class="wordsay">“' + esc(c.say) + '”</span>' : '') +
        '</span>' +
        '<span class="wordgloss">(' + esc(c.gloss) + ')</span>' +
      '</span>' +
      '<span class="cardlow">' +
        (c.art ? '<span class="artwrap"><img class="cardart" src="' + esc(c.art) + '" alt="" loading="lazy"></span>' : '<span class="artwrap"></span>') +
        '<span class="cardtext">' + exHTML(c) + '</span>' +
      '</span>' +
      foot + stripHTML(c) + deckMark(c, true) + '<span class="band c"></span>';
  }

  function renderRuleCodes() {
    var dl = $('rulecodes');
    var codes = deck.ruleCodes || {};
    dl.innerHTML = Object.keys(codes).map(function (k) {
      return '<dt>' + esc(k) + '</dt><dd>' + esc(codes[k]) + '</dd>';
    }).join('');
  }

  function shuffleOrder() {
    var ids = deck.cards.map(function (c) { return c.id; });
    for (var i = ids.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }
    shuffled = ids;
  }

  function filteredCards() {
    var q = query.trim().toLowerCase();
    var pos = {};
    (shuffled || []).forEach(function (id, i) { pos[id] = i; });
    return deck.cards.slice().sort(function (a, b) {
      return (pos[a.id] == null ? 0 : pos[a.id]) - (pos[b.id] == null ? 0 : pos[b.id]);
    }).filter(function (c) {
      if (c.lang !== 'PIC' && !LANG_ON[c.lang]) return false;
      if (groupFilter !== 'all' && c.group !== groupFilter) return false;
      if (q) {
        var hay = (c.word + ' ' + c.gloss + ' ' + c.lang + ' ' + c.conj).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function renderDeck() {
    var hand = game ? game.hands[game.active] : null;
    var list = filteredCards().filter(function (c) {
      return !hand || showAllCards || hand.indexOf(c.id) !== -1;
    });
    /* D W, 2026-12-12 (voice): "increase the size of the cards by about 100% and
       make sure they proportionally look like the shape of a poker card" — the
       library is a grid of 2.5 by 3.5 cards now, a proper deck to fan through. */
    var html = list.map(function (c) {
      var used = build.indexOf(c.id) !== -1;
      var owned = !hand || hand.indexOf(c.id) !== -1;
      return '<button class="deckcard lang-' + c.lang + ' cat-' + c.group + (used ? ' used' : '') + (owned ? '' : ' dim') + '" draggable="true" data-id="' + c.id + '"' + (used ? ' aria-disabled="true"' : '') +
        ' title="' + (c.img ? 'Picture card · value ' + c.value
          : esc(c.word + ' — ' + c.gloss + ' · ' + LANG_NAMES[c.lang] + ' · value ' + c.value + ' · ' + ComboLingo.groupLabel(c.group))) + '">' +
        cardInner(c) +
        '</button>';
    }).join('');
    $('decklist').innerHTML = html;
    $('emptylist').hidden = list.length > 0;
    Array.prototype.forEach.call($('decklist').querySelectorAll('.deckcard'), function (b) {
      /* a card is moved by dragging it only — a click never takes it away (D W, 2026-12-17) */
      b.addEventListener('dragstart', function (e) {
        if (!game || game.hands[game.active].indexOf(b.getAttribute('data-id')) === -1) { e.preventDefault(); return; }
        dragId = b.getAttribute('data-id');
        dragFrom = null;
        if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (err) {} }
      });
    });
  }

  /* ---------------- build ---------------- */
  function addCard(id) {
    if (!byId[id]) return;
    if (game && game.done) return;
    if (build.indexOf(id) !== -1) return;
    if (build.length >= HAND) return;
    build.push(id);
    render();
  }

  function removeAt(i) {
    if (i < 0 || i >= build.length) return;
    build.splice(i, 1);
    render();
  }

  function move(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= build.length) return;
    var tmp = build[i]; build[i] = build[j]; build[j] = tmp;
    render();
  }

  function currentResult() {
    return ComboLingo.evaluate(build.map(function (id) { return byId[id]; }), {
      minCards: deck.minCards, handLimit: deck.handLimit
    });
  }

  function render() {
    buildLangChips();
    renderDeck();
    renderBuild();
    renderSeats();
    var r = currentResult();
    renderVerdict(r);
    renderLesson(r);
    renderLog();
    renderStats();
    var who = game ? SEATS[game.active].name : '';
    $('tablehint').textContent = game && game.done
      ? 'Round ' + roundNo + ' is complete'
      : who + ' to play · ' + build.length + ' of ' + HAND + ' placed';
    $('paneltitle').textContent = 'Library';
    $('handhint').textContent = deck ? deck.cards.filter(function (c) { return c.lang === 'PIC' || LANG_ON[c.lang]; }).length + ' cards in play' : '';

    $('undoBtn').disabled = !build.length;
    $('clearBtn').disabled = !build.length;
    $('endturnBtn').disabled = !build.length || !game || game.done;
  }

  /* Four rows of seven slots, one row per player — D W's board (2026-12-17).
     A card the player has placed in the sentence shows as a free slot; the
     rest of the row is their hand, in the order they dragged it into. */
  var exampleOut = null;   /* { row, score, cards } from the last Generate */

  /* D W, 2026-12-17: "create a fifth row... call this Example and when you
     click Generate it generates an example of a phrase, or at least the best
     scoring phrase, from that row... from either 1, 2, 3 or 4 you get to choose" */
  function bestExample(row) {
    if (!game || !byId || !deck) return null;
    var hand = (game.hands[row] || []).map(function (id) { return byId[id]; })
      .filter(function (c) { return c && build.indexOf(c.id) === -1; });
    var limit = Math.min(deck.handLimit || 7, hand.length);
    var minCards = deck.minCards || 3;
    if (hand.length < minCards) return null;
    var used = hand.map(function () { return false; });
    var cur = [], best = null;
    var opts = { minCards: minCards, handLimit: deck.handLimit || 7 };
    function check() {
      var r = ComboLingo.evaluate(cur.slice(), opts);
      if (r.legal && (!best || r.score > best.score || (r.score === best.score && cur.length < best.cards.length))) {
        best = { score: r.score, cards: cur.slice(), result: r };
      }
    }
    (function rec() {
      if (cur.length >= minCards) check();
      if (cur.length >= limit) return;
      for (var i = 0; i < hand.length; i++) {
        if (used[i]) continue;
        used[i] = true; cur.push(hand[i]);
        rec();
        cur.pop(); used[i] = false;
      }
    })();
    return best;
  }

  function exampleHTML() {
    var sel = '<select id="exRowSel" aria-label="Which row to draw the example from">' +
      SEATS.map(function (s2, i) {
        return '<option value="' + i + '"' + (exampleOut && exampleOut.row === i ? ' selected' : '') + '>' + esc(s2.name) + '</option>';
      }).join('') + '</select>';
    var out = '';
    if (exampleOut && exampleOut.cards && exampleOut.cards.length) {
      out = '<div class="exresult">' + exampleOut.cards.map(function (c) {
        return '<span class="excard lang-' + c.lang + ' cat-' + c.group + '"><span class="band l"></span><b>' + esc(c.word) + '</b><i>(' + esc(c.gloss) + ')</i><span class="band c"></span></span>';
      }).join('') + '<span class="exscore">' + exampleOut.score + ' points</span></div>';
    } else if (exampleOut && exampleOut.none) {
      out = '<div class="exresult"><span class="exnone">That row has no legal phrase yet.</span></div>';
    }
    return '<div class="row example-row" id="exampleRow" data-row="ex">' +
      '<div class="rowlab"><span class="rowname">Example</span></div>' +
      '<div class="exwrap">' + sel +
        '<button class="btn" id="exGo" type="button">Generate</button>' + out +
      '</div></div>';
  }

  function renderSeats() {
    var host = $('rows');
    if (!host) return;
    host.innerHTML = exampleHTML() + SEATS.map(function (s, i) {
      var hand = game ? game.hands[i] : [];
      var active = !!game && !game.done && game.active === i;
      var slots = '';
      for (var k = 0; k < HAND; k++) {
        var id = hand[k];
        var c = id ? byId[id] : null;
        if (c && build.indexOf(c.id) !== -1) { c = null; }   /* it is on the table now */
        if (!c) { slots += '<div class="slot empty"></div>'; continue; }
        slots += '<div class="slot filled deckcard lang-' + c.lang + ' cat-' + c.group + '"' +
          ' draggable="' + (active ? 'true' : 'false') + '" data-id="' + c.id + '" data-row="' + i + '" data-slot="' + k + '">' +
          cardInner(c) +
          '</div>';
      }
      return '<div class="row' + (active ? ' active' : '') + (game && game.done ? ' done' : '') + '" data-row="' + i + '">' +
        '<div class="rowlab"><span class="rowname">' + s.name + '</span>' +
        '<span class="rowscore">' + (game ? game.scores[i] : 0) + '</span>' +
        (active ? '<span class="rowbadge">to play</span>' : '') + '</div>' +
        '<div class="rowslots" data-row="' + i + '">' + slots + '</div></div>';
    }).join('');
    bindRowEvents();
  }

  function bindRowEvents() {
    var host = $('rows');
    if (!host) return;
    var exGo = $('exGo'), exSel = $('exRowSel');
    if (exGo) exGo.addEventListener('click', function () {
      var row = exSel ? parseInt(exSel.value, 10) : 0;
      var best = bestExample(row);
      exampleOut = best ? { row: row, score: best.score, cards: best.cards } : { row: row, none: true };
      render();
    });
    if (exSel) exSel.addEventListener('change', function () {
      if (!exampleOut) return;
      exampleOut = null;
      render();
    });
    Array.prototype.forEach.call(host.querySelectorAll('.slot.filled'), function (el) {
      /* D W, 2026-12-17: "when you click a card it disappears. Please remove that
         feature... when you click and drag it over another it swaps places with
         another card from that row specifically" */
      el.addEventListener('dragstart', function (e) {
        dragId = el.getAttribute('data-id');
        dragFrom = parseInt(el.getAttribute('data-slot'), 10);
        if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (err) {} }
      });
    });
    Array.prototype.forEach.call(host.querySelectorAll('.rowslots'), function (rowEl) {
      var row = parseInt(rowEl.getAttribute('data-row'), 10);
      rowEl.addEventListener('dragover', function (e) { e.preventDefault(); });
      rowEl.addEventListener('drop', function (e) {
        e.preventDefault();
        if (!game || row !== game.active) return;
        if (dragFrom == null) {
          /* a card dragged in from the Library */
          var libId = dragId;
          dragId = null;
          if (libId) addCard(libId);
          return;
        }
        var dropEl = e.target && e.target.closest ? e.target.closest('[data-slot]') : null;
        var to = dropEl ? parseInt(dropEl.getAttribute('data-slot'), 10) : NaN;
        if (isNaN(to)) to = game.hands[row].length;
        var hand = game.hands[row];
        var from = dragFrom;
        if (from < 0 || from >= hand.length || isNaN(to) || to < 0 || to >= hand.length || from === to) { dragFrom = null; return; }
        var tmp = hand[from];
        hand[from] = hand[to];
        hand[to] = tmp;
        dragFrom = null;
        render();
      });
    });
  }

  function renderBuild() {
    var strip = $('buildstrip');
    if (!strip) return;
    if (!build.length) {
      strip.innerHTML = '<div class="buildempty" id="buildempty"><p>Place cards here in the order they are spoken.</p>' +
        '<p class="sub">A sentence of three or more cards, or the same word in two languages for translation points.</p></div>';
      return;
    }
    strip.innerHTML = build.map(function (id, i) {
      var c = byId[id];
      return '<div class="bc lang-' + c.lang + ' cat-' + c.group + '" draggable="true" data-index="' + i + '" data-id="' + id + '" tabindex="0">' +
        '<button class="remove" type="button" title="Remove" aria-label="Remove ' + esc(c.word) + '">×</button>' +
        '<span class="band l"></span>' +
        '<div class="bctop">' +
        (c.img ? '<img class="bcimg" src="' + esc(c.img) + '" alt="" aria-hidden="true">'
          : '<span class="bcword' + (c.lang === 'JA' ? ' jp' : c.lang === 'ZH' ? ' cn' : '') + '">' + rubyHTML(c.word, c.sayMap) + '</span>') +
        (c.img ? '' : '<span class="bclang">' + flagHTML(c.lang) + c.lang + '</span>') + '</div>' +
        (c.img || !c.art ? '' : '<span class="artwrap"><img class="cardart" src="' + esc(c.art) + '" alt="" loading="lazy"></span>') +
        (c.say && !c.img ? '<div class="bcsay">“' + esc(c.say) + '”</div>' : '') +
        (c.img ? '' : '<div class="bcgloss">(' + esc(c.gloss) + ')</div>') +
        (c.img ? '' : exHTML(c)) +
        '<div class="bcmeta">' + (c.img ? '' : '<span class="slotbadge">' + esc(slotShort(c)) + '</span>') +
        '<span class="bcvalue">face ' + c.value + '</span>' +
        '<span class="arrows"><button class="arrow" type="button" data-dir="-1" aria-label="Move left" title="Move left">‹</button>' +
        '<button class="arrow" type="button" data-dir="1" aria-label="Move right" title="Move right">›</button></span></div>' +
        '<span class="band c"></span>' +
        '</div>';
    }).join('');

    Array.prototype.forEach.call(strip.querySelectorAll('.bc'), function (el) {
      var i = parseInt(el.getAttribute('data-index'), 10);
      el.querySelector('.remove').addEventListener('click', function (e) { e.stopPropagation(); removeAt(i); });
      Array.prototype.forEach.call(el.querySelectorAll('.arrow'), function (a) {
        a.addEventListener('click', function (e) {
          e.stopPropagation();
          move(i, parseInt(a.getAttribute('data-dir'), 10));
        });
      });
      el.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', String(i));
        e.dataTransfer.effectAllowed = 'move';
        el.classList.add('dragging');
      });
      el.addEventListener('dragend', function () { el.classList.remove('dragging'); });
      el.addEventListener('dragover', function (e) {
        e.preventDefault();
        var rect = el.getBoundingClientRect();
        var after = (e.clientX - rect.left) > rect.width / 2;
        el.classList.toggle('dropafter', after);
        el.classList.toggle('dropbefore', !after);
      });
      el.addEventListener('dragleave', function () { el.classList.remove('dropafter', 'dropbefore'); });
      el.addEventListener('drop', function (e) {
        e.preventDefault();
        el.classList.remove('dropafter', 'dropbefore');
        var from = parseInt(e.dataTransfer.getData('text/plain'), 10);
        var rect = el.getBoundingClientRect();
        var after = (e.clientX - rect.left) > rect.width / 2;
        var to = i + (after ? 1 : 0);
        if (isNaN(from)) return;
        if (from === to || from === to - 1) return;
        var moved = build.splice(from, 1)[0];
        if (from < to) to--;
        build.splice(to, 0, moved);
        render();
      });
    });
  }

  function renderVerdict(r) {
    var empty = build.length === 0;
    var who = game ? SEATS[game.active].name : 'the player';
    $('score').textContent = empty ? '0' : (r.legal ? r.score : '0');
    var carried = empty ? 0 : build.filter(function (id) { return turnStart.indexOf(id) === -1; }).length;
    var label = 'points this turn';
    if (!empty) {
      if (!r.legal) label = 'no legal sentence, no points';
      else if (r.translation) label = 'translation points for ' + who;
      else if (build.length > carried && carried > 0) label = 'points for ' + who + ' — ' + carried + ' of these cards were already on the table';
      else label = 'points for ' + who;
    }
    $('scorelabel').textContent = label;

    var clash = $('clash');
    if (!empty && !r.legal && r.primary) {
      clash.hidden = false;
      $('clashfield').textContent = r.primary.field;
      $('clashtext').textContent = r.primary.message;
    } else {
      clash.hidden = true;
    }

    // breakdown
    var bd = r.breakdown;
    var pills = [];
    if (empty) {
      pills.push('<span class="pill zero">Place at least ' + deck.minCards + ' cards to score</span>');
    } else if (!r.legal) {
      pills.push('<span class="pill"><b>' + bd.face + '</b> face value on the table</span>');
      pills.push('<span class="pill zero">illegal build · <b>0</b> points</span>');
    } else if (r.translation) {
      pills.push('<span class="pill loud"><b>' + r.score + '</b> translation point' + (r.score === 1 ? '' : 's') + '</span>');
      pills.push('<span class="pill">“' + esc(r.translation.gloss) + '” in ' + r.translation.langs.join(', ') + '</span>');
      pills.push('<span class="pill zero">one card per language · the cards leave the table</span>');
    } else {
      pills.push('<span class="pill"><b>' + bd.face + '</b> card points</span>');
      if (bd.bonusLangs.length) {
        bd.bonusLangs.forEach(function (l) {
          pills.push('<span class="pill loud"><b>+' + l.bonus + '</b> ' + l.lang + ' bonus (' + l.top + ' × ' + l.sum + ')</span>');
        });
      } else {
        pills.push('<span class="pill zero">no language bonus yet</span>');
      }
      pills.push('<span class="pill"><b>' + r.score + '</b> total</span>');
    }
    $('breakdown').innerHTML = pills.join('');

    // highlight clashing cells
    var clashIds = {};
    if (!empty && !r.legal && r.primary) (r.primary.cardIds || []).forEach(function (id) { clashIds[id] = 1; });
    var bstrip = $('buildstrip');
    if (bstrip) Array.prototype.forEach.call(bstrip.querySelectorAll('.bc'), function (el) {
      var id = el.getAttribute('data-id');
      var bad = clashIds[id];
      el.classList.toggle('clash', !!bad);
      if (bad) {
        var field = r.primary.field;
        Array.prototype.forEach.call(el.querySelectorAll('.cell'), function (cell) {
          cell.classList.toggle('clash', cell.getAttribute('data-field') === field);
        });
      }
    });

    // five checks
    var checks = $('checks');
    if (empty) {
      checks.innerHTML = r.checks.map(function (c) {
        return '<li><span class="dot"></span><span>' + c.label + '</span><span class="fieldtag">' + c.field + '</span></li>';
      }).join('');
    } else {
      checks.innerHTML = r.checks.map(function (c) {
        var cls = c.ok ? 'ok' : 'fail';
        var note = '';
        if (!c.ok) {
          var v = r.violations.filter(function (x) { return x.field === c.field || (c.field === 'SLOT' && x.field === 'CONNECTOR'); })[0];
          if (v) note = '<span class="checknote">' + esc(v.message) + '</span>';
        }
        return '<li class="' + cls + '"><span class="dot"></span><span>' + esc(c.label) + note + '</span><span class="fieldtag">' + c.field + '</span></li>';
      }).join('');
    }
  }

  /* ---------------- one-language lesson ---------------- */
  function oneLanguage(cards) {
    var out = [];
    cards.forEach(function (c) {
      var g = String(c.gloss || '').trim();
      if (!g) return;
      if (c.group === 'pronoun') { out.push(g); return; }
      if (c.group === 'verb') {
        var prev = out.length ? out[out.length - 1] : '';
        var first = g.split(' ')[0].toLowerCase();
        if (prev && first === prev.toLowerCase()) g = g.split(' ').slice(1).join(' ');
        out.push(g);
        return;
      }
      if (c.group === 'connector' && !/^(and|but)$/i.test(g)) { out.push('(' + g + ')'); return; }
      out.push(g);
    });
    /* a repeated noun reads once ("this book book" is the same book) */
    var dedup = [];
    out.forEach(function (w) {
      if (!dedup.length || dedup[dedup.length - 1].toLowerCase() !== String(w).toLowerCase()) dedup.push(w);
    });
    var x = dedup.join(' ').replace(/\s+/g, ' ').trim();
    if (!x) return '';
    return x.charAt(0).toUpperCase() + x.slice(1) + '.';
  }

  /* every attempt gets the same sentence read in one language, so the player
     can see what the mix is actually saying before the rules name a clash */
  function renderLesson(r) {
    var el = $('lesson');
    if (!el) return;
    if (!build.length) {
      el.innerHTML = '<span class="lessonhead">Lesson</span>' +
        '<p class="lessonnote">Place a card and the same sentence appears here in one language, with the grammar it leans on.</p>';
      return;
    }
    var cards = build.map(function (id) { return byId[id]; });
    if (r.translation) {
      var langsTr = r.translation.langs.map(function (l) {
        var c = cards.filter(function (x) { return x.lang === l; })[0];
        return (c ? esc(c.word) + ' (' + l + ')' : l);
      });
      el.innerHTML = '<span class="lessonhead">Translation set</span>' +
        '<p class="one"><span class="olabel">Same meaning</span> “' + esc(r.translation.gloss) + '”</p>' +
        '<p class="lessonnote">' + langsTr.join(' · ') + ' — a card of the same meaning in each language. A translation set scores one point for every language beyond the first, and the cards leave the table, so the next player starts a fresh sentence.</p>';
      return;
    }
    var one = oneLanguage(cards);
    var langs = [];
    cards.forEach(function (c) { if (langs.indexOf(c.lang) === -1) langs.push(c.lang); });
    var html = '<span class="lessonhead">One-language lesson</span>';
    html += '<p class="one"><span class="olabel">' + (langs.length > 1 ? 'Read as one language' : 'This sentence') + '</span> ' + esc(one || '—') + '</p>';
    var note = '';
    if (r.legal) {
      var names = r.breakdown.bonusLangs.map(function (l) { return l.lang; });
      if (names.length) {
        note = 'The sentence reads in ' + names.join(', ') + '; each pays its highest card × the total of that language\'s cards (' +
          r.breakdown.bonusLangs.map(function (l) { return l.lang + ' ' + l.top + '×' + l.sum + ' = ' + l.bonus; }).join(', ') + ').';
      } else {
        note = 'It reads in English only, so the card points are all it earns. One card from another language the sentence can read in opens a bonus.';
      }
    } else if (r.primary) {
      note = 'In one language it would still have to get the ' + r.primary.field.toLowerCase() + ' right: ' + r.primary.message;
    }
    html += '<p class="lessonnote">' + esc(note) + '</p>';
    var verb = cards.filter(function (c) { return c.finite; })[0];
    if (verb) {
      html += '<p class="lessongram"><b>' + esc(verb.word) + '</b> ' + esc(verb.say ? '“' + verb.say + '”' : '') + ' = ' + esc(verb.gloss) +
        ' · ' + esc(verb.pronoun === '*' ? 'any person' : verb.pronoun) + ' · ' + esc(verb.tense) +
        (verb.conj && verb.conj !== '—' ? ' · ' + esc(verb.conj) : '') + '</p>';
    }
    el.innerHTML = html;
  }

  function renderStats() {
    /* the round panel is gone; the guard keeps the stats call safe */
    var total = game ? game.scores.reduce(function (a, b) { return a + b; }, 0) : 0;
    if ($('roundTotal')) $('roundTotal').textContent = total;
    if (!$('turnCount')) return;
    $('turnCount').textContent = Math.min(attempts.length, TURNS_PER_ROUND);
    $('longestRun').textContent = bestTurn;
    $('roundno').textContent = roundNo || 1;
    var pips = '';
    for (var i = 0; i < TURNS_PER_ROUND; i++) {
      var a = attempts[i];
      pips += '<i class="' + (a ? (a.legal ? 'legal' : 'rejected') + ' ' + SEATS[a.player].key : '') + '"></i>';
    }
    $('turnpips').innerHTML = pips;
    var note = $('roundnote');
    if (!note) return;
    if (game && game.done) {
      var top = Math.max.apply(null, game.scores);
      var winners = game.scores.map(function (s2, i2) { return s2 === top ? SEATS[i2].name : null; }).filter(Boolean);
      note.hidden = false;
      note.textContent = top === 0
        ? 'No legal sentence this round — deal again and take another run at it.'
        : (winners.length > 1 ? 'Round drawn: ' + winners.join(' and ') + ' on ' + top + ' points.'
          : winners[0] + ' wins the round on ' + top + ' points.');
    } else {
      note.hidden = true;
      note.textContent = '';
    }
  }

  function renderLog() {
    var log = $('log');
    if (!log) return;
    if (!attempts.length) {
      log.innerHTML = '<p class="empty" id="logempty">No turns yet. Each player places three or more cards from their hand and ends the turn.</p>';
      return;
    }
    log.innerHTML = attempts.map(function (a) {
      var words = a.ids.map(function (id) { return '<b>' + esc(byId[id] ? byId[id].word : id) + '</b>'; }).join(' · ');
      var who = SEATS[a.player] ? SEATS[a.player].name : '';
      var why = a.legal
        ? (a.translation
          ? 'translation · ' + esc(a.translation.gloss) + ' in ' + a.translation.langs.join(', ')
          : a.bd.face + ' points' + (a.bd.bonusLangs.length
            ? ' + ' + a.bd.bonusLangs.map(function (l) { return l.lang + ' ' + l.bonus; }).join(' + ')
            : ' · no language bonus'))
        : a.oneLine;
      return '<div class="attempt">' +
        '<div class="attempthead"><span class="attemptno">T' + a.turn + ' · ' + esc(who) + '</span>' +
        '<span class="attempttag ' + (a.legal ? 'legal' : 'rejected') + '">' + (a.legal ? 'legal' : 'rejected') + '</span>' +
        '<span class="attemptscore">' + (a.legal ? a.score + ' pts' : '0 pts') + '</span></div>' +
        '<div class="attemptcards">' + words + '</div>' +
        '<div class="attemptwhy"' + (a.legal ? ' style="color:var(--muted)"' : '') + '>' + esc(why) + '</div>' +
        '</div>';
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  function endTurn() {
    if (!game || game.done || !build.length) return;
    /* Only the cards placed since the turn began count as this player's own;
       everything already on the table belongs to earlier players. */
    var pending = build.filter(function (id) { return turnStart.indexOf(id) === -1; });
    if (!pending.length) return;
    var r = currentResult();
    var player = game.active;
    attempts.push({
      turn: game.turn + 1,
      player: player,
      ids: build.slice(),
      own: pending.slice(),
      legal: r.legal,
      score: r.legal ? r.score : 0,
      oneLine: r.oneLine || 'Legal.',
      translation: r.translation || null,
      bd: r.breakdown
    });
    if (r.legal) {
      /* A sentence that stays legitimate stays on the table, and the player
         who extends it scores every card in it — the earlier players' cards
         plus their own. */
      game.scores[player] += r.score;
      roundTotal += r.score;
      bestTurn = Math.max(bestTurn, r.score);
      longest = Math.max(longest, build.length);
      pending.forEach(function (id) { game.owner[id] = player; });
      game.hands[player] = game.hands[player].filter(function (id) { return pending.indexOf(id) === -1; });
      /* a translation set is spent when it scores: it does not stay on the
         table for the next player to extend */
      if (r.translation) build = [];
    } else {
      /* A broken sentence takes this player's new cards back; the table
         returns to the sentence it had before the turn. */
      build = turnStart.slice();
    }
    topUpHand(player);
    turnStart = build.slice();
    game.turn += 1;
    if (game.turn >= TURNS_PER_ROUND) {
      game.done = true;
    } else {
      game.active = game.turn;
    }
    render();
  }

  /* Every seat plays with seven cards every turn: after the turn's cards leave
     the hand, the same seat is dealt back up to the hand limit. No seat is ever
     dealt more than the hand limit in a single turn. */
  function topUpHand(player) {
    if (!game || !game.pool) return;
    var dealt = 0;
    var hand = game.hands[player];
    while (hand.length < HAND && dealt < HAND && game.pool.length) {
      hand.push(game.pool.shift());
      dealt += 1;
    }
    game.dealtThisTurn = dealt;
  }

  function newRound() {
    if (game && !game.done && attempts.length &&
      !window.confirm('Deal a new round? This round\'s turns and points are cleared.')) return;
    roundNo += 1;
    startRound();
  }

  /* ---------------- the round ---------------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function startRound() {
    if (!deck) return;
    if (!roundNo) roundNo = 1;
    initLangOn();
    var pool = shuffle(deck.cards.filter(function (c) { return c.lang === 'PIC' || LANG_ON[c.lang]; }).map(function (c) { return c.id; }));
    var hands = [[], [], [], []];
    for (var i = 0; i < TURNS_PER_ROUND * HAND; i++) hands[i % TURNS_PER_ROUND].push(pool.shift());
    /* every seat needs at least one card that can carry a clause */
    hands.forEach(function (h) {
      var hasFinite = h.some(function (id) { return byId[id].finite; });
      if (hasFinite) return;
      for (var k = 0; k < pool.length; k++) {
        if (!byId[pool[k]].finite) continue;
        var loose = h.map(function (id, ix) { return byId[id].finite ? -1 : ix; })
          .filter(function (ix) { return ix >= 0; })[0];
        if (loose == null) break;
        var donor = pool.splice(k, 1)[0];
        pool.push(h[loose]);
        h[loose] = donor;
        break;
      }
    });
    game = {
      hands: hands,
      owner: {},
      scores: [0, 0, 0, 0],
      active: 0,
      turn: 0,
      done: false,
      pool: pool,
      dealtThisTurn: 0
    };
    build = []; turnStart = []; attempts = []; roundTotal = 0; longest = 0; bestTurn = 0;
    render();
  }

  /* ---------------- events ---------------- */
  $('search').addEventListener('input', function (e) {
    query = e.target.value;
    renderDeck();
  });
  $('groupfilter').addEventListener('change', function (e) {
    groupFilter = e.target.value;
    renderDeck();
  });
  $('undoBtn').addEventListener('click', function () {
    if (build.length) removeAt(build.length - 1);
  });
  $('clearBtn').addEventListener('click', function () {
    build = []; render();
  });
  $('endturnBtn').addEventListener('click', endTurn);
  var deckModeBtn = $('deckModeBtn');
  function paintDeckModeBtn() {
    if (!deckModeBtn) return;
    deckModeBtn.setAttribute('aria-pressed', deckMode === '52' ? 'true' : 'false');
    deckModeBtn.textContent = deckMode === '52' ? '52 deck · on' : '52 deck';
  }
  if (deckModeBtn) deckModeBtn.addEventListener('click', function () {
    deckMode = deckMode === '52' ? 'cards' : '52';
    try { localStorage.setItem('combolingo.deckmode', deckMode === '52' ? '52' : 'cards'); } catch (e) {}
    paintDeckModeBtn();
    render();
  });
  paintDeckModeBtn();
  var colourModeBtn = $('colourModeBtn');
  if (colourModeBtn) colourModeBtn.addEventListener('click', function () {
    colourMode = !colourMode;
    try { localStorage.setItem('combolingo.colourmode', colourMode ? 'on' : 'off'); } catch (e) {}
    paintColourMode();
  });
  paintColourMode();

  var dealBtn = $('dealBtn');
  if (dealBtn) dealBtn.addEventListener('click', function () {
    /* D W, 2026-12-17: Deal fills the slots that are open in the four rows with
       cards taken at random from the pack, and touches nothing already in a hand */
    if (!game) return;
    SEATS.forEach(function (s2, i) {
      var hand = game.hands[i];
      /* cards already on the table leave the hand, so their slots read as open */
      game.hands[i] = hand.filter(function (id) { return build.indexOf(id) === -1; });
      while (game.hands[i].length < HAND && game.pool.length) {
        var pick = Math.floor(Math.random() * game.pool.length);
        game.hands[i].push(game.pool.splice(pick, 1)[0]);
      }
    });
    render();
  });
  var newRoundBtn = $('newroundBtn');
  if (newRoundBtn) newRoundBtn.addEventListener('click', newRound);
  var browseBtn = $('browseBtn');
  if (browseBtn) browseBtn.addEventListener('click', function () {
    showAllCards = !showAllCards;
    render();
  });
  var deckFile = $('deckfile');
  if (deckFile) deckFile.addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        loadDeck(data);
      } catch (err) {
        alert('That file is not valid JSON:\n\n' + err.message);
      }
      e.target.value = '';
    };
    reader.readAsText(f);
  });

  /* dark mode is gone by D W's call (2026-12-17); the page always reads light */
  document.documentElement.setAttribute('data-theme', 'light');
  try { localStorage.removeItem('cl.theme'); } catch (e) {}

  /* a small QA hook: read the table state without the closure */
  window.CL_STATE = function () {
    return { game: game, build: build.slice(), attempts: attempts.slice(), hand: game ? game.hands[game.active].slice() : [] };
  };

  /* ---------------- boot ---------------- */
  fetch('deck.json', { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(loadDeck)
    .catch(function (err) {
      console.error(err);
      $('decklist').innerHTML = '<p class="emptylist">The deck could not be loaded (' + esc(err.message) + '). Use “Load a deck” to open a JSON file.</p>';
    });
})();

/* D W, 2026-12-17 (voice): the rules sheet in the top row opens on the page. */
(function () {
  var thumb = document.getElementById('briefThumb');
  var wrap = document.getElementById('briefWrap');
  var shut = document.getElementById('briefClose');
  if (!thumb || !wrap) return;
  function open() { wrap.hidden = false; }
  function close() { wrap.hidden = true; }
  thumb.addEventListener('click', open);
  if (shut) shut.addEventListener('click', close);
  wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !wrap.hidden) close(); });
})();
