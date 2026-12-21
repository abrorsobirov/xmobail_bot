"""Rebuilds data/tac.tsv.gz from tac_full.csv of https://github.com/MoazEb/tac-database (MIT).
Usage: python3 -I scripts/build-tac.py path/to/tac_full.csv data/tac.tsv.gz"""
import csv, gzip, re, sys

KEEP = {"5G", "4G", "LTE", "SE", "XL", "XS", "XR", "FE", "GT", "NFC", "II", "III", "IV", "LG", "HTC", "ZTE", "TCL", "BLU", "QIN", "CDMA", "DUOS", "UMTS"}
NICE = {"IPHONE": "iPhone", "IPAD": "iPad", "ONEPLUS": "OnePlus", "REALME": "realme", "VIVO": "vivo", "OPPO": "OPPO", "POCO": "POCO", "WATCH": "Watch"}

def word(w):
    u = w.upper()
    if u in NICE: return NICE[u]
    if u in KEEP or any(c.isdigit() for c in u): return re.sub(r"^(\d+)([A-Z])$", lambda m: m[1] + m[2].lower(), u) if u in {"4S", "5S", "6S", "5C"} else u
    return u[:1] + u[1:].lower()

rows = {}
with open(sys.argv[1], encoding="utf-8-sig", errors="replace") as f:
    for brand, tac, specs in (r for r in csv.reader(f) if len(r) == 3):
        brand, tac = brand.strip(), tac.strip()
        if not re.fullmatch(r"\d{8}", tac) or tac in rows: continue
        parts = [p.strip() for p in specs.split(",") if p.strip()]
        model = ""
        for p in parts[:2]:
            m = re.sub(rf"^(?:{re.escape(brand)}\s*)+", "", p, flags=re.I).strip()
            if m: model = m; break
        if not model: continue
        clean = lambda s: " ".join(word(w) for w in re.sub(r"[\t\r\n]", " ", s).split())
        rows[tac] = f"{tac}\t{clean(brand)}\t{clean(model)[:60]}"
with open(sys.argv[2], "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=9, mtime=0) as out:
    out.write(("\n" + "\n".join(rows[t] for t in sorted(rows)) + "\n").encode())
print(len(rows))
