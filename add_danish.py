#!/usr/bin/env python3
"""Danish joins the deck.

Danish present tense does not change with the person (jeg læser, du læser,
han læser), so every verb card marks no person and the strip says so. Nouns
carry common (c) or neuter (n) gender; determiners match it.
"""
import json

P = "deck.json"
deck = json.load(open(P, encoding="utf-8"))

A_VERB = {"A": 2, "B": 5}
A_NOUN = {"A": 5, "B": 4}
A_PRON = {"A": 1, "B": 1}
A_DET = {"A": 3, "B": 2}
A_ADJ = {"A": 4, "B": 3}


def card(i, group, word, gloss, value, say, **kw):
    c = {
        "id": i, "lang": "DA", "group": group, "word": word, "gloss": gloss,
        "value": value, "pronoun": "—", "tense": "—", "conj": "—",
        "agreement": None, "slot": A_NOUN, "context": "neutral",
        "rule": [], "finite": False, "say": say,
    }
    c.update(kw)
    return c


cards = []

# ---- verbs, present, no person change
verbs = [
    ("læser", "reads", "LEH-ser", "read"), ("skriver", "writes", "SKREE-ver", "write"),
    ("taler", "speaks", "TAH-ler", "speak"), ("spiser", "eats", "SPEE-ser", "eat"),
    ("bor", "lives", "bor", "live"), ("går", "walks", "gawr", "walk"),
    ("ser", "sees", "sehr", "see"), ("køber", "buys", "KUH-ber", "buy"),
]
for n, (w, g, say, _) in enumerate(verbs, start=1):
    cards.append(card("DA-V%d" % n, "verb", w, g, 2, say,
                      pronoun="*", tense="PRES", conj="-r (same for every person)",
                      slot=A_VERB, finite=True, rule=["R3"]))

# ---- nouns
nouns = [
    ("bog", "book", "boh", "c"), ("hus", "house", "hoos", "n"),
    ("kat", "cat", "kat", "c"), ("blomst", "flower", "blomst", "c"),
    ("bord", "table", "bohr", "n"), ("vand", "water", "van", "n"),
    ("te", "tea", "teh", "c"), ("bil", "car", "beel", "c"),
    ("hund", "dog", "hoon", "c"), ("kaffe", "coffee", "KAH-fuh", "c"),
]
for n, (w, g, say, gen) in enumerate(nouns, start=1):
    cards.append(card("DA-N%d" % n, "noun", w, g, 1, say, slot=A_NOUN,
                      agreement={"gender": gen, "number": "sg", "case": "*"}))

# ---- pronouns
prons = [
    ("jeg", "I", "yigh", "1s", "m", "sg"), ("du", "you", "doo", "2s", "m", "sg"),
    ("han", "he", "han", "3s", "m", "sg"), ("vi", "we", "vee", "1p", "m", "pl"),
    ("de", "they", "dee", "3p", "m", "pl"),
]
for n, (w, g, say, person, gen, num) in enumerate(prons, start=1):
    cards.append(card("DA-P%d" % n, "pronoun", w, g, 1, say, slot=A_PRON,
                      pronoun=person, agreement={"gender": gen, "number": num, "case": "NOM"}))

# ---- determiners and adjectives
cards.append(card("DA-D1", "detadj", "den", "the", 2, "den", slot=A_DET,
                  agreement={"gender": "c", "number": "sg", "case": "*"}))
cards.append(card("DA-D2", "detadj", "det", "the", 2, "deh", slot=A_DET,
                  agreement={"gender": "n", "number": "sg", "case": "*"}))
for n, (w, g, say) in enumerate([("stor", "big", "stohr"), ("lille", "small", "LEEL-uh"),
                                 ("smuk", "beautiful", "smook"), ("rød", "red", "ruhth")], start=3):
    cards.append(card("DA-D%d" % n, "detadj", w, g, 2, say, slot=A_ADJ,
                      agreement={"gender": "*", "number": "*", "case": "*"}))

# ---- connectors
cards.append(card("DA-C1", "connector", "og", "and", 1, "oh",
                  slot={"A": None, "B": None}, connectorType="clause"))
cards.append(card("DA-C2", "connector", "men", "but", 1, "men",
                  slot={"A": None, "B": None}, connectorType="clause"))
cards.append(card("DA-C3", "connector", "i går", "yesterday", 1, "ee gawr",
                  slot={"A": None, "B": None}, connectorType="time", tense="PAST"))

# ---- expressions
exprs = [
    ("jeg er sulten", "I am hungry", "yigh air SOOL-ten", "1s", "PRES"),
    ("det er koldt", "it is cold", "deh air kolt", "3s", "PRES"),
    ("vejret er godt", "the weather is nice", "VY-reht air got", "3s", "PRES"),
    ("god morgen", "good morning", "goh MOR-en", "*", "—"),
    ("tak", "thank you", "tak", "*", "—"),
    ("mange tak", "many thanks", "MANG-uh tak", "*", "—"),
]
for n, (w, g, say, person, tense) in enumerate(exprs, start=1):
    finite = tense != "—"
    cards.append(card("DA-E%d" % n, "expression", w, g, 3, say,
                      pronoun=person, tense=tense,
                      conj="fixed form" if finite else "—",
                      slot=A_VERB if finite else {"A": None, "B": None},
                      finite=finite, selfSubject=True,
                      rule=["R1"] if finite else []))

# ---- phrases
phrases = [
    ("jeg kan lide det", "I like it", "yigh kan LEE-uh deh", "1s", "PRES", []),
    ("der er", "there is", "dair air", "3s", "PRES", ["R1"]),
    ("jeg vil gerne", "I would like", "yigh vil GAIR-nuh", "1s", "COND", ["R1"]),
]
for n, (w, g, say, person, tense, rules) in enumerate(phrases, start=1):
    cards.append(card("DA-X%d" % n, "phrase", w, g, 3, say,
                      pronoun=person, tense=tense, conj="fixed form",
                      slot=A_VERB, finite=True, selfSubject=True,
                      context="polite" if tense == "COND" else "neutral",
                      rule=rules))

have = {c["id"] for c in deck["cards"]}
added = [c for c in cards if c["id"] not in have]
deck["cards"].extend(added)
deck["version"] = 8
json.dump(deck, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
from collections import Counter
print("added", len(added), "total", len(deck["cards"]))
print(dict(Counter(c["lang"] for c in deck["cards"])))
