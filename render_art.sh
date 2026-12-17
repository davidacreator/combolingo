#!/usr/bin/env bash
# Render the missing concept drawings, a few at a time so no single call runs long.
set -u
cd "$(dirname "$0")"
LIMIT="${1:-6}"
mkdir -p assets/art
python3 - "$LIMIT" <<'PY'
import json, subprocess, sys, os
sys.path.insert(0, ".")
from art_plan import CONCEPTS, ART

limit = int(sys.argv[1])
made = 0
style = "assets/cards/eating-man.png"
for key, subject, _glosses in CONCEPTS:
    out = ART + key + ".png"
    if os.path.exists(out) and os.path.getsize(out) > 2000:
        continue
    if made >= limit:
        break
    prompt = ("%s, simple flat line illustration, dark green outline, terracotta and cream palette, "
              "warm cream background, no text, no letters, centered, one subject, "
              "matching a simple flat card game icon set" % subject)
    cmd = ["de", "image", prompt, "--task", "illustration", "-i", style, "-r", "1:1", "-o", out]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
    ok = os.path.exists(out) and os.path.getsize(out) > 2000
    print(("ok   " if ok else "FAIL ") + key, flush=True)
    if not ok:
        print(r.stdout[-300:], r.stderr[-300:], flush=True)
    made += 1
print("rendered", made)
PY
