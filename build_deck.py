#!/usr/bin/env python3
"""Build the 100-card ComboLingo starter deck (six languages + 10 phrases)."""
import json
from collections import OrderedDict, Counter

def card(cid, lang, group, word, gloss, value, pronoun, tense, conj,
         agr, slot_a, slot_b, context, rule, finite=False, self_subject=False,
         connector_type=None, det_type=None):
    c = OrderedDict()
    c["id"] = cid
    c["lang"] = lang
    c["group"] = group
    c["word"] = word
    c["gloss"] = gloss
    c["value"] = value
    c["pronoun"] = pronoun
    c["tense"] = tense
    c["conj"] = conj
    c["agreement"] = None if agr is None else OrderedDict(
        [("gender", agr[0]), ("number", agr[1]), ("case", agr[2])])
    c["slot"] = OrderedDict([("A", slot_a), ("B", slot_b)])
    c["context"] = context
    c["rule"] = rule
    c["finite"] = finite
    if self_subject:
        c["selfSubject"] = True
    if connector_type:
        c["connectorType"] = connector_type
    if det_type:
        c["detType"] = det_type
    return c

def agr(g, n, k="*"):
    return (g, n, k)

cards = []
V, P, N, D, C = "verb", "pronoun", "noun", "detadj", "connector"

# ---------------- Spanish ----------------
cards += [
    card("ES-V1", "ES", V, "leo", "I read", 2, "1s", "PRES", "-o (1s pres)", None, 2, 5, "neutral", ["R3"], True),
    card("ES-V2", "ES", V, "lee", "he reads", 2, "3s", "PRES", "-e (3s pres)", None, 2, 5, "neutral", ["R3"], True),
    card("ES-V3", "ES", V, "leí", "I read (past)", 2, "1s", "PAST", "-í (1s pretérito)", None, 2, 5, "neutral", ["R3"], True),
    card("ES-V4", "ES", V, "tendría", "I would have", 2, "1s", "COND", "irregular (tener)", None, 2, 5, "neutral", ["R3"], True),
    card("ES-P1", "ES", P, "yo", "I", 1, "1s", "—", "—", agr("*", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("ES-P2", "ES", P, "él", "he", 1, "3s", "—", "—", agr("m", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("ES-P3", "ES", P, "nosotros", "we", 1, "1p", "—", "—", agr("m", "pl", "NOM"), 1, 1, "neutral", ["—"]),
    card("ES-N1", "ES", N, "libro", "book", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("ES-N2", "ES", N, "casa", "house", 1, "—", "—", "—", agr("f", "sg"), 5, 4, "neutral", ["—"]),
    card("ES-N3", "ES", N, "problema", "problem", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("ES-N4", "ES", N, "flores", "flowers", 1, "—", "—", "—", agr("f", "pl"), 5, 4, "neutral", ["—"]),
    card("ES-D1", "ES", D, "el", "the", 2, "—", "—", "—", agr("m", "sg"), 3, 2, "neutral", ["—"], det_type="determiner"),
    card("ES-D2", "ES", D, "gran", "great", 2, "—", "—", "—", agr("*", "sg"), 4, 3, "neutral", ["—"], det_type="adjective"),
    card("ES-C1", "ES", C, "y", "and", 1, "—", "—", "—", None, None, None, "neutral", ["—"], connector_type="clause"),
    card("ES-C2", "ES", C, "ayer", "yesterday", 1, "—", "PAST", "—", None, None, None, "neutral", ["—"], connector_type="time"),
]

# ---------------- French ----------------
cards += [
    card("FR-V1", "FR", V, "lis", "I read", 2, "1s", "PRES", "-s (1s pres)", None, 2, 5, "neutral", ["R1"], True),
    card("FR-V2", "FR", V, "lisons", "we read", 2, "1p", "PRES", "-ons (1p pres)", None, 2, 5, "neutral", ["R1"], True),
    card("FR-V3", "FR", V, "lisais", "I read (past)", 2, "1s", "PAST", "-ais (1s imparfait)", None, 2, 5, "neutral", ["R1"], True),
    card("FR-V4", "FR", V, "voudrais", "I would like", 2, "1s", "COND", "irregular (vouloir)", None, 2, 5, "polite", ["R1"], True),
    card("FR-P1", "FR", P, "je", "I", 1, "1s", "—", "—", agr("*", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("FR-P2", "FR", P, "il", "he", 1, "3s", "—", "—", agr("m", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("FR-P3", "FR", P, "nous", "we", 1, "1p", "—", "—", agr("m", "pl", "NOM"), 1, 1, "neutral", ["—"]),
    card("FR-N1", "FR", N, "livre", "book", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("FR-N2", "FR", N, "maison", "house", 1, "—", "—", "—", agr("f", "sg"), 5, 4, "neutral", ["—"]),
    card("FR-N3", "FR", N, "chat", "cat", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("FR-N4", "FR", N, "fleurs", "flowers", 1, "—", "—", "—", agr("f", "pl"), 5, 4, "neutral", ["—"]),
    card("FR-D1", "FR", D, "le", "the", 2, "—", "—", "—", agr("m", "sg"), 3, 2, "neutral", ["—"], det_type="determiner"),
    card("FR-D2", "FR", D, "petit", "small", 2, "—", "—", "—", agr("m", "sg"), 4, 3, "neutral", ["—"], det_type="adjective"),
    card("FR-C1", "FR", C, "et", "and", 1, "—", "—", "—", None, None, None, "neutral", ["—"], connector_type="clause"),
    card("FR-C2", "FR", C, "hier", "yesterday", 1, "—", "PAST", "—", None, None, None, "neutral", ["—"], connector_type="time"),
]

# ---------------- Italian ----------------
cards += [
    card("IT-V1", "IT", V, "leggo", "I read", 2, "1s", "PRES", "irregular (leggere)", None, 2, 5, "neutral", ["R3"], True),
    card("IT-V2", "IT", V, "legge", "he reads", 2, "3s", "PRES", "-e (3s pres)", None, 2, 5, "neutral", ["R3"], True),
    card("IT-V3", "IT", V, "leggevo", "I read (past)", 2, "1s", "PAST", "-evo (1s imperfetto)", None, 2, 5, "neutral", ["R3"], True),
    card("IT-V4", "IT", V, "leggerei", "I would read", 2, "1s", "COND", "-erei (1s cond)", None, 2, 5, "neutral", ["R3"], True),
    card("IT-P1", "IT", P, "io", "I", 1, "1s", "—", "—", agr("*", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("IT-P2", "IT", P, "lui", "he", 1, "3s", "—", "—", agr("m", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("IT-P3", "IT", P, "noi", "we", 1, "1p", "—", "—", agr("m", "pl", "NOM"), 1, 1, "neutral", ["—"]),
    card("IT-N1", "IT", N, "libro", "book", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("IT-N2", "IT", N, "casa", "house", 1, "—", "—", "—", agr("f", "sg"), 5, 4, "neutral", ["—"]),
    card("IT-N3", "IT", N, "problema", "problem", 1, "—", "—", "—", agr("m", "sg"), 5, 4, "neutral", ["—"]),
    card("IT-N4", "IT", N, "fiori", "flowers", 1, "—", "—", "—", agr("m", "pl"), 5, 4, "neutral", ["—"]),
    card("IT-D1", "IT", D, "il", "the", 2, "—", "—", "—", agr("m", "sg"), 3, 2, "neutral", ["—"], det_type="determiner"),
    card("IT-D2", "IT", D, "bel", "beautiful", 2, "—", "—", "—", agr("m", "sg"), 4, 3, "neutral", ["—"], det_type="adjective"),
    card("IT-C1", "IT", C, "e", "and", 1, "—", "—", "—", None, None, None, "neutral", ["—"], connector_type="clause"),
    card("IT-C2", "IT", C, "ieri", "yesterday", 1, "—", "PAST", "—", None, None, None, "neutral", ["—"], connector_type="time"),
]

# ---------------- German ----------------
cards += [
    card("DE-V1", "DE", V, "lese", "I read", 2, "1s", "PRES", "-e (1s pres)", None, 2, 5, "neutral", ["R1", "R7"], True),
    card("DE-V2", "DE", V, "liest", "he reads", 2, "3s", "PRES", "-t (3s pres)", None, 2, 5, "neutral", ["R1", "R7"], True),
    card("DE-V3", "DE", V, "las", "I read (past)", 2, "1s", "PAST", "irregular (lesen)", None, 2, 5, "neutral", ["R1", "R7"], True),
    card("DE-V4", "DE", V, "läse", "I would read", 2, "1s", "SUBJ", "irregular (Konj. II)", None, 2, 5, "neutral", ["R1", "R7"], True),
    card("DE-P1", "DE", P, "ich", "I", 1, "1s", "—", "—", agr("*", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("DE-P2", "DE", P, "er", "he", 1, "3s", "—", "—", agr("m", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("DE-P3", "DE", P, "wir", "we", 1, "1p", "—", "—", agr("m", "pl", "NOM"), 1, 1, "neutral", ["—"]),
    card("DE-N1", "DE", N, "Buch", "book", 1, "—", "—", "—", agr("n", "sg", "ACC"), 5, 4, "neutral", ["—"]),
    card("DE-N2", "DE", N, "Haus", "house", 1, "—", "—", "—", agr("n", "sg", "ACC"), 5, 4, "neutral", ["—"]),
    card("DE-N3", "DE", N, "Tisch", "table", 1, "—", "—", "—", agr("m", "sg", "ACC"), 5, 4, "neutral", ["—"]),
    card("DE-N4", "DE", N, "Blumen", "flowers", 1, "—", "—", "—", agr("f", "pl", "ACC"), 5, 4, "neutral", ["—"]),
    card("DE-D1", "DE", D, "das", "the", 2, "—", "—", "—", agr("n", "sg", "ACC"), 3, 2, "neutral", ["—"], det_type="determiner"),
    card("DE-D2", "DE", D, "rote", "red", 2, "—", "—", "—", agr("n", "sg", "ACC"), 4, 3, "neutral", ["—"], det_type="adjective"),
    card("DE-C1", "DE", C, "und", "and", 1, "—", "—", "—", None, None, None, "neutral", ["—"], connector_type="clause"),
    card("DE-C2", "DE", C, "gestern", "yesterday", 1, "—", "PAST", "—", None, None, None, "neutral", ["—"], connector_type="time"),
]

# ---------------- English ----------------
cards += [
    card("EN-V1", "EN", V, "read", "read", 2, "*", "PRES", "base (no person marking)", None, 2, 5, "neutral", ["R9"], True),
    card("EN-V2", "EN", V, "read", "read (past)", 2, "*", "PAST", "past (no person marking)", None, 2, 5, "neutral", ["R9"], True),
    card("EN-V3", "EN", V, "reads", "reads", 2, "3s", "PRES", "-s (3s pres)", None, 2, 5, "neutral", ["R9"], True),
    card("EN-V4", "EN", V, "will read", "will read", 2, "*", "FUT", "will + base", None, 2, 5, "neutral", ["R9"], True),
    card("EN-P1", "EN", P, "I", "I", 1, "1s", "—", "—", agr("*", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("EN-P2", "EN", P, "he", "he", 1, "3s", "—", "—", agr("m", "sg", "NOM"), 1, 1, "neutral", ["—"]),
    card("EN-P3", "EN", P, "we", "we", 1, "1p", "—", "—", agr("m", "pl", "NOM"), 1, 1, "neutral", ["—"]),
    card("EN-N1", "EN", N, "book", "book", 1, "—", "—", "—", agr("*", "sg"), 5, 4, "neutral", ["—"]),
    card("EN-N2", "EN", N, "house", "house", 1, "—", "—", "—", agr("*", "sg"), 5, 4, "neutral", ["—"]),
    card("EN-N3", "EN", N, "car", "car", 1, "—", "—", "—", agr("*", "sg"), 5, 4, "neutral", ["—"]),
    card("EN-N4", "EN", N, "flowers", "flowers", 1, "—", "—", "—", agr("*", "pl"), 5, 4, "neutral", ["—"]),
    card("EN-D1", "EN", D, "the", "the", 2, "—", "—", "—", agr("*", "*"), 3, 2, "neutral", ["—"], det_type="determiner"),
    card("EN-D2", "EN", D, "red", "red", 2, "—", "—", "—", agr("*", "*"), 4, 3, "neutral", ["—"], det_type="adjective"),
    card("EN-C1", "EN", C, "and", "and", 1, "—", "—", "—", None, None, None, "neutral", ["—"], connector_type="clause"),
    card("EN-C2", "EN", C, "yesterday", "yesterday", 1, "—", "PAST", "—", None, None, None, "neutral", ["—"], connector_type="time"),
]

# ---------------- Japanese ----------------
cards += [
    card("JA-V1", "JA", V, "よみます", "read (polite)", 2, "*", "PRES", "ます (polite)", None, None, 5, "polite", ["R3", "R8"], True),
    card("JA-V2", "JA", V, "よんだ", "read (past, plain)", 2, "*", "PAST", "ta (plain past)", None, None, 5, "informal", ["R3"], True),
    card("JA-V3", "JA", V, "よむ", "read (plain)", 2, "*", "PRES", "u (plain)", None, None, 5, "informal", ["R3"], True),
    card("JA-V4", "JA", V, "いきます", "go (polite)", 2, "*", "PRES", "irregular (iku)", None, None, 5, "polite", ["R3", "R8"], True),
    card("JA-P1", "JA", P, "わたし", "I", 1, "1s", "—", "—", agr("*", "*"), 1, 1, "neutral", ["R3"]),
    card("JA-P2", "JA", P, "かれ", "he", 1, "3s", "—", "—", agr("m", "*"), 1, 1, "neutral", ["R3"]),
    card("JA-P3", "JA", P, "わたしたち", "we", 1, "1p", "—", "—", agr("*", "pl"), 1, 1, "neutral", ["R3"]),
    card("JA-N1", "JA", N, "ほん", "book", 1, "—", "—", "—", agr("*", "*"), 5, 4, "neutral", ["R9"]),
    card("JA-N2", "JA", N, "いえ", "house", 1, "—", "—", "—", agr("*", "*"), 5, 4, "neutral", ["R9"]),
    card("JA-N3", "JA", N, "くるま", "car", 1, "—", "—", "—", agr("*", "*"), 5, 4, "neutral", ["R9"]),
    card("JA-N4", "JA", N, "はな", "flower", 1, "—", "—", "—", agr("*", "*"), 5, 4, "neutral", ["R9"]),
    card("JA-D1", "JA", D, "この", "this", 2, "—", "—", "—", agr("*", "*"), 3, 2, "neutral", ["R9"], det_type="determiner"),
    card("JA-D2", "JA", D, "大きな", "big", 2, "—", "—", "—", agr("*", "*"), 4, 3, "neutral", ["R9"], det_type="adjective"),
    card("JA-C1", "JA", C, "は", "topic marker", 1, "—", "—", "—", None, None, None, "neutral", ["R5"], connector_type="particle"),
    card("JA-C2", "JA", C, "を", "object marker", 1, "—", "—", "—", None, None, None, "neutral", ["R5"], connector_type="particle"),
]

# ---------------- Phrases (10) ----------------
PH = "phrase"
cards += [
    card("ES-F1", "ES", PH, "me gusta", "I like it", 3, "1s", "PRES", "gustar (1s pres)", None, 2, 5, "neutral", ["R3"], True, True),
    card("ES-F2", "ES", PH, "he leído", "I have read", 3, "1s", "PAST", "haber + pp (1s)", None, 2, 5, "neutral", ["R3"], True, True),
    card("FR-F1", "FR", PH, "il y a", "there is", 3, "3s", "PRES", "il y a (fixed)", None, 2, 5, "neutral", ["R1"], True, True),
    card("FR-F2", "FR", PH, "j'ai lu", "I have read", 3, "1s", "PAST", "avoir + pp (1s)", None, 2, 5, "neutral", ["R1"], True, True),
    card("IT-F1", "IT", PH, "mi piace", "I like it", 3, "1s", "PRES", "piacere (1s pres)", None, 2, 5, "neutral", ["R3"], True, True),
    card("IT-F2", "IT", PH, "ho letto", "I have read", 3, "1s", "PAST", "avere + pp (1s)", None, 2, 5, "neutral", ["R3"], True, True),
    card("DE-F1", "DE", PH, "es gibt", "there is", 3, "3s", "PRES", "geben (3s pres)", None, 2, 5, "neutral", ["R1", "R7"], True, True),
    card("DE-F2", "DE", PH, "ich möchte", "I would like", 3, "1s", "COND", "irregular (mögen)", None, 2, 5, "polite", ["R1", "R7"], True, True),
    card("EN-F1", "EN", PH, "I would like", "I would like", 3, "1s", "COND", "would + base", None, 2, 5, "polite", ["R1"], True, True),
    card("JA-F1", "JA", PH, "おねがいします", "please", 3, "*", "PRES", "polite fixed", None, None, 5, "polite", ["R3", "R8"], True, True),
]

deck = OrderedDict()
deck["name"] = "ComboLingo starter deck"
deck["version"] = 1
deck["minCards"] = 3
deck["handLimit"] = 8
deck["notes"] = ("Six languages, 15 cards each, plus 10 phrases. Placeholder word list: "
                 "values and feature bundles conform to the settled strip, so Spark's curated "
                 "list can drop straight in.")
deck["groups"] = OrderedDict([
    ("verb", {"label": "Verb, finite", "value": 2}),
    ("pronoun", {"label": "Pronoun", "value": 1}),
    ("noun", {"label": "Noun", "value": 1}),
    ("detadj", {"label": "Determiner + adjective", "value": 2}),
    ("connector", {"label": "Connector / particle", "value": 1}),
    ("phrase", {"label": "Phrase (2+ words)", "value": 3}),
])
deck["frames"] = OrderedDict([
    ("A", "subject-verb-object: 1 pronoun · 2 verb · 3 determiner · 4 adjective · 5 noun"),
    ("B", "subject-object-verb: 1 pronoun · 2 determiner · 3 adjective · 4 noun · 5 verb"),
])
deck["ruleCodes"] = OrderedDict([
    ("R1", "pronoun required"),
    ("R3", "pro-drop: the pronoun may be omitted"),
    ("R5", "particle: slot-free glue"),
    ("R7", "verb second"),
    ("R8", "politeness marked"),
    ("R9", "wildcard glue: no agreement to satisfy"),
    ("R6", "dependent card licensed to carry a second tense"),
])
deck["cards"] = cards

# --- checks ---
errs = []
ids = [c["id"] for c in cards]
if len(cards) != 100:
    errs.append(f"card count {len(cards)}")
if len(set(ids)) != len(ids):
    errs.append("duplicate ids")
per_lang = Counter(c["lang"] for c in cards if c["group"] != PH)
for l in ["ES", "FR", "IT", "DE", "EN", "JA"]:
    if per_lang[l] != 15:
        errs.append(f"{l} has {per_lang[l]} cards")
grp = Counter(c["group"] for c in cards)
expect = {V: 24, P: 18, N: 24, D: 12, C: 12, PH: 10}
for g, n in expect.items():
    if grp[g] != n:
        errs.append(f"{g} {grp[g]} != {n}")
# values by group
for c in cards:
    ev = deck["groups"][c["group"]]["value"]
    if c["value"] != ev:
        errs.append(f"{c['id']} value {c['value']} != {ev}")
    if c["group"] == "verb" and not (c["slot"]["A"] or c["slot"]["B"]):
        errs.append(f"{c['id']} verb with no slot")
    if c["lang"] == "JA" and c["group"] == "verb" and c["slot"]["A"] is not None:
        errs.append(f"{c['id']} japanese verb should be B-only")

print("errors:", errs if errs else "none")
print("cards:", len(cards), "value total:", sum(c["value"] for c in cards))
print("per language:", dict(per_lang))
print("groups:", dict(grp))

with open("/home/user/agent-state/combolingo-ledger/deck.json", "w", encoding="utf-8") as f:
    json.dump(deck, f, ensure_ascii=False, indent=2)
print("wrote deck.json")
