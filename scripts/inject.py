"""inject.py FILE [ANCHOR] -> add getTranslator import and `const { lang, tr } = await getTranslator();` after the first
line matching ANCHOR (default: 'await requireManager();' or 'await requireAdmin();')."""
import sys, re
p = sys.argv[1]; anchor = sys.argv[2] if len(sys.argv) > 2 else None
s = open(p, encoding="utf-8").read()
if 'from "@/lib/lang"' not in s:
    lines = s.split("\n")
    idx = max(i for i, l in enumerate(lines) if l.startswith("import "))
    lines.insert(idx + 1, 'import { getTranslator } from "@/lib/lang";')
    s = "\n".join(lines)
if "await getTranslator()" not in s:
    pats = [anchor] if anchor else ["await requireManager();", "await requireAdmin();"]
    for pat in pats:
        m = re.search(r"\n(\s*)([^\n]*" + re.escape(pat) + r"[^\n]*)\n", s)
        if m:
            s = s[: m.end()] + f"{m.group(1)}const {{ lang, tr }} = await getTranslator();\n" + s[m.end():]
            break
    else:
        print("ANCHOR NOT FOUND", p)
open(p, "w", encoding="utf-8").write(s)
