/* ComboLingo Companion — camera reads a card, phone says the word. */
(function () {
  'use strict';

  var LANGS = {
    ES: { voice: 'es-ES', name: 'Spanish',  flag: 'es' },
    FR: { voice: 'fr-FR', name: 'French',   flag: 'fr' },
    IT: { voice: 'it-IT', name: 'Italian',  flag: 'it' },
    DE: { voice: 'de-DE', name: 'German',   flag: 'de' },
    EN: { voice: 'en-GB', name: 'English',  flag: 'en' },
    JA: { voice: 'ja-JP', name: 'Japanese', flag: 'jp' },
    ZH: { voice: 'zh-CN', name: 'Chinese',  flag: 'cn' },
    DA: { voice: 'da-DK', name: 'Danish',   flag: 'dk' },
    PIC: { voice: 'en-GB', name: 'Picture', flag: '' }
  };

  var deck = null;
  var index = null;
  var byId = {};
  var worker = null;
  var workerLoading = null;
  var stream = null;
  var scanning = false;
  var video, canvas, ctx;
  var lastSpokenId = null, lastSpokenAt = 0, lastHeardId = null;
  var pendingId = null, pendingCount = 0;
  var currentCard = null;
  var manualUntil = 0;
  var els = {};

  function $(id) { return document.getElementById(id); }

  function status(text) { els.hint.textContent = text; }

  /* ---------- deck ---------- */

  function loadDeck() {
    return fetch('../deck.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('deck ' + r.status);
        return r.json();
      })
      .then(function (d) {
        deck = d.cards || d;
        index = CLMatch.buildIndex(deck);
        deck.forEach(function (c) { byId[c.id] = c; });
        fillSamples();
        fillPicker('');
        reportVoices();
        return deck;
      });
  }

  /* ---------- speech ---------- */

  function voiceFor(langTag) {
    if (!('speechSynthesis' in window)) return null;
    var voices = speechSynthesis.getVoices() || [];
    var want = langTag.toLowerCase().replace('_', '-');
    var base = want.split('-')[0];
    var exact = voices.filter(function (v) { return v.lang.toLowerCase().replace('_', '-') === want; });
    if (exact.length) return exact.find(function (v) { return v.localService; }) || exact[0];
    var loose = voices.filter(function (v) { return v.lang.toLowerCase().replace('_', '-').split('-')[0] === base; });
    return loose.find(function (v) { return v.localService; }) || loose[0] || null;
  }

  function speak(card, force) {
    if (!card) return;
    if (!('speechSynthesis' in window)) { flashNote('This browser cannot speak out loud.'); return; }
    var meta = LANGS[card.lang] || LANGS.EN;
    var text = card.word || card.gloss;
    if (!text) return;
    try { speechSynthesis.cancel(); } catch (e) {}
    var u = new SpeechSynthesisUtterance(text);
    u.lang = meta.voice;
    var v = voiceFor(meta.voice);
    if (v) u.voice = v;
    u.rate = 0.9;
    u.pitch = 1;
    speechSynthesis.speak(u);
    lastSpokenId = card.id;
    lastSpokenAt = Date.now();
    if (!force) {
      els.guide.classList.remove('flash');
      void els.guide.offsetWidth;
      els.guide.classList.add('flash');
    }
  }

  function reportVoices() {
    if (!('speechSynthesis' in window)) {
      els.voiceNote.textContent = 'This browser cannot speak out loud — try Chrome or Safari.';
      return;
    }
    var check = function () {
      var missing = Object.keys(LANGS).filter(function (k) { return !voiceFor(LANGS[k].voice); });
      var names = missing.map(function (k) { return LANGS[k].name; });
      els.voiceNote.textContent = names.length
        ? 'This phone has no voice for ' + names.join(', ') + '. It will still read those cards, in the nearest accent it has.'
        : '';
    };
    check();
    if (speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', check);
    else speechSynthesis.onvoiceschanged = check;
  }

  function flashNote(text) {
    els.voiceNote.textContent = text;
  }

  /* ---------- home ---------- */

  function fillSamples() {
    var seen = {}, picks = [];
    deck.forEach(function (c) {
      if (picks.length >= 8) return;
      if (!c.word || c.lang === 'PIC' || seen[c.lang]) return;
      if (c.group === 'verb') { seen[c.lang] = 1; picks.push(c); }
    });
    deck.forEach(function (c) {
      if (picks.length >= 8 || seen[c.lang] || c.lang === 'PIC') return;
      seen[c.lang] = 1; picks.push(c);
    });
    els.samples.innerHTML = '';
    picks.slice(0, 8).forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'samplecard';
      b.innerHTML = '<span class="code">' + (LANGS[c.lang] ? LANGS[c.lang].name : '') + '</span>' +
        '<b>' + escapeHtml(c.word) + '</b>' +
        '<span>' + escapeHtml(c.gloss || '') + '</span>';
      b.addEventListener('click', function () { speak(c); });
      els.samples.appendChild(b);
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }

  /* ---------- picker ---------- */

  function fillPicker(query) {
    var q = (query || '').toLowerCase().trim();
    var list = deck.filter(function (c) {
      if (!q) return true;
      return (c.word + ' ' + (c.gloss || '') + ' ' + (LANGS[c.lang] ? LANGS[c.lang].name : '')).toLowerCase().indexOf(q) !== -1;
    }).slice(0, 120);
    els.pickList.innerHTML = '';
    list.forEach(function (c) {
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.innerHTML = '<span class="w">' + escapeHtml(c.word) + '</span>' +
        '<span class="g">' + escapeHtml(c.gloss || '') + '</span>' +
        '<span class="l">' + escapeHtml(c.lang) + '</span>';
      b.addEventListener('click', function () {
        currentCard = c;
        manualUntil = Date.now() + 4000;
        if (!els.camera.hidden) showCard(c); else showHomeCard(c);
        speak(c, true);
        els.picker.close();
      });
      li.appendChild(b);
      els.pickList.appendChild(li);
    });
  }

  /* ---------- camera ---------- */

  function startCamera() {
    els.startBtn.disabled = true;
    els.voiceNote.textContent = '';
    unlockSpeech();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      els.voiceNote.textContent = 'This browser will not open the camera. Open the page in Safari or Chrome on your phone.';
      els.startBtn.disabled = false;
      return;
    }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false
    }).then(function (s) {
      stream = s;
      els.video.srcObject = s;
      return els.video.play();
    }).then(function () {
      document.body.classList.add('camera-on');
      els.camera.hidden = false;
      els.home.hidden = true;
      els.topbar.hidden = true;
      status('Point at one card');
      scanLoop();
      return ensureWorker();
    }).catch(function (err) {
      els.startBtn.disabled = false;
      var name = err && err.name ? err.name : '';
      els.voiceNote.textContent = name === 'NotAllowedError'
        ? 'The camera was blocked. Allow camera access for this page, then tap Start camera again.'
        : name === 'NotFoundError'
          ? 'No camera was found on this device.'
          : 'The camera could not start (' + (name || 'unknown') + '). Close other camera apps and try again.';
    });
  }

  function stopCamera() {
    scanning = false;
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    els.video.srcObject = null;
    document.body.classList.remove('camera-on');
    els.camera.hidden = true;
    els.home.hidden = false;
    els.topbar.hidden = false;
    els.startBtn.disabled = false;
  }

  function unlockSpeech() {
    if (!('speechSynthesis' in window)) return;
    try {
      var u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  function ensureWorker() {
    if (worker) return Promise.resolve(worker);
    if (workerLoading) return workerLoading;
    status('Starting the reader');
    if (typeof Tesseract === 'undefined') {
      status('The reader could not load — check the connection');
      return Promise.reject(new Error('tesseract missing'));
    }
    workerLoading = Tesseract.createWorker('eng', 1, { logger: function () {} })
      .then(function (w) {
        return w.setParameters({ tessedit_pageseg_mode: '3' }).then(function () {
          worker = w;
          status('Point at one card');
          return w;
        });
      })
      .catch(function (e) {
        status('The reader could not start — check the connection');
        workerLoading = null;
        throw e;
      });
    return workerLoading;
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function scanLoop() {
    if (scanning) return;
    scanning = true;
    (async function () {
      while (scanning) {
        try {
          await ensureWorker();
          var frame = capture();
          if (frame) {
            var res = await worker.recognize(frame);
            if (!scanning) break;
            handleText(res && res.data ? res.data.text : '');
          }
        } catch (e) {
          status('Reading hit a snag — still trying');
          await sleep(1200);
        }
        await sleep(350);
      }
    })();
  }

  /* Crop the guide's box out of the video frame, in video pixels. */
  function capture() {
    var v = els.video;
    var vw = v.videoWidth, vh = v.videoHeight;
    if (!vw || !vh) return null;
    var sw = window.innerWidth, sh = window.innerHeight;
    var scale = Math.max(sw / vw, sh / vh);
    var offX = (sw - vw * scale) / 2;
    var offY = (sh - vh * scale) / 2;
    var g = els.guide.getBoundingClientRect();
    var pad = 10;
    var x = (g.left - pad - offX) / scale;
    var y = (g.top - pad - offY) / scale;
    var w = (g.width + pad * 2) / scale;
    var h = (g.height + pad * 2) / scale;
    x = Math.max(0, Math.min(x, vw - 10));
    y = Math.max(0, Math.min(y, vh - 10));
    w = Math.min(w, vw - x);
    h = Math.min(h, vh - y);
    if (w < 40 || h < 40) return null;

    var targetW = 900;
    var ratio = Math.min(1, targetW / w);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.drawImage(v, x, y, w, h, 0, 0, canvas.width, canvas.height);

    /* grey it out and stretch the contrast: printed cards photograph badly under lamps */
    try {
      var img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var d = img.data;
      var min = 255, max = 0;
      for (var i = 0; i < d.length; i += 4) {
        var g0 = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114);
        d[i] = d[i + 1] = d[i + 2] = g0;
        if (g0 < min) min = g0;
        if (g0 > max) max = g0;
      }
      var span = Math.max(1, max - min);
      for (var j = 0; j < d.length; j += 4) {
        var v2 = (d[j] - min) * 255 / span;
        d[j] = d[j + 1] = d[j + 2] = v2;
      }
      ctx.putImageData(img, 0, 0);
    } catch (e) {}
    return canvas;
  }

  function handleText(text) {
    if (Date.now() < manualUntil) return;
    var found = interpret(text);
    if (!found) { status('Reading…'); return; }

    currentCard = found.card;
    showCard(found.card);

    var confident = found.score >= 0.8;
    if (!confident) { status('Is this the card?'); return; }

    status('Read it');
    if (pendingId === found.card.id) pendingCount++; else { pendingId = found.card.id; pendingCount = 1; }

    var sameAsLast = lastSpokenId === found.card.id;
    if (pendingCount >= 2 && (!sameAsLast || Date.now() - lastSpokenAt > 4000)) {
      speak(found.card);
      pendingCount = 0;
      status('Saying it');
    }
  }

  function interpret(text) {
    if (!text || !text.trim()) return null;
    var hint = CLMatch.langHint(text);
    /* the card prints its reading in [..] and its English in (..): those are weak
       evidence, so the words outside the brackets are tried first */
    var strong = text.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');
    var first = CLMatch.best(strong, index, { langHint: hint });
    if (first.card && first.score >= 0.7) return first;
    var whole = CLMatch.best(text, index, { langHint: hint });
    if (whole.card && whole.score >= 0.62) return whole;
    return first.card ? first : null;
  }

  function showCard(card) {
    var meta = LANGS[card.lang] || LANGS.EN;
    els.sheet.classList.remove('empty');
    els.flag.innerHTML = meta.flag ? '<img src="../assets/flags/' + meta.flag + '.png" alt="">' : '';
    els.lang.textContent = card.lang === 'PIC' ? 'Picture' : (meta.name + ' · ' + card.lang);
    els.word.textContent = card.word;
    els.say.textContent = card.say ? '[' + card.say + ']' : '';
    els.gloss.textContent = card.gloss || '';
    var ex = card.example;
    els.example.textContent = ex && ex.text
      ? '“' + ex.text + '”' + (ex.en ? '  (' + ex.en + ')' : '')
      : '';
    els.againBtn.disabled = false;
    els.wrongBtn.disabled = false;
  }

  /* ---------- photo instead of the camera ---------- */

  function usePhoto(file) {
    if (!file) return;
    els.photoBtn.textContent = 'Reading the photo…';
    els.photoBtn.disabled = true;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var w = Math.min(1200, Math.max(900, img.naturalWidth || 900));
      var h = Math.round(w * (img.naturalHeight / img.naturalWidth));
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      ensureWorker()
        .then(function (w2) { return w2.recognize(canvas); })
        .then(function (res) {
          var rawText = res && res.data ? res.data.text : '';
          if (location.search.indexOf('debug') !== -1) {
            els.voiceNote.textContent = 'OCR: ' + rawText.replace(/\s+/g, ' ').slice(0, 180);
          }
          var found = interpret(rawText);
          els.photoBtn.textContent = 'Or use a photo of a card';
          els.photoBtn.disabled = false;
          if (!found) {
            els.voiceNote.textContent = 'No card was recognised in that photo. Fill the frame with one card and try again.';
            return;
          }
          showHomeCard(found.card);
          speak(found.card, true);
          els.voiceNote.textContent = '';
          if (location.search.indexOf('debug') !== -1) {
            els.hGloss.textContent = 'OCR: ' + rawText.replace(/\s+/g, ' ').slice(0, 200);
          }
        })
        .catch(function () {
          els.photoBtn.textContent = 'Or use a photo of a card';
          els.photoBtn.disabled = false;
          els.voiceNote.textContent = 'The reader could not open that photo. Try another one.';
        });
    };
    img.onerror = function () {
      els.photoBtn.textContent = 'Or use a photo of a card';
      els.photoBtn.disabled = false;
      els.voiceNote.textContent = 'That photo could not be opened. Try another one.';
    };
    img.src = url;
  }

  function showHomeCard(card) {
    var meta = LANGS[card.lang] || LANGS.EN;
    currentCard = card;
    els.homeResult.hidden = false;
    els.hFlag.innerHTML = meta.flag ? '<img src="../assets/flags/' + meta.flag + '.png" alt="">' : '';
    els.hLang.textContent = card.lang === 'PIC' ? 'Picture' : (meta.name + ' · ' + card.lang);
    els.hWord.textContent = card.word;
    els.hSay.textContent = card.say ? '[' + card.say + ']' : '';
    els.hGloss.textContent = card.gloss || '';
    var ex = card.example;
    els.hExample.textContent = ex && ex.text ? '“' + ex.text + '”' + (ex.en ? '  (' + ex.en + ')' : '') : '';
  }



  function init() {
    video = $('video');
    canvas = document.createElement('canvas');
    ctx = canvas.getContext('2d', { willReadFrequently: true });

    els = {
      topbar: $('topbar'), home: $('home'), camera: $('camera'), video: video,
      guide: $('guide'), hint: $('hint'), sheet: $('sheet'),
      flag: $('flag'), lang: $('lang'), conf: $('conf'), word: $('word'), say: $('say'),
      gloss: $('gloss'), example: $('example'), againBtn: $('againBtn'), wrongBtn: $('wrongBtn'),
      startBtn: $('startBtn'), stopBtn: $('stopBtn'), voiceNote: $('voiceNote'),
      samples: $('samples'), picker: $('picker'), pickInput: $('pickInput'), pickList: $('pickList'),
      pickClose: $('pickClose'), menuBtn: $('menuBtn'),
      photoBtn: $('photoBtn'), photoInput: $('photoInput'), homeResult: $('homeResult'),
      hFlag: $('hFlag'), hLang: $('hLang'), hWord: $('hWord'), hSay: $('hSay'),
      hGloss: $('hGloss'), hExample: $('hExample'), hAgain: $('hAgain')
    };

    els.startBtn.addEventListener('click', startCamera);
    els.stopBtn.addEventListener('click', stopCamera);
    els.againBtn.addEventListener('click', function () { if (currentCard) { manualUntil = Date.now() + 3000; speak(currentCard, true); } });
    els.hAgain.addEventListener('click', function () { if (currentCard) speak(currentCard, true); });
    els.wrongBtn.addEventListener('click', function () { els.pickInput.value = ''; fillPicker(''); els.picker.showModal(); });
    els.menuBtn.addEventListener('click', function () { els.pickInput.value = ''; fillPicker(''); els.picker.showModal(); });
    els.pickClose.addEventListener('click', function () { els.picker.close(); });
    els.pickInput.addEventListener('input', function () { fillPicker(els.pickInput.value); });
    els.photoBtn.addEventListener('click', function () { els.photoInput.click(); });
    els.photoInput.addEventListener('change', function () {
      var f = els.photoInput.files && els.photoInput.files[0];
      usePhoto(f);
      els.photoInput.value = '';
    });

    loadDeck().catch(function () {
      els.voiceNote.textContent = 'The cards could not be loaded — check the connection and reload.';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
