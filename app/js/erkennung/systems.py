"""Ordnet Notenzeilen zu Systemen und Stimmen, ergänzt die Gruppierung von homr.

homr liest eine Seite nur dann mehrstimmig, wenn alle Systeme gleich viele Zeilen haben. Hier wird
die Zeilenzahl je System aus der Seite abgeleitet und jede Zeile einzeln der richtigen Stimme
zugeordnet. Zu jeder anderen möglichen Zeilenzahl entsteht zusätzlich eine Fassung zur Auswahl.
"""
import copy
import itertools
from collections import Counter

import numpy as np

import homr.main as hm
import homr.staff_parsing as sp
from homr.model import MultiStaff
from homr.music_xml_generator import XmlGeneratorArguments
from homr.transformer.vocabulary import EncodedSymbol

MAX_VOICES = 8


def _flat(rows):
    return [s for row in rows for s in row.staffs]


def _chunks(items, k):
    return [items[i : i + k] for i in range(0, len(items), k)]


def decide(rows, voices=0):
    """Zeilen je System, 0 wenn die Einteilung von homr bleiben soll. voices: Vorgabe, etwa aus der vorigen Seite."""
    flat = _flat(rows)
    n = len(flat)
    if any(s.is_grandstaff for s in flat):
        return 0
    if voices and n % voices == 0:
        return voices
    lens = [len(r.staffs) for r in rows]
    if len(set(lens)) == 1:
        return 0
    several = [x for x in lens if x > 1]
    k = min(several)
    if all(x % k == 0 for x in several) and n % k == 0:
        return k
    count = Counter(several).most_common()
    for k, _ in sorted(count, key=lambda c: (-c[1], c[0])):
        if n % k == 0 and k <= MAX_VOICES:
            return k
    return 0


def _clef(symbols):
    for s in symbols:
        if s.rhythm.startswith("clef"):
            return s.rhythm
        if s.rhythm.startswith(("note", "rest")):
            break
    return ""


def _family(clef):
    return clef.split("_")[1][:1] if "_" in clef else ""


def aligned(read, k):
    """Anteil benachbarter Zeilen im selben System, deren Taktstriche übereinander stehen."""
    good = total = 0
    for group in _chunks(read, k):
        for (_, a), (_, b) in zip(group, group[1:]):
            total += 1
            xa, xb = _bar_x(a), _bar_x(b)
            good += len(xa) == len(xb) and len(xa) > 0 and all(abs(p - q) < 0.02 for p, q in zip(xa, xb))
    return good / total if total else 0.0


def _bar_x(symbols):
    xs = [s.image_coordinates[0] for s in symbols if s.image_coordinates is not None]
    if not xs:
        return []
    width = max(1.0, max(xs) - min(xs))
    return [(s.image_coordinates[0] - min(xs)) / width for s in symbols if "barline" in s.rhythm and s.image_coordinates is not None]


def from_content(read):
    """Einzeln gelesene Zeilen: Gehören sie doch zusammen? Schlüssel wiederholen sich und Taktstriche stehen übereinander."""
    n = len(read)
    clefs = [_family(_clef(s)) for _, s in read]
    for k in range(2, min(n, MAX_VOICES) + 1):
        if n % k:
            continue
        pattern = clefs[:k]
        fits = sum(c == pattern[i % k] for i, c in enumerate(clefs)) / n
        if len(set(pattern)) > 1 and fits >= 0.9 and aligned(read, k) >= 0.75:
            return k
    return 0


def _slots(row, reference):
    """Welche Stimmen ein kürzeres System zeigt: erste Verteilung mit den meisten passenden Schlüsseln."""
    own = [_family(_clef(s)) for _, s in row]
    options = itertools.combinations(range(len(reference)), len(row))
    return max(options, key=lambda o: sum(reference[i] == c for i, c in zip(o, own)))


def assemble(rows):
    """rows: Systeme aus (Zeile, gelesene Zeichen). Ergebnis: Zeichen je Stimme."""
    size = max(len(r) for r in rows)
    full = next(r for r in rows if len(r) == size)
    reference = [_family(_clef(s)) for _, s in full]
    voices = [[] for _ in range(size)]
    rows = [level(r)[0] for r in rows]
    for row in rows:
        slots = tuple(range(size)) if len(row) == size else _slots(row, reference)
        for v in range(size):
            if v in slots:
                symbols = copy.deepcopy(row[slots.index(v)][1])
            else:
                symbols = sp._measure_rests_like(row[0][1], False, sp._leading_signs(full[v][1], ("clef",)))
            voices[v].extend(symbols)
            voices[v].append(EncodedSymbol("newline"))
    return [sp._clean_up_voice(v) for v in voices]


def _is_bar(s):
    return "barline" in s.rhythm or s.rhythm.startswith("repeat")


def _x(s):
    return s.image_coordinates[0] if s.image_coordinates is not None else None


def _sounding(s):
    return s.rhythm.startswith(("note", "rest", "measureRest"))


def _match(few, many):
    """Welche Einträge von many zu few gehören, in gleicher Reihenfolge und mit kleinstem Abstand."""
    return min(itertools.combinations(range(len(many)), len(few)), key=lambda c: sum(abs(many[i] - x) for i, x in zip(c, few)))


def level(row):
    """Gleicht die Zahl der Takte eines Systems an die Mehrheit seiner Zeilen an.

    Ohne diesen Abgleich verschiebt ein einziger falsch gelesener Strich eine Stimme bis zum Seitenende.
    Die gelesenen Lagen der Striche sind ungenau, deshalb zählt zuerst ihre Anzahl."""
    bars = [[(i, _x(s)) for i, s in enumerate(x) if _is_bar(s) and _x(s) is not None] for _, x in row]
    counts = Counter(len(b) for b in bars)
    if len(counts) == 1:
        return row, False
    (count, votes), *rest = counts.most_common()
    if count == 0 or (rest and rest[0][1] == votes):
        return _trim(row, bars)
    known = [float(np.median([b[i][1] for b in bars if len(b) == count])) for i in range(count)]
    out = []
    for (staff, symbols), b in zip(row, bars):
        symbols = list(symbols)
        if abs(len(b) - count) > 3:
            pass
        elif len(b) > count:
            keep = {b[i][0] for i in _match(known, [x for _, x in b])}
            last = max(keep)
            if not any(s.rhythm.startswith("note") for s in symbols[last + 1 :]):
                symbols = symbols[: last + 1]
            drop = {i for i, _ in b if i not in keep}
            symbols = [s for i, s in enumerate(symbols) if i not in drop]
        elif b and len(b) < count:
            there = set(_match([x for _, x in b], known))
            for x in (x for i, x in enumerate(known) if i not in there):
                at = next((i for i, s in enumerate(symbols) if _sounding(s) and _x(s) is not None and _x(s) > x and (i == 0 or symbols[i - 1].rhythm != "chord")), None)
                if at:
                    symbols.insert(at, EncodedSymbol("barline"))
        out.append((staff, symbols))
    return out, True


def _trim(row, bars):
    """Zwei uneinige Zeilen: nur entfernen, was ohne Noten hinter dem Ende der anderen steht."""
    ends = [b[-1][1] if b else 0 for b in bars]
    end = min(e for e in ends)
    out, changed = [], False
    for (staff, symbols), b in zip(row, bars):
        inside = [i for i, x in b if x <= end + 0.025 * (staff.max_x - staff.min_x)]
        if len(inside) < len(b) and inside and not any(s.rhythm.startswith("note") for s in symbols[inside[-1] + 1 :]):
            symbols, changed = list(symbols)[: inside[-1] + 1], True
        out.append((staff, symbols))
    return out, changed


def _info(staffs):
    out = []
    for si, staff in enumerate(staffs):
        for s in staff:
            c = getattr(s, "browser_confidence", None)
            if s.image_coordinates is not None and c is not None:
                x, y = s.image_coordinates
                out.append([si, round(float(x)), round(float(y)), s.rhythm, s.pitch, [round(v, 3) for v in c]])
    return out


def _box(staff, to_image):
    """Linke obere Ecke einer Notenzeile und Linienabstand im Seitenbild, etwa um die Taktnummer darüber zu finden."""
    to_image = to_image or (lambda p: p)
    first = staff.grid[0]
    lines = sorted(first.y)[:5]
    top, bottom = lines[0], lines[-1]
    x, y = to_image((first.x, top))
    _, low = to_image((first.x, bottom))
    return [round(float(x)), round(float(y)), round(float(low - y) / 4, 1)]


def read(path, config, voices=0):
    """Liest eine Seite. alt: Fassungen mit anderer Zeilenzahl je System."""
    seen = []
    boxes = {}
    state = {"k": 0}
    original = hm.repair_systems, sp.parse_staff_image

    def repair(debug, rows):
        rows = original[0](debug, rows)
        state["k"] = decide(rows, voices)
        if state["k"]:
            flat = sorted(_flat(rows), key=lambda s: s.min_y)
            rows = [MultiStaff(c, []) for c in _chunks(flat, state["k"])]
        state["rows"] = rows
        return rows

    def parse(debug, index, staff, *a, **kw):
        symbols = original[1](debug, index, staff, *a, **kw)
        seen.append((staff, copy.deepcopy(symbols)))
        boxes[id(staff)] = _box(staff, kw.get("page_to_input_image") or (a[3] if len(a) > 3 else None))
        return symbols

    hm.repair_systems, sp.parse_staff_image = repair, parse
    try:
        staffs, title = hm.read_page(path, config)
    finally:
        hm.repair_systems, sp.parse_staff_image = original
    single = [(s, x) for s, x in sorted(seen, key=lambda q: q[0].min_y) if len(x) > 0]
    plain = len(single) > 0 and not any(s.is_grandstaff for s, _ in single)
    k = max(len(r.staffs) for r in state["rows"])
    if plain:
        if k == 1 and not voices:
            k = from_content(single) or 1
        by_staff = {id(s): x for s, x in single}
        rows = _chunks(single, k) if len(single) % k == 0 and (k == 1 or state["k"] or all(len(r.staffs) == 1 for r in state["rows"])) else [r for r in ([(s, by_staff[id(s)]) for s in q.staffs if id(s) in by_staff] for q in state["rows"]) if r]
        if k > 1:
            staffs = assemble(rows)

    def result(s):
        xml = hm.write_page(path, s, title, XmlGeneratorArguments(False, None, None), None)
        with open(xml, encoding="utf-8") as f:
            return {"xml": f.read(), "symbols": _info(s)}

    out = {**result(staffs), "k": k, "n": len(single), "alt": {}, "staffs": [boxes[id(s)] for s, _ in single], "rows": [len(r) for r in rows] if plain else []}
    if plain:
        for other in range(1, min(len(single), MAX_VOICES) + 1):
            if other != k and len(single) % other == 0:
                out["alt"][str(other)] = result(assemble(_chunks(single, other)))
    return out
