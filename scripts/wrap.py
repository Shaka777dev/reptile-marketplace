"""wrap.py FILE 'string1' 'string2' ...  -> wraps exact UI strings in tr().
Handles JSX text  >Text<  and attributes  attr="Text"  (label, title, description,
placeholder, submitLabel, pendingText, hint, confirm, aria-label) and plain "Text" in {} expressions via --expr."""
import re, sys, json
path = sys.argv[1]
strings = sys.argv[2:]
s = open(path, encoding="utf-8").read()
missing = []
for text in strings:
    expr = text.startswith("EXPR:")
    if expr: text = text[5:]
    lit = json.dumps(text, ensure_ascii=False)
    n0 = s
    if expr:
        s = s.replace(lit, f"tr({lit})")
    else:
        # JSX text node (possibly surrounded by whitespace)
        s = re.sub(r'>(\s*)' + re.escape(text) + r'(\s*)<', lambda m: f'>{m.group(1)}{{tr({lit})}}{m.group(2)}<', s)
        for attr in ["label", "title", "description", "placeholder", "submitLabel", "pendingText", "hint", "confirm", "aria-label", "emptyText"]:
            s = s.replace(f'{attr}={lit}', f'{attr}={{tr({lit})}}')
    if s == n0: missing.append(text)
open(path, "w", encoding="utf-8").write(s)
if missing: print("NOT FOUND in", path, ":", missing)
