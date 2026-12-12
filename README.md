# ComboLingo — Card Ledger

A four-player table for ComboLingo, the multilingual card game. No build step:
`index.html`, `styles.css`, `app.js`, `engine.js`, `deck.json` and `assets/cards/`.
Open `index.html`, or serve it with `python3 -m http.server 4188`.

## The table

- Four seats around one board (south, west, north, east). A round deals **seven cards to each player** from a shuffled deck.
- Turns pass clockwise. Each player builds **one sentence of three or more cards** from their hand on the shared board and ends the turn.
- A legal sentence scores and its cards leave that player's hand. A rejected sentence returns its cards to the hand and the turn passes with no points.
- After four turns the round is over: the highest total wins, and **Deal next round** deals fresh hands.

## Scoring

1. **Card points.** Every card prints a value. A legal sentence scores the sum of its cards, so more cards is more points.
2. **Grammar first.** The sentence has to pass the five rules — the English read of the table. Break one rule and it scores nothing.
3. **Second-language bonus.** For every language other than English that the sentence also reads in (its cards sit in a clause resolved in that language's own order, SVO or SOV for Japanese):
   `bonus = highest card value in that language × total value of that language's cards`.
   A sentence that reads in three languages collects three bonuses.

## The deck (222 cards)

Seven languages: ES, FR, IT, DE, EN, JA, ZH. Layers: words (verbs, pronouns, nouns,
determiners/adjectives, connectors), phrases, expressions and picture cards.

- **Expressions** — 14 predicate phrases that are a whole little clause in one card
  (`tengo hambre`), and 14 fixed sayings with no verb (`buenos días`, `por favor`).
  Sayings float: slot-free glue that adds card points and counts for its language, but
  cannot carry a clause (rule R10).
- **Picture cards** — 12 cards with no written word. The image is the card; the strip
  still gives pronoun, tense, conjugation, agreement, slot, context and rule.
- **Category colour** — the left edge of every card, and the legend under the filters,
  is coloured by category: verb, pronoun, noun, determiner/adjective, connector, phrase,
  expression, picture.

## Deck format

`deck.json` is the only thing that needs swapping. `deck.cards` holds one object per card:

```
id, lang, group, word, gloss, value,
pronoun, tense, conj, agreement, slot, context, rule,
finite, [selfSubject], [connectorType], [detType], [floats], [img], [exprType], [say]
```

- `pronoun` — `1s 2s 3s 1p 2p 3p`, `*` (no person marking) or `—`.
- `tense` — PRES PAST FUT COND SUBJ IMP, `—`.
- `agreement` — `{gender, number, case}`; `*` is a wildcard for that feature.
- `slot` — `{A: n|null, B: n|null}`; `A` = SVO (1 pronoun, 2 verb, 3 determiner,
  4 adjective, 5 noun), `B` = SOV (1 pronoun, 2 determiner, 3 adjective, 4 noun, 5 verb).
  A word may carry a position in both frames; the engine resolves one frame per clause.
- `rule` — array of codes. Engine-enforced: R1 pronoun required, R3 pro-drop, R6 licensed
  dependent tense, R7 verb second, R8 politeness marker. R5/R9/R10 are labels for
  slot-free glue (R10 = fixed saying).
- `finite` — true on verbs, on phrases and on predicate expressions that contain a verb.
- `selfSubject` — true on cards that carry their own subject.
- `floats` — true on fixed sayings: the card is slot-free and carries no verb.
- `img` — path to the card picture; `word` still holds the word for tooltips and the log.
- `connectorType` — `clause` (splits clauses), `particle` (slot-free glue), `time` (slot-free, carries a tense).
- `detType` — `determiner` or `adjective` on detadj cards, for the agreement pairs.

`deck.minCards` (3) and `deck.handLimit` (7) are read by the ledger. `deck.ruleCodes`
fills the legend. The loader validates the shape and refuses a broken deck.

## Tests

`node test.js` — 34 cases: legal builds in every language, every clash field, the
per-language bonus, sayings floating, predicate expressions as the clause verb, picture
cards, the seven-card hand and the deck's shape.

## Scripts

- `add_expressions.py` — appends the expression layer (idempotent by id).
- `add_pictures.py` — appends the picture cards (idempotent by id).
- `assets/cards/sheet.png` — the pictogram sheet the twelve card pictures were cut from.
- `build_deck.py` — the original starter-deck generator (version 1 shape).
