#!/usr/bin/env python3
"""Picture cards: no written word on the face, an image carries the meaning.

The card keeps its full strip (pronoun, tense, conjugation, agreement, slot,
context, rule) so it plays exactly like its word card. The gloss stays in the
data for the tooltip, the one-language lesson and the turn log.
"""
import json

P = "/home/user/agent-state/combolingo-ledger/deck.json"
deck = json.load(open(P, encoding="utf-8"))

AB = {"A": 2, "B": 5}
BONLY = {"A": None, "B": 5}
NOUN = {"A": 5, "B": 4}


def img_card(id_, lang, img, word, gloss, say, group, value, **kw):
    c = {
        "id": id_, "lang": lang, "group": "image", "word": word, "gloss": gloss,
        "value": value, "pronoun": "—", "tense": "—", "conj": "—",
        "agreement": None, "slot": NOUN, "context": "neutral", "rule": [],
        "finite": False, "say": say, "img": "assets/cards/" + img + ".png",
        "cardType": group,
    }
    c.update(kw)
    return c


cards = [
    # EN
    img_card("EN-I1", "EN", "eating-man", "eats", "eats", "eets", "verb", 3,
             pronoun="3s", tense="PRES", conj="-s (3s pres)", slot=AB,
             agreement=None, finite=True, rule=["R9"], cardType="verb"),
    img_card("EN-I2", "EN", "house", "house", "house", "howss", "noun", 3,
             agreement={"gender": "*", "number": "sg", "case": "*"}),
    # ES
    img_card("ES-I1", "ES", "coffee", "café", "coffee", "kah-FEH", "noun", 3,
             agreement={"gender": "m", "number": "sg", "case": "*"}),
    # FR
    img_card("FR-I1", "FR", "cat", "chat", "cat", "shah", "noun", 3,
             agreement={"gender": "m", "number": "sg", "case": "*"}),
    img_card("FR-I2", "FR", "reading-woman", "lit", "reads", "lee", "verb", 3,
             pronoun="3s", tense="PRES", conj="-t (3s pres)", slot=AB,
             finite=True, rule=["R1"], cardType="verb"),
    # IT
    img_card("IT-I1", "IT", "dog", "cane", "dog", "KAH-neh", "noun", 3,
             agreement={"gender": "m", "number": "sg", "case": "*"}),
    img_card("IT-I2", "IT", "sleeping", "dorme", "sleeps", "DOR-meh", "verb", 3,
             pronoun="3s", tense="PRES", conj="-e (3s pres)", slot=AB,
             finite=True, rule=["R3"], cardType="verb"),
    # DE
    img_card("DE-I1", "DE", "car", "Auto", "car", "OW-toh", "noun", 3,
             agreement={"gender": "n", "number": "sg", "case": "*"}),
    img_card("DE-I2", "DE", "rain-cloud", "regnet", "it rains", "RAYG-net", "verb", 3,
             pronoun="3s", tense="PRES", conj="-et (3s pres)", slot=AB,
             finite=True, rule=["R1", "R7"], cardType="verb"),
    # JA
    img_card("JA-I1", "JA", "eating-chopsticks", "たべます", "eats (polite)", "tabemasu", "verb", 3,
             pronoun="*", tense="PRES", conj="polite -ます", slot=BONLY,
             context="polite", finite=True, rule=["R3", "R8"], cardType="verb"),
    # ZH
    img_card("ZH-I1", "ZH", "tea", "茶", "tea", "chá", "noun", 3,
             agreement={"gender": "*", "number": "sg", "case": "*"}),
    img_card("ZH-I2", "ZH", "umbrella-rain", "下雨", "it rains", "xiàyǔ", "verb", 3,
             pronoun="*", tense="PRES", conj="fixed (no inflection)", slot=AB,
             finite=True, rule=["R3"], cardType="verb"),
]

have = {c["id"] for c in deck["cards"]}
added = [c for c in cards if c["id"] not in have]
deck["cards"].extend(added)
deck["groups"]["image"] = {"label": "Picture card", "value": 3}
deck["version"] = 4
deck["notes"] = (
    "Seven languages, word + phrase + expression + picture layers. 222 cards. "
    "Picture cards carry an image instead of a word on the face; their strip is "
    "identical to the matching word card. Starter word list: values and feature "
    "bundles conform to the strip, so Spark's curated list can drop straight in."
)

ids = [c["id"] for c in deck["cards"]]
assert len(ids) == len(set(ids))
for c in added:
    assert c["img"] and c["word"]
json.dump(deck, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
from collections import Counter
print("cards:", len(ids), "added:", len(added))
print("per language:", dict(Counter(c["lang"] for c in deck["cards"])))
