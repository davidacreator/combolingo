#!/usr/bin/env python3
"""Add the expression / saying layer to deck.json (four cards per language).

A predicate expression is a whole little clause inside one card ("tengo
hambre"): finite, self-subject, verb slot. A formula expression is a fixed
saying with no verb ("buenos días"): slot-free, it floats in the clause and
adds face value and language count only (rule R10).
"""
import json

P = "/home/user/agent-state/combolingo-ledger/deck.json"
deck = json.load(open(P, encoding="utf-8"))

EX = {}


def pred(lang, n, word, gloss, say, pron, tense, conj, slot, rule, ctx="neutral"):
    return {
        "id": f"{lang}-E{n}", "lang": lang, "group": "expression", "word": word,
        "gloss": gloss, "value": 3, "pronoun": pron, "tense": tense, "conj": conj,
        "agreement": None, "slot": slot, "context": ctx, "rule": rule,
        "finite": True, "selfSubject": True, "say": say, "exprType": "predicate",
    }


def form(lang, n, word, gloss, say, ctx="neutral"):
    rule = ["R10"] + (["R8"] if ctx == "polite" else [])
    return {
        "id": f"{lang}-E{n}", "lang": lang, "group": "expression", "word": word,
        "gloss": gloss, "value": 2, "pronoun": "*", "tense": "—", "conj": "—",
        "agreement": None, "slot": {"A": None, "B": None}, "context": ctx,
        "rule": rule, "finite": False, "floats": True, "say": say,
        "exprType": "formula",
    }


AB = {"A": 2, "B": 5}
BONLY = {"A": None, "B": 5}

EX["ES"] = [
    pred("ES", 1, "tengo hambre", "I am hungry", "TEN-goh AHM-breh", "1s", "PRES", "tener (1s pres)", AB, ["R3"]),
    pred("ES", 2, "hace frío", "it is cold", "AH-seh FREE-oh", "3s", "PRES", "hacer (3s pres)", AB, ["R3"]),
    form("ES", 3, "buenos días", "good morning", "BWEH-nos DEE-as"),
    form("ES", 4, "por favor", "please", "por fah-BOR", "polite"),
]
EX["FR"] = [
    pred("FR", 1, "j'ai faim", "I am hungry", "zhay FAN", "1s", "PRES", "avoir (1s pres)", AB, ["R1"]),
    pred("FR", 2, "il fait beau", "the weather is nice", "eel fay BOH", "3s", "PRES", "faire (3s pres)", AB, ["R1"]),
    form("FR", 3, "s'il vous plaît", "please", "seel voo PLEH", "polite"),
    form("FR", 4, "merci beaucoup", "thank you very much", "mair-SEE boh-KOO", "polite"),
]
EX["IT"] = [
    pred("IT", 1, "ho fame", "I am hungry", "oh FAH-meh", "1s", "PRES", "avere (1s pres)", AB, ["R3"]),
    pred("IT", 2, "fa caldo", "it is hot", "fah KAHL-doh", "3s", "PRES", "fare (3s pres)", AB, ["R3"]),
    form("IT", 3, "buona giornata", "have a good day", "BWOH-nah jor-NAH-tah"),
    form("IT", 4, "grazie mille", "thanks a lot", "GRAH-tsee-eh MEEL-leh", "polite"),
]
EX["DE"] = [
    pred("DE", 1, "ich habe Hunger", "I am hungry", "ikh HAH-buh HOONG-er", "1s", "PRES", "haben (1s pres)", AB, ["R1", "R7"]),
    pred("DE", 2, "es ist kalt", "it is cold", "ess ist KALT", "3s", "PRES", "sein (3s pres)", AB, ["R1", "R7"]),
    form("DE", 3, "guten Morgen", "good morning", "GOO-ten MOR-gen"),
    form("DE", 4, "vielen Dank", "many thanks", "FEE-len DAHNK", "polite"),
]
EX["EN"] = [
    pred("EN", 1, "I'm hungry", "I am hungry", "eyem HUNG-gree", "1s", "PRES", "be (1s pres)", AB, ["R1"]),
    pred("EN", 2, "it's raining", "it is raining", "its RAY-ning", "3s", "PRES", "be + -ing", AB, ["R9"]),
    form("EN", 3, "good morning", "good morning", "good MOR-ning"),
    form("EN", 4, "thank you", "thank you", "THANK yoo", "polite"),
]
EX["JA"] = [
    pred("JA", 1, "おなかがすいた", "I am hungry", "onaka ga suita", "*", "PAST", "suku (plain past)", BONLY, ["R3"]),
    pred("JA", 2, "さむいです", "it is cold (polite)", "samui desu", "*", "PRES", "polite です", BONLY, ["R3", "R8"], "polite"),
    form("JA", 3, "おはようございます", "good morning", "ohayō gozaimasu", "polite"),
    form("JA", 4, "ありがとうございます", "thank you very much", "arigatō gozaimasu", "polite"),
]
EX["ZH"] = [
    pred("ZH", 1, "我饿了", "I am hungry", "wǒ è le", "1s", "PAST", "fixed + 了", AB, ["R3"]),
    pred("ZH", 2, "今天很冷", "it is cold today", "jīntiān hěn lěng", "*", "PRES", "fixed (no inflection)", AB, ["R3"]),
    form("ZH", 3, "早上好", "good morning", "zǎoshang hǎo"),
    form("ZH", 4, "非常感谢", "thank you very much", "fēicháng gǎnxiè", "polite"),
]

existing = {c["id"] for c in deck["cards"]}
added = []
for lang, cards in EX.items():
    for c in cards:
        if c["id"] in existing:
            continue
        added.append(c)

deck["cards"].extend(added)
deck["version"] = 3
deck["handLimit"] = 7
deck["groups"]["expression"] = {"label": "Expression / saying", "value": 2}
deck["ruleCodes"]["R10"] = "fixed saying: slot-free, no verb of its own"
deck["notes"] = (
    "Seven languages, 30 cards each (word, phrase and expression layers). "
    "Word list still a starter set: values and feature bundles conform to the strip, "
    "so Spark's curated list can drop straight in. Expressions: 14 predicate phrases "
    "(finite, self-subject) and 14 fixed sayings (slot-free, rule R10)."
)

# checks
ids = [c["id"] for c in deck["cards"]]
assert len(ids) == len(set(ids)), "duplicate ids"
for c in deck["cards"]:
    for k in ("id", "lang", "group", "word", "gloss", "value", "pronoun", "tense",
              "conj", "context", "rule", "slot"):
        assert c.get(k) is not None, (c["id"], k)
    if c["group"] == "expression" and c.get("exprType") == "predicate":
        assert c["finite"] is True and c["selfSubject"] is True
        assert c["slot"]["A"] or c["slot"]["B"]

json.dump(deck, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
from collections import Counter
print("cards:", len(ids), "added:", len(added))
print("per language:", dict(Counter(c["lang"] for c in deck["cards"])))
print("groups:", dict(Counter(c["group"] for c in deck["cards"])))
