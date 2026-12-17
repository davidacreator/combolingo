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
  var turnStart = [];   /* the sentence as it stood when this turn began */
  var attempts = [];
  var roundTotal = 0;
  var longest = 0;
  var langFilter = 'ALL';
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
  function exHTML(c) {
    var ex = c && c.example;
    if (!ex || !ex.text) return '';
    var t = ex.text, w = ex.word || '', k = t.toLowerCase().indexOf(String(w).toLowerCase());
    var body = k < 0 ? esc(t)
      : esc(t.slice(0, k)) + '<mark class="exword">' + esc(t.substr(k, w.length)) + '</mark>' + esc(t.slice(k + w.length));
    return '<span class="exline">' + body + '</span>';
  }

  function cssLang(l) { return 'lang-' + l; }

  /* ---------------- deck ---------------- */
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

  function buildLangChips() {
    var counts = {};
    var pool = scopeCards();
    pool.forEach(function (c) { counts[c.lang] = (counts[c.lang] || 0) + 1; });
    var langs = Object.keys(counts);
    var html = '<button class="langchip" data-lang="ALL" aria-pressed="' + (langFilter === 'ALL') + '">All <small>' + pool.length + '</small></button>';
    langs.forEach(function (l) {
      html += '<button class="langchip lang-' + l + '" data-lang="' + l + '" aria-pressed="' + (langFilter === l) + '"><i class="langdot"></i>' + l +
        ' <small>' + counts[l] + '</small></button>';
    });
    $('langchips').innerHTML = html;
    Array.prototype.forEach.call($('langchips').querySelectorAll('.langchip'), function (b) {
      b.addEventListener('click', function () {
        langFilter = b.getAttribute('data-lang');
        buildLangChips();
        renderDeck();
      });
    });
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
    return '<span class="wordline"><b class="' + (c.lang === 'JA' ? 'jp' : c.lang === 'ZH' ? 'cn' : '') + '">' + esc(c.word) + '</b>' +
      (c.say ? '<span class="say">' + esc(c.say) + '</span>' : '') +
      '<span class="gloss">(' + esc(c.gloss) + ')</span></span>';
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
      if (langFilter !== 'ALL' && c.lang !== langFilter) return false;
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
      return '<button class="deckcard lang-' + c.lang + ' cat-' + c.group + (used ? ' used' : '') + (owned ? '' : ' dim') + '" data-id="' + c.id + '"' + (used ? ' aria-disabled="true"' : '') +
        ' title="' + (c.img ? 'Picture card · value ' + c.value
          : esc(c.word + ' — ' + c.gloss + ' · ' + LANG_NAMES[c.lang] + ' · value ' + c.value + ' · ' + ComboLingo.groupLabel(c.group))) + '">' +
        '<span class="dc-top">' +
          (c.img ? '<span class="langtag">PIC</span>' : '<span class="langtag">' + c.lang + '</span>') +
          '<span class="valuebadge">' + c.value + '</span>' +
        '</span>' +
        (c.img || !c.art ? '' : '<span class="artwrap"><img class="cardart" src="' + esc(c.art) + '" alt="" loading="lazy"></span>') +
        cardFace(c) +
        (c.img ? '' : exHTML(c)) +
        '<span class="dc-foot"><span>' + esc(ComboLingo.groupLabel(c.group).split(' ')[0].toLowerCase()) + '</span>' +
          '<span>' + esc(c.img ? 'picture' : LANG_NAMES[c.lang]) + '</span></span>' +
        stripHTML(c) +
        '</button>';
    }).join('');
    $('decklist').innerHTML = html;
    $('emptylist').hidden = list.length > 0;
    Array.prototype.forEach.call($('decklist').querySelectorAll('.deckcard'), function (b) {
      b.addEventListener('click', function () {
        addCard(b.getAttribute('data-id'));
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
    $('paneltitle').textContent = game && !game.done ? 'Hand — ' + who : 'Hand';
    $('handhint').textContent = game
      ? (game.done
        ? 'round over · deal the next one'
        : game.hands[game.active].length + ' of ' + HAND + ' cards')
      : '';

    $('undoBtn').disabled = !build.length;
    $('clearBtn').disabled = !build.length;
    $('endturnBtn').disabled = !build.length || !game || game.done;
  }

  function renderSeats() {
    SEATS.forEach(function (s, i) {
      var el = document.getElementById('seat' + i);
      if (!el) return;
      var hand = game ? game.hands[i] : [];
      var active = !!game && !game.done && game.active === i;
      /* the seat shows the actual hand: every card that player is holding,
         tinted by its category, a picture card showing its picture */
      var fan = '';
      for (var k = 0; k < hand.length; k++) {
        var hc = byId[hand[k]];
        if (!hc) continue;
        fan += '<span class="handcard lang-' + hc.lang + ' cat-' + hc.group + '" title="' + esc(hc.img ? 'picture card · ' + hc.word
            : hc.word + (hc.say ? ' [' + hc.say + ']' : '') + (hc.gloss ? ' — ' + hc.gloss : '')) + '">' +
          (hc.img ? '<img src="' + esc(hc.img) + '" alt="">'
            : (hc.art ? '<span class="artwrap"><img class="cardart" src="' + esc(hc.art) + '" alt="" loading="lazy"></span>' : '') +
              '<b>' + esc(hc.word) + '</b>' +
            (hc.say ? '<span class="say">' + esc(hc.say) + '</span>' : '') +
            (hc.gloss && hc.gloss !== hc.word ? '<em>(' + esc(hc.gloss) + ')</em>' : '')) +
          '</span>';
      }
      el.className = 'seat ' + s.cls + (active ? ' active' : '') + (game && game.done ? ' done' : '');
      el.innerHTML = '<div class="seattop"><span class="seatname">' + s.name + '</span>' +
        (active ? '<span class="seatbadge">to play</span>' : '') + '</div>' +
        '<div class="seatdir">' + s.dir + ' seat</div>' +
        '<div class="seatscore">' + (game ? game.scores[i] : 0) + '</div>' +
        '<div class="seatfan">' + fan + '</div>' +
        '<div class="seatcards">' + hand.length + (hand.length === 1 ? ' card' : ' cards') + '</div>';
    });
  }

  function renderBuild() {
    var strip = $('buildstrip');
    if (!build.length) {
      strip.innerHTML = '<div class="buildempty" id="buildempty"><p>Place cards here in the order they are spoken.</p>' +
        '<p class="sub">A sentence of three or more cards, or the same word in two languages for translation points.</p></div>';
      return;
    }
    strip.innerHTML = build.map(function (id, i) {
      var c = byId[id];
      return '<div class="bc lang-' + c.lang + ' cat-' + c.group + '" draggable="true" data-index="' + i + '" data-id="' + id + '" tabindex="0">' +
        '<button class="remove" type="button" title="Remove" aria-label="Remove ' + esc(c.word) + '">×</button>' +
        '<div class="bctop">' +
        (c.img ? '<img class="bcimg" src="' + esc(c.img) + '" alt="" aria-hidden="true">'
          : '<span class="bcword' + (c.lang === 'JA' ? ' jp' : c.lang === 'ZH' ? ' cn' : '') + '">' + esc(c.word) + '</span>') +
        (c.img ? '' : '<span class="bclang">' + c.lang + '</span>') + '</div>' +
        (c.img || !c.art ? '' : '<span class="artwrap"><img class="cardart" src="' + esc(c.art) + '" alt="" loading="lazy"></span>') +
        (c.say && !c.img ? '<div class="bcsay">' + esc(c.say) + '</div>' : '') +
        (c.img ? '' : '<div class="bcgloss">(' + esc(c.gloss) + ')</div>') +
        (c.img ? '' : exHTML(c)) +
        '<div class="bcmeta">' + (c.img ? '' : '<span class="slotbadge">' + esc(slotShort(c)) + '</span>') +
        '<span class="bcvalue">face ' + c.value + '</span>' +
        '<span class="arrows"><button class="arrow" type="button" data-dir="-1" aria-label="Move left" title="Move left">‹</button>' +
        '<button class="arrow" type="button" data-dir="1" aria-label="Move right" title="Move right">›</button></span></div>' +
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
    Array.prototype.forEach.call($('buildstrip').querySelectorAll('.bc'), function (el) {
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
      html += '<p class="lessongram"><b>' + esc(verb.word) + '</b> ' + esc(verb.say ? '/' + verb.say + '/' : '') + ' = ' + esc(verb.gloss) +
        ' · ' + esc(verb.pronoun === '*' ? 'any person' : verb.pronoun) + ' · ' + esc(verb.tense) +
        (verb.conj && verb.conj !== '—' ? ' · ' + esc(verb.conj) : '') + '</p>';
    }
    el.innerHTML = html;
  }

  function renderStats() {
    var total = game ? game.scores.reduce(function (a, b) { return a + b; }, 0) : 0;
    $('roundTotal').textContent = total;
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
    var pool = shuffle(deck.cards.map(function (c) { return c.id; }));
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
  $('newroundBtn').addEventListener('click', newRound);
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

  /* ---------------- dark mode ---------------- */
  (function theme() {
    var btn = $('themeBtn');
    var saved = null;
    try { saved = localStorage.getItem('cl.theme'); } catch (e) {}
    function apply(dark) {
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      if (btn) {
        btn.textContent = dark ? 'Light' : 'Dark';
        btn.setAttribute('aria-pressed', String(dark));
        btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      }
    }
    apply(saved === 'dark');
    if (btn) btn.addEventListener('click', function () {
      var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
      apply(dark);
      try { localStorage.setItem('cl.theme', dark ? 'dark' : 'light'); } catch (e) {}
    });
  })();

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
