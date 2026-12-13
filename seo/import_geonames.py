#!/usr/bin/env python3
"""Import official GeoNames global exports into a local SQLite catalog."""
import argparse, io, math, os, sqlite3, zipfile
from pathlib import Path

def lines(path, member):
    with zipfile.ZipFile(path) as z:
        with z.open(member) as f:
            yield from io.TextIOWrapper(f, encoding="utf-8")

def main():
    ap=argparse.ArgumentParser()
    for name in ("places","names","out"):
        ap.add_argument("--"+name,required=True)
    a=ap.parse_args()
    out=Path(a.out).resolve()
    out.parent.mkdir(parents=True,exist_ok=True)
    tmp=out.with_name(out.name+".building")
    if tmp.exists(): raise SystemExit("Existing temporary database: "+str(tmp))
    db=sqlite3.connect(tmp)
    try:
        db.executescript("""PRAGMA synchronous=NORMAL;
        CREATE TABLE places(id INTEGER PRIMARY KEY,name TEXT NOT NULL,ascii_name TEXT NOT NULL,
        latitude REAL NOT NULL,longitude REAL NOT NULL,country TEXT,admin1 TEXT,
        population INTEGER NOT NULL,feature TEXT,name_ru TEXT,name_en TEXT,name_de TEXT,name_nl TEXT);
        CREATE TABLE names(id INTEGER,lang TEXT,name TEXT,priority INTEGER,PRIMARY KEY(id,lang));""")
        insert="INSERT INTO places(id,name,ascii_name,latitude,longitude,country,admin1,population,feature) VALUES(?,?,?,?,?,?,?,?,?)"
        batch=[];count=0
        for line in lines(a.places,"allCountries.txt"):
            f=line.rstrip("\r\n").split("\t")
            if len(f)!=19 or f[6]!="P" or f[7] in {"PPLH","PPLQ","PPLW"}: continue
            try:
                lat,lon=float(f[4]),float(f[5])
                if not (math.isfinite(lat) and math.isfinite(lon) and -90<=lat<=90 and -180<=lon<=180): continue
                batch.append((int(f[0]),f[1],f[2],lat,lon,f[8],f[10],max(0,int(f[14] or "0")),f[7]))
            except ValueError: continue
            if len(batch)>=10000:
                db.executemany(insert,batch);count+=len(batch);batch.clear();db.commit()
        db.executemany(insert,batch);count+=len(batch);db.commit()
        if not count: raise RuntimeError("Empty GeoNames import")
        batch=[]
        insert="""INSERT INTO names SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM places WHERE id=?)
        ON CONFLICT(id,lang) DO UPDATE SET name=excluded.name,priority=excluded.priority
        WHERE excluded.priority>names.priority"""
        for line in lines(a.names,"alternateNamesV2.txt"):
            f=line.rstrip("\r\n").split("\t")
            if len(f)<8 or f[2] not in {"ru","en","de","nl"} or not f[3] or f[6]=="1" or f[7]=="1" or (len(f)>9 and f[9]): continue
            try: ident=int(f[1])
            except ValueError: continue
            score=(2 if f[4]=="1" else 0)-(1 if f[5]=="1" else 0)
            batch.append((ident,f[2],f[3],score,ident))
            if len(batch)>=10000: db.executemany(insert,batch);batch.clear();db.commit()
        db.executemany(insert,batch);db.commit()
        for lang in ("ru","en","de","nl"):
            db.execute("UPDATE places SET name_"+lang+"=(SELECT name FROM names WHERE names.id=places.id AND lang=?)",(lang,))
        db.executescript("DROP TABLE names; CREATE INDEX pop ON places(population DESC,id); CREATE INDEX country ON places(country,population DESC,id);")
        db.commit()
        if db.execute("PRAGMA quick_check").fetchone()[0]!="ok": raise RuntimeError("Integrity check failed")
        db.close();os.replace(tmp,out);print(f"Imported {count:,} populated places")
    except BaseException:
        db.close();tmp.unlink(missing_ok=True);raise

if __name__=="__main__": main()
