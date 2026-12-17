import glob
import os
import re
from collections import Counter

css_files = sorted(glob.glob("docs/wp-content/litespeed/css/*.css"))
print(f"Total CSS files: {len(css_files)}")

hex_counter = Counter()
rgb_counter = Counter()
learn_rules = []
grad_rules = []

for fpath in css_files:
    with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
        txt = f.read()
    for m in re.findall(r"#[0-9a-fA-F]{3,8}\b", txt):
        hex_counter[m.lower()] += 1
    for m in re.findall(r"rgba?\([^)]{1,40}\)", txt, re.IGNORECASE):
        rgb_counter[m.lower().replace(" ", "")] += 1
    # Extract rules containing learn- or lp- or eq-block or equation-panel
    for m in re.findall(r"[^{};]*(?:learn-|lp-|eq-block|eq-head|eq-line|equation-panel|readout-)[^{};]*\{[^}]+\}", txt):
        if len(learn_rules) < 80:
            learn_rules.append(m.strip()[:220])
    for m in re.findall(r"[^{};]*\{[^}]*gradient\([^}]+\}", txt):
        if len(grad_rules) < 40:
            grad_rules.append(m.strip()[:200])

print("\n=== TOP 50 HEX COLORS ===")
for k, v in hex_counter.most_common(50):
    print(f"  {k}: {v}")

print("\n=== TOP 40 RGB/RGBA COLORS ===")
for k, v in rgb_counter.most_common(40):
    print(f"  {k}: {v}")

print(f"\n=== LEARN / LP / EQ RULES (showing {min(50, len(learn_rules))}) ===")
seen = set()
for r in learn_rules:
    if r not in seen:
        seen.add(r)
        print(" ", r)
        if len(seen) >= 50:
            break

print(f"\n=== REMAINING GRADIENTS (showing {min(25, len(grad_rules))}) ===")
seen_g = set()
for g in grad_rules:
    if g not in seen_g:
        seen_g.add(g)
        print(" ", g)
        if len(seen_g) >= 25:
            break
