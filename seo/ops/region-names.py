"""Generate Russian region labels from GeoNames (CC BY 4.0), without changing the catalog."""
import json
import re
import sys
import zipfile
from pathlib import Path


def generate(regions, names):
    ids = {}
    for line in Path(regions).read_text(encoding="utf-8").splitlines():
        fields = line.split("\t")
        if len(fields) == 4:
            ids[fields[3]] = fields[0]
    best = {}
    with zipfile.ZipFile(names) as archive, archive.open("alternateNamesV2.txt") as stream:
        for line in stream:
            if b"\tru\t" not in line:
                continue
            row = line.decode().rstrip("\r\n").split("\t")
            if len(row) < 8 or row[1] not in ids or row[2] != "ru" or not re.search("[А-Яа-я]", row[3]):
                continue
            if row[6] == "1" or row[7] == "1" or (len(row) > 9 and row[9]):
                continue
            code = ids[row[1]]
            choice = (int(row[5] == "1") - 2 * int(row[4] == "1"), row[3])
            best[code] = min(choice, best.get(code, choice))
    if not best:
        raise ValueError("No matching GeoNames regions")
    return {code: value[1] for code, value in best.items()}


if __name__ == "__main__":
    print(json.dumps(generate(*sys.argv[1:]), ensure_ascii=False, indent=2, sort_keys=True))
