#!/usr/bin/env python3
"""Build a read-only, atomically published catalog from the official GeoNames dumps."""

import argparse
import io
import math
import os
import sqlite3
import tempfile
import unicodedata
import zipfile
from pathlib import Path


DISPLAY_LANGS = ("ru", "en", "de", "nl")
FOLD_LETTERS = str.maketrans({"ß": "ss", "æ": "ae", "œ": "oe", "ø": "o", "ł": "l"})


def lines(path, member):
    with zipfile.ZipFile(path) as archive, archive.open(member) as stream:
        yield from io.TextIOWrapper(stream, encoding="utf-8")


def batches(db, sql, rows, size=10000):
    batch = []
    for row in rows:
        batch.append(row)
        if len(batch) == size:
            db.executemany(sql, batch)
            batch.clear()
    db.executemany(sql, batch)
    db.commit()


def normalized(name):
    text = unicodedata.normalize("NFKC", name).lower().replace("ё", "е")
    return " ".join("".join(c if c.isalnum() else " " for c in text).split())


def folded(name):
    text = normalized(name)
    if text.isascii():
        return text
    letters = []
    latin = False
    for char in unicodedata.normalize("NFKD", text):
        if unicodedata.category(char).startswith("M"):
            if latin:
                continue
        else:
            latin = unicodedata.name(char, "").startswith("LATIN ")
        letters.append(char)
    return unicodedata.normalize("NFC", "".join(letters)).translate(FOLD_LETTERS)


def places(path, subdivisions):
    for line in lines(path, "allCountries.txt"):
        f = line.rstrip("\r\n").split("\t")
        if len(f) != 19 or not f[1]:
            continue
        if f[6:8] == ["A", "ADM2"] and all(f[i] for i in (8, 10, 11)):
            subdivisions.append((int(f[0]), ".".join((f[8], f[10], f[11])), f[1], f[2]))
        if f[6] != "P":
            continue
        lat, lon = float(f[4]), float(f[5])
        if math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180:
            yield int(f[0]), f[1], f[2], lat, lon, f[8], f[10], f[11], int(f[14] or "0"), f[7]


def names(path):
    for line in lines(path, "alternateNamesV2.txt"):
        f = line.rstrip("\r\n").split("\t")
        if len(f) < 8 or not f[3] or f[6] == "1" or f[7] == "1" or (len(f) > 9 and f[9]):
            continue
        # GeoNames uses language codes (including script variants) and also
        # pseudo languages for URLs, identifiers, postcodes and transport codes.
        language = f[2].split("-")[0]
        if language and (not 2 <= len(language) <= 3 or not language.isalpha() or language == "fax"):
            continue
        yield int(f[1]), f[2], f[3], 2 * (f[4] == "1") - (f[5] == "1")


def build(db, args):
    db.create_function("normalized", 1, normalized, deterministic=True)
    db.create_function("folded", 1, folded, deterministic=True)
    db.executescript("""
        PRAGMA journal_mode=OFF;
        PRAGMA temp_store=FILE;
        CREATE TABLE places(
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, ascii_name TEXT NOT NULL,
          latitude REAL NOT NULL, longitude REAL NOT NULL, country TEXT NOT NULL, admin1 TEXT NOT NULL,
          admin2 TEXT NOT NULL, population INTEGER NOT NULL, feature TEXT NOT NULL, name_ru TEXT, name_en TEXT,
          name_de TEXT, name_nl TEXT, rank INTEGER
        );
        CREATE TABLE regions(code TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE search_subdivisions(code TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE aliases(
          name TEXT, population INTEGER, id INTEGER,
          PRIMARY KEY(name, population DESC, id)
        ) WITHOUT ROWID;
        CREATE TABLE search_aliases(name TEXT, id INTEGER, PRIMARY KEY(name,id)) WITHOUT ROWID;
        CREATE TABLE region_search_aliases(name TEXT, code TEXT, PRIMARY KEY(name,code)) WITHOUT ROWID;
        CREATE TABLE preferred(id INTEGER, lang TEXT, name TEXT, priority INTEGER, PRIMARY KEY(id,lang));
        CREATE TEMP TABLE region_ids(id INTEGER PRIMARY KEY, code TEXT NOT NULL);
    """)
    subdivisions = []
    batches(db, """INSERT INTO places(id,name,ascii_name,latitude,longitude,country,admin1,admin2,population,feature)
                    VALUES(?,?,?,?,?,?,?,?,?,?)""", places(args.places, subdivisions))
    count = db.execute("SELECT COUNT(*) FROM places").fetchone()[0]
    if not count:
        raise RuntimeError("Empty GeoNames import")
    if args.regions:
        with open(args.regions, encoding="utf-8") as regions:
            for line in regions:
                f = line.rstrip("\r\n").split("\t")
                if len(f) < 2:
                    continue
                db.execute("INSERT INTO regions VALUES(?,?)", (f[0], f[1]))
                for name in f[1:3]:
                    alias = folded(name)
                    if alias:
                        db.execute("INSERT OR IGNORE INTO region_search_aliases VALUES(?,?)", (alias, f[0]))
                if len(f) >= 4 and f[3].isdigit():
                    db.execute("INSERT OR IGNORE INTO region_ids VALUES(?,?)", (int(f[3]), f[0]))
    db.executemany("INSERT OR IGNORE INTO search_subdivisions VALUES(?,?)",
                   ((code, name) for _, code, name, _ in subdivisions))
    db.executemany("INSERT OR IGNORE INTO region_ids VALUES(?,?)",
                   ((id, code) for id, code, _, _ in subdivisions))
    subdivision_aliases = ((folded(spelling), code) for _, code, name, ascii_name in subdivisions
                           for spelling in (name, ascii_name) if spelling)
    db.executemany("INSERT OR IGNORE INTO region_search_aliases VALUES(?,?)", subdivision_aliases)
    for col in ("name", "ascii_name"):
        db.execute(f"""INSERT OR IGNORE INTO aliases SELECT normalized({col}), population, id
                       FROM places WHERE {col}<>'' AND feature NOT IN ('PPLH','PPLQ','PPLW') ORDER BY 1,2 DESC,3""")
    # Keep the original display locale and alias rules for existing pages and widgets.
    # Additional names live in search-only tables.
    db.execute("""INSERT OR IGNORE INTO search_aliases
                  SELECT folded(name), id FROM aliases WHERE folded(name)<>name""")
    db.execute("CREATE TEMP TABLE incoming(id INTEGER, lang TEXT, name TEXT, priority INTEGER)")
    geographic_ids = {row[0] for row in db.execute("SELECT id FROM places UNION SELECT id FROM region_ids")}
    batches(db, "INSERT INTO incoming VALUES(?,?,?,?)", (row for row in names(args.names) if row[0] in geographic_ids))
    db.executescript("""
        INSERT OR IGNORE INTO aliases
        SELECT normalized(i.name), p.population, p.id
        FROM incoming i JOIN places p ON p.id=i.id
        WHERE i.lang IN ('ru','en','de','nl') AND p.feature NOT IN ('PPLH','PPLQ','PPLW')
        ORDER BY 1,2 DESC,3;
        INSERT OR IGNORE INTO preferred
        SELECT i.id,i.lang,i.name,i.priority FROM incoming i JOIN places p ON p.id=i.id
        WHERE i.lang IN ('ru','en','de','nl')
        ORDER BY i.priority DESC, i.name;
        INSERT OR IGNORE INTO search_aliases
        SELECT normalized(i.name),p.id FROM incoming i JOIN places p ON p.id=i.id
        WHERE i.lang NOT IN ('ru','en','de','nl') AND p.feature NOT IN ('PPLH','PPLQ','PPLW')
        ORDER BY 1,2;
        INSERT OR IGNORE INTO search_aliases
        SELECT folded(i.name),p.id FROM incoming i JOIN places p ON p.id=i.id
        WHERE folded(i.name)<>normalized(i.name) AND p.feature NOT IN ('PPLH','PPLQ','PPLW')
        ORDER BY 1,2;
        INSERT OR IGNORE INTO region_search_aliases
        SELECT folded(i.name),r.code FROM incoming i JOIN region_ids r ON r.id=i.id
        WHERE folded(i.name)<>'';
        DROP TABLE incoming;
        DROP TABLE region_ids;
    """)
    for lang in DISPLAY_LANGS:
        db.execute(f"""UPDATE places SET name_{lang}=(SELECT name FROM preferred WHERE id=places.id AND lang=?)
                     WHERE EXISTS(SELECT 1 FROM preferred WHERE id=places.id AND lang=?)""", (lang, lang))
    db.executescript("""
        DROP TABLE preferred;
        CREATE TEMP TABLE ranking(id INTEGER PRIMARY KEY, rank INTEGER NOT NULL);
        INSERT INTO ranking
        SELECT id, row_number() OVER (ORDER BY (id=701404) DESC, (feature='PPLC') DESC, population DESC,id)
        FROM places WHERE feature NOT IN ('PPLH','PPLQ','PPLW');
        UPDATE places SET rank=(SELECT rank FROM ranking WHERE ranking.id=places.id);
        DROP TABLE ranking;
        CREATE UNIQUE INDEX rollout ON places(rank);
        PRAGMA user_version=2;
    """)
    if db.execute("PRAGMA quick_check").fetchone()[0] != "ok":
        raise RuntimeError("Integrity check failed")
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("places", "names", "out"):
        parser.add_argument("--"+name, required=True)
    parser.add_argument("--regions", help="Official admin1CodesASCII.txt")
    args = parser.parse_args()
    out = Path(args.out).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".geonames-", dir=out.parent) as temp:
        staging = Path(temp) / "places.sqlite"
        db = sqlite3.connect(staging)
        try:
            count = build(db, args)
        finally:
            db.close()
        os.chmod(staging, 0o640)
        os.replace(staging, out)
    print(f"Imported {count:,} populated places")


if __name__ == "__main__":
    main()
