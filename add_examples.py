#!/usr/bin/env python3
"""Give every card one full example sentence in its own language, with the
card's own word marked so the page can highlight it.

The sentence lives in `card.example = {text, word}`.  Templates are per
language and per card group; the conjugated form already printed on the card
is the one that goes into the sentence, so the example never disagrees with
the strip the engine rules on.
"""
import json

P = "deck.json"
deck = json.load(open(P, encoding="utf-8"))

SUBJ = {
    "ES": {"1s": "Yo", "2s": "Tú", "3s": "Él", "1p": "Nosotros", "2p": "Vosotros", "3p": "Ellos"},
    "FR": {"1s": "Je", "2s": "Tu", "3s": "Il", "1p": "Nous", "2p": "Vous", "3p": "Ils"},
    "IT": {"1s": "Io", "2s": "Tu", "3s": "Lui", "1p": "Noi", "2p": "Voi", "3p": "Loro"},
    "DE": {"1s": "Ich", "2s": "Du", "3s": "Er", "1p": "Wir", "2p": "Ihr", "3p": "Sie"},
    "EN": {"1s": "I", "2s": "You", "3s": "He", "1p": "We", "2p": "You", "3p": "They"},
    "JA": {"1s": "わたしは", "2s": "あなたは", "3s": "かれは", "1p": "わたしたちは", "2p": "あなたがたは", "3p": "かれらは"},
    "ZH": {"1s": "我", "2s": "你", "3s": "他", "1p": "我们", "2p": "你们", "3p": "他们"},
    "DA": {"1s": "Jeg", "2s": "Du", "3s": "Han", "1p": "Vi", "2p": "I", "3p": "De"},
}

OBJ = {
    "read": {"ES": "un libro", "FR": "un livre", "IT": "un libro", "DE": "ein Buch", "EN": "a book"},
    "see":  {"ES": "el mar", "FR": "la mer", "IT": "il mare", "DE": "das Meer", "EN": "the sea"},
    "speak": {"ES": "español", "FR": "français", "IT": "italiano", "DE": "Deutsch", "EN": "English"},
    "eat":  {"ES": "algo", "FR": "quelque chose", "IT": "qualcosa", "DE": "etwas", "EN": "something"},
    "live": {"ES": "aquí", "FR": "ici", "IT": "qui", "DE": "hier", "EN": "here"},
    "go":   {"ES": "a casa", "FR": "à la maison", "IT": "a casa", "DE": "nach Hause", "EN": "home"},
    "want": {"ES": "un café", "FR": "un café", "IT": "un caffè", "DE": "einen Kaffee", "EN": "a coffee"},
}
OBJ["write"] = {"ES": "una carta", "FR": "une lettre", "IT": "una lettera",
                "DE": "einen Brief", "EN": "a letter", "DA": "et brev"}
OBJ["buy"] = {"ES": "un libro", "FR": "un livre", "IT": "un libro",
              "DE": "ein Buch", "EN": "a book", "DA": "en bog"}
OBJ["read"]["DA"] = "en bog"
OBJ["see"]["DA"] = "havet"
OBJ["speak"]["DA"] = "dansk"
OBJ["eat"]["DA"] = "noget"
OBJ["live"]["DA"] = "her"
OBJ["go"]["DA"] = "hjem"
OBJ["want"]["DA"] = "en kaffe"

OBJ_JA = {"read": "ほんを", "see": "うみを", "speak": "にほんごを",
          "eat": "なにかを", "live": "ここに", "go": "がっこうに", "want": "コーヒーを",
          "write": "てがみを", "buy": "ほんを"}
OBJ_ZH = {"read": "书", "see": "海", "speak": "中文",
          "eat": "东西", "live": "这里", "go": "家", "want": "咖啡",
          "write": "信", "buy": "书"}

RAIN = {"ES": "Llueve mucho hoy.", "FR": "Il pleut beaucoup aujourd'hui.",
        "IT": "Piove molto oggi.", "DE": "Es regnet heute.", "EN": "It rains a lot here.",
        "ZH": "今天下雨。"}

ART = {"ES": {"m": "El", "f": "La"}, "FR": {"m": "Le", "f": "La"},
       "IT": {"m": "Il", "f": "La"}, "DE": {"m": "Der", "f": "Die", "n": "Das"},
       "EN": {"m": "The", "f": "The", "n": "The"},
       "DA": {"m": "Den", "f": "Den", "n": "Det", "c": "Den"}}
ART_PL = {"ES": {"m": "Los", "f": "Las", "n": "Los"},
          "FR": {"m": "Les", "f": "Les", "n": "Les"},
          "IT": {"m": "I", "f": "Le", "n": "I"},
          "DE": {"m": "Die", "f": "Die", "n": "Die"},
          "EN": {"m": "The", "f": "The", "n": "The"},
       "DA": {"m": "Den", "f": "Den", "n": "Det", "c": "Den"}}
COPULA = {"ES": "está aquí.", "FR": "est ici.", "IT": "è qui.",
          "DE": "ist hier.", "EN": "is here.", "DA": "er her."}
COPULA_PL = {"ES": "están aquí.", "FR": "sont ici.", "IT": "sono qui.",
             "DE": "sind hier.", "EN": "are here.", "DA": "er her."}

PRON_VERB = {
    "ES": {"1s": "leo", "2s": "lees", "3s": "lee", "1p": "leemos", "2p": "leéis", "3p": "leen"},
    "FR": {"1s": "lis", "2s": "lis", "3s": "lit", "1p": "lisons", "2p": "lisez", "3p": "lisent"},
    "IT": {"1s": "leggo", "2s": "leggi", "3s": "legge", "1p": "leggiamo", "2p": "leggete", "3p": "leggono"},
    "DE": {"1s": "lese", "2s": "liest", "3s": "liest", "1p": "lesen", "2p": "lest", "3p": "lesen"},
    "EN": {"1s": "read", "2s": "read", "3s": "reads", "1p": "read", "2p": "read", "3p": "read"},
    "DA": {"1s": "læser", "2s": "læser", "3s": "læser", "1p": "læser", "2p": "læser", "3p": "læser"},
}
PRON_OBJ = {"ES": "un libro", "FR": "un livre", "IT": "un libro", "DE": "ein Buch", "EN": "a book", "DA": "en bog"}

ADJ = {"ES": "Es muy {w}.", "FR": "C'est très {w}.", "IT": "È molto {w}.",
       "DE": "Das ist sehr {w}.", "EN": "It is very {w}.",
       "JA": "とても {w} です。", "ZH": "很{w}。", "DA": "Han er meget {w}."}

DET = {"ES": "{w} libro está aquí.", "FR": "{w} livre est ici.", "IT": "{w} libro è qui.",
       "DE": "{w} Buch ist hier.", "EN": "{w} book is here.",
       "JA": "{w} ほん は おもしろい です。", "ZH": "{w}书很好看。", "DA": "{w} bog er god."}

CONN = {
    "and": {"ES": "Yo leo y ella lee.", "FR": "Je lis et elle lit.", "IT": "Io leggo e lei legge.",
            "DE": "Ich lese und sie liest.", "EN": "I read and she reads.",
            "DA": "Jeg læser og hun læser.",
            "JA": "わたしは ほんを よみます。", "ZH": "我看书和写字。"},
    "but": {"ES": "Quiero ir, pero no puedo.", "FR": "Je veux y aller, mais je ne peux pas.",
            "IT": "Voglio andare, ma non posso.", "DE": "Ich will gehen, aber ich kann nicht.",
            "EN": "I want to go, but I cannot.",
            "JA": "いきます。でも いそがしいです。", "ZH": "我想去，但是不能去。",
            "DA": "Jeg vil gå, men jeg kan ikke."},
    "yesterday": {"ES": "Ayer leí un libro.", "FR": "Hier, j'ai lu un livre.",
                  "IT": "Ieri ho letto un libro.", "DE": "Gestern las ich ein Buch.",
                  "EN": "Yesterday I read a book.", "ZH": "昨天我看了一本书。",
                  "DA": "I går læste jeg en bog."},
    "particle": {"JA": "{w} ほんを よみます。"},
}

SAID = {"ES": "«{w}», dijo él.", "FR": "«{w}», dit-il.", "IT": "«{w}», disse lui.",
        "DE": "«{w}», sagte er.", "EN": "«{w}», he said.",
        "JA": "「{w}」と いいました。", "ZH": "「{w}」，他说。",
        "DA": "«{w}», sagde han."}

SAY = {"ES": "dice", "FR": "dit", "IT": "dice", "DE": "sagt", "EN": "says",
       "JA": "いいます", "ZH": "说"}


def verb_kind(gloss):
    g = gloss.lower()
    if "read" in g:
        return "read"
    if "see" in g:
        return "see"
    if "speak" in g:
        return "speak"
    if "eat" in g:
        return "eat"
    if "live" in g:
        return "live"
    if "go" in g or "walk" in g:
        return "go"
    if "write" in g:
        return "write"
    if "buy" in g:
        return "buy"
    if "rain" in g:
        return "rain"
    return "want"


def person(c):
    """A card that marks no person is read as the speaker, which is how the
    bare verb form behaves in every language in the deck."""
    p = c.get("pronoun")
    return p if p in ("1s", "2s", "3s", "1p", "2p", "3p") else "1s"


def verb_sentence(c):
    lang, w = c["lang"], c["word"]
    kind = verb_kind(c["gloss"])
    if kind == "rain":
        return RAIN.get(lang)
    subj = SUBJ[lang][person(c)]
    if lang == "JA":
        return "%s %s%s。" % (subj, OBJ_JA[kind], w)
    if lang == "ZH":
        return "%s%s%s。" % (subj, w, OBJ_ZH[kind])
    return "%s %s %s." % (subj, w, OBJ[kind][lang])


def noun_sentence(c):
    lang, w = c["lang"], c["word"]
    agr = c.get("agreement") or {}
    gen = agr.get("gender") or "m"
    num = agr.get("number") or "sg"
    if lang == "JA":
        return "これは %s です。" % w
    if lang == "ZH":
        return "这是%s。" % w
    if num == "pl":
        art = ART_PL[lang].get(gen) or ART_PL[lang]["m"]
    else:
        art = ART[lang].get(gen) or ART[lang].get("m") or "The"
    return "%s %s %s" % (art, w, (COPULA_PL if num == "pl" else COPULA)[lang])


def pronoun_sentence(c):
    lang, w = c["lang"], c["word"]
    p = person(c)
    if lang == "JA":
        return "%s ほんを よみます。" % w
    if lang == "ZH":
        return "%s看书。" % w
    return "%s %s %s." % (w, PRON_VERB[lang][p], PRON_OBJ[lang])


def detadj_sentence(c):
    lang, w, gloss = c["lang"], c["word"], c["gloss"].lower()
    if gloss in ("the", "this"):
        return DET[lang].format(w=w)
    return ADJ[lang].format(w=w)


def connector_sentence(c):
    lang, w, gloss = c["lang"], c["word"], c["gloss"].lower()
    if gloss == "and":
        return CONN["and"][lang]
    if gloss == "but":
        return CONN["but"][lang]
    if gloss == "yesterday":
        return CONN["yesterday"][lang]
    return CONN["particle"]["JA"].format(w=w)


def quote_sentence(c):
    return SAID[c["lang"]].format(w=c["word"])


BUILD = {
    "verb": verb_sentence, "image": None, "noun": noun_sentence,
    "pronoun": pronoun_sentence, "detadj": detadj_sentence,
    "connector": connector_sentence, "expression": quote_sentence,
    "phrase": quote_sentence,
}

made = 0
for c in deck["cards"]:
    if c["group"] == "image":
        c.pop("example", None)   # a picture card carries no text at all
        continue
    fn = BUILD.get(c["group"])
    if not fn:
        continue
    text = fn(c)
    if text and text[0].islower():
        text = text[0].upper() + text[1:]
    if not text or c["word"].lower() not in text.lower():
        raise SystemExit("no example for %s (%s %s): %r" % (c["id"], c["lang"], c["word"], text))
    c["example"] = {"text": text, "word": c["word"]}
    made += 1

deck["version"] = 6
json.dump(deck, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("examples:", made, "of", len(deck["cards"]))
