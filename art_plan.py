#!/usr/bin/env python3
"""One drawing per meaning, shared by every card that means the same thing.

The deck repeats a concept across languages (book in eight of them), so the
picture is made once per concept and pinned to every card carrying that gloss.
Run: python3 art_plan.py --list | --apply
"""
import json
import sys

P = "deck.json"
ART = "assets/art/"

# concept key -> (prompt subject, [glosses it covers])
CONCEPTS = [
    # ---- things
    ("book", "a closed hardback book seen at a slight angle", ["book"]),
    ("house", "a small house with a pitched roof and one window", ["house"]),
    ("car", "a small rounded car seen from the side", ["car"]),
    ("cat", "a sitting cat with a curled tail", ["cat"]),
    ("dog", "a standing dog with a wagging tail", ["dog"]),
    ("flower", "a single flower on a stem with two leaves", ["flower"]),
    ("flowers", "a small bunch of flowers", ["flowers"]),
    ("coffee", "a coffee cup on a saucer with steam curls", ["coffee"]),
    ("tea", "a glass cup of tea with a tea bag string", ["tea"]),
    ("water", "a clear glass of water on a saucer", ["water"]),
    ("table", "a small round wooden table", ["table"]),
    ("music", "a pair of musical notes and a small tambourine", ["music"]),
    ("movie", "a film clapperboard and a strip of film", ["movie"]),
    ("problem", "a person scratching their head beside a tangled knot", ["problem"]),

    # ---- actions
    ("read", "a person sitting and reading an open book", ["read", "I read", "he reads", "reads",
                                                         "read (past)", "read (plain)", "read (polite)",
                                                         "read (past, plain)", "we read", "I read (past)",
                                                         "I would read", "he reads", "will read"]),
    ("speak", "a person talking with a small speech bubble", ["speak", "speaks", "I speak", "he speaks",
                                                             "speak (polite)"]),
    ("eat", "a person eating from a bowl with a spoon", ["eat", "eats", "I eat", "he eats", "eat (polite)",
                                                         "eats"]),
    ("live", "a person standing beside a house with a heart above it", ["live", "lives", "I live", "he lives",
                                                                        "live (polite)"]),
    ("see", "a person looking through a pair of hands like binoculars", ["see", "sees", "I see", "he sees",
                                                                        "see (polite)"]),
    ("go", "a person walking with a small bag, a path behind them", ["go (polite)", "walks"]),
    ("write", "a hand writing with a pen on paper", ["writes"]),
    ("buy", "a person holding a shopping bag beside a coin", ["buys"]),
    ("want", "a person with a thought bubble holding a cup", ["I would like", "would like", "I like it",
                                                              "I would have", "I like it"]),
    ("have-read", "a person closing a finished book with a tick above", ["I have read", "have read"]),

    # ---- grammar pictures
    ("i", "a person pointing at their own chest", ["I"]),
    ("you", "a person pointing at the reader with both hands", ["you"]),
    ("he", "a man standing and waving", ["he"]),
    ("we", "three small people standing together", ["we"]),
    ("they", "a small group of people seen from behind", ["they"]),
    ("the", "a hand pointing at a book on a table", ["the"]),
    ("this", "a finger pointing down at a single cup", ["this"]),
    ("red", "a red painted square swatch with a brush", ["red"]),
    ("big", "a large elephant beside a tiny mouse", ["big"]),
    ("small", "a tiny mouse beside a large elephant", ["small"]),
    ("beautiful", "a flower with sparkles around it", ["beautiful", "great"]),
    ("and", "two arrows joining into one", ["and"]),
    ("but", "one path splitting into two, one blocked", ["but"]),
    ("yesterday", "a calendar page with an arrow pointing back", ["yesterday"]),
    ("topic", "a small signpost labelled with a flag", ["topic marker"]),
    ("object", "a small arrow pointing at a parcel", ["object marker"]),

    # ---- sayings
    ("hungry", "a person holding their stomach beside a plate", ["I am hungry"]),
    ("morning", "a rising sun over a small hill with a bird", ["good morning"]),
    ("goodday", "a person waving under a smiling sun", ["have a good day"]),
    ("cold", "a person in a scarf with snowflakes", ["it is cold", "it is cold (polite)", "it is cold today"]),
    ("hot", "a person fanning themselves under a bright sun", ["it is hot"]),
    ("rain", "a rain cloud with drops and a small umbrella", ["it is raining"]),
    ("weather", "a sun and a cloud together over a hill", ["the weather is nice"]),
    ("thanks", "two hands pressed together in thanks", ["thank you", "thank you very much", "many thanks",
                                                        "thanks a lot"]),
    ("please", "a hand held out open with a small star", ["please"]),
    ("there-is", "an open box with an object inside", ["there is"]),

    # ---- punctuation cards
    ("fullstop", "a single large round dot at the end of a short line", ["full stop"]),
    ("comma", "a single comma shape with a small curl", ["comma"]),
    ("qmark", "a large question mark shape", ["question mark", "opening question mark"]),
    ("emark", "a large exclamation mark shape", ["exclamation mark", "opening exclamation mark"]),
    ("quotes", "a pair of quotation marks around a small speech bubble", ["opening quote", "closing quote"]),
]


def key_for(gloss):
    g = (gloss or "").lower().strip()
    for key, _subject, glosses in CONCEPTS:
        if g in [x.lower() for x in glosses]:
            return key
    return None


def main():
    deck = json.load(open(P, encoding="utf-8"))
    if "--list" in sys.argv:
        missing = {}
        for c in deck["cards"]:
            if c["group"] == "image":
                continue
            k = key_for(c.get("gloss"))
            if not k:
                missing.setdefault(c.get("gloss"), 0)
                missing[c.get("gloss")] += 1
        print("unmapped glosses:", json.dumps(missing, ensure_ascii=False))
        print("concepts:", len(CONCEPTS))
        return
    if "--apply" in sys.argv:
        n = 0
        for c in deck["cards"]:
            if c["group"] == "image":
                continue
            k = key_for(c.get("gloss"))
            if k:
                c["art"] = ART + k + ".png"
                n += 1
        json.dump(deck, open(P, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print("cards with art:", n)


if __name__ == "__main__":
    main()
