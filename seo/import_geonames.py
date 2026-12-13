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


LANGS = ("ru", "en", "de", "nl")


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


def places(path):
    for line in lines(path, "allCountries.txt"):
        f = line.rstrip("\r\n").split("\t")
        if len(f) != 19 or f[6] != "P" or not f[1]:
            continue
        lat, lon = float(f[4]), float(f[5])
        if math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180:
            yield int(f[0]), f[1], f[2], lat, lon, f[8], f[10], int(f[14] or "0"), f[7]


def names(path):
    for line in lines(path, "alternateNamesV2.txt"):
        f = line.rstrip("\r\n").split("\t")
        if len(f) < 8 or f[2] not in LANGS or not f[3] or f[6] == "1" or f[7] == "1" or (len(f) > 9 and f[9]):
            continue
        yield int(f[1]), f[2], f[3], 2 * (f[4] == "1") - (f[5] == "1")


def build(db, args):
    db.create_function("normalized", 1, normalized, deterministic=True)
    db.executescript("""
        PRAGMA journal_mode=OFF;
        PRAGMA temp_store=FILE;
        CREATE TABLE places(
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, ascii_name TEXT NOT NULL,
          latitude REAL NOT NULL, longitude REAL NOT NULL, country TEXT NOT NULL, admin1 TEXT NOT NULL,
          population INTEGER NOT NULL, feature TEXT NOT NULL, name_ru TEXT, name_en TEXT,
          name_de TEXT, name_nl TEXT, rank INTEGER
        );
        CREATE TABLE regions(code TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID;
        CREATE TABLE aliases(
          name TEXT, population INTEGER, id INTEGER,
          PRIMARY KEY(name, population DESC, id)
        ) WITHOUT ROWID;
        CREATE TABLE preferred(id INTEGER, lang TEXT, name TEXT, priority INTEGER, PRIMARY KEY(id,lang));
    """)
    batches(db, """INSERT INTO places(id,name,ascii_name,latitude,longitude,country,admin1,population,feature)
                    VALUES(?,?,?,?,?,?,?,?,?)""", places(args.places))
    count = db.execute("SELECT COUNT(*) FROM places").fetchone()[0]
    if not count:
        raise RuntimeError("Empty GeoNames import")
    if args.regions:
        with open(args.regions, encoding="utf-8") as regions:
            db.executemany("INSERT INTO regions VALUES(?,?)", (
                (f[0], f[1]) for line in regions if (f := line.rstrip("\r\n").split("\t")) and len(f) >= 2
            ))
    for col in ("name", "ascii_name"):
        db.execute(f"""INSERT OR IGNORE INTO aliases SELECT normalized({col}), population, id
                       FROM places WHERE {col}<>'' AND feature NOT IN ('PPLH','PPLQ','PPLW') ORDER BY 1,2 DESC,3""")
    # Keep alternate names as search aliases and select one current display name per locale.
    db.execute("CREATE TEMP TABLE incoming(id INTEGER, lang TEXT, name TEXT, priority INTEGER)")
    batches(db, "INSERT INTO incoming VALUES(?,?,?,?)", names(args.names))
    db.executescript("""
        INSERT OR IGNORE INTO aliases
        SELECT normalized(i.name), p.population, p.id
        FROM incoming i JOIN places p ON p.id=i.id
        WHERE p.feature NOT IN ('PPLH','PPLQ','PPLW')
        ORDER BY 1,2 DESC,3;
        INSERT OR IGNORE INTO preferred
        SELECT i.id,i.lang,i.name,i.priority FROM incoming i JOIN places p ON p.id=i.id
        ORDER BY i.priority DESC, i.name;
        DROP TABLE incoming;
    """)
    for lang in LANGS:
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
        PRAGMA user_version=1;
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
