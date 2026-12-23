"""Build derived/index.json from the per-series files written by extract.py.

The index holds what the app needs before a team is picked: series list, teams,
players, an ability catalogue, and per map a silhouette (where anything ever
happened, so the map draws itself from the data, with no Riot artwork), the
spawn areas and the bomb sites found by clustering plant positions.

Usage: python pipeline/build_index.py
"""

from __future__ import annotations

import csv
import json
import math
import os
import random
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("STL_DATA_DIR", ROOT.parent / "stl-hackathon-2026-grid-starter")).resolve()
OUT_DIR = ROOT / "derived"
SERIES_DIR = OUT_DIR / "series"
CELL = 150  # silhouette cell size in game units (1.5 m)
THREE_SITE_MAPS = {"haven", "lotus"}


def kmeans(points: list[tuple[float, float]], k: int, iters: int = 50, seed: int = 7) -> list[list[float]]:
    rnd = random.Random(seed)
    centers = [list(p) for p in rnd.sample(points, k)]
    for _ in range(iters):
        groups: list[list[tuple[float, float]]] = [[] for _ in range(k)]
        for p in points:
            i = min(range(k), key=lambda j: (p[0] - centers[j][0]) ** 2 + (p[1] - centers[j][1]) ** 2)
            groups[i].append(p)
        new = [[sum(x for x, _ in g) / len(g), sum(y for _, y in g) / len(g)] if g else centers[i]
               for i, g in enumerate(groups)]
        if new == centers:
            break
        centers = new
    return centers


def main() -> int:
    files = sorted(SERIES_DIR.glob("*.json"))
    if not files:
        print("No extracted series in derived/series. Run pipeline/extract.py first.", file=sys.stderr)
        return 1

    patches: dict[str, str] = {}
    games_csv = DATA_DIR / "meta" / "games.csv"
    if games_csv.exists():
        for row in csv.DictReader(games_csv.open(encoding="utf-8")):
            if row["title"] == "val":
                patches[row["game_id"]] = row["patch"]

    series_out = []
    teams: dict[str, dict] = {}
    players: dict[str, dict] = {}
    abilities: dict[str, Counter] = defaultdict(Counter)
    cells: dict[str, Counter] = defaultdict(Counter)
    bounds: dict[str, dict] = {}
    plants: dict[str, list] = defaultdict(list)
    spawns: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))

    def mark(m: str, p) -> None:
        if not p:
            return
        b = bounds.get(m)
        # Drop positions outside GRID's playable area (dead or not-yet-spawned players).
        if b and not (b["min"]["x"] <= p[0] <= b["max"]["x"] and b["min"]["y"] <= p[1] <= b["max"]["y"]):
            return
        cells[m][(p[0] // CELL, p[1] // CELL)] += 1

    for f in files:
        s = json.loads(f.read_text(encoding="utf-8"))
        games = []
        for g in s["games"]:
            m = g["map"] or "unknown"
            if g.get("bounds"):
                bounds[m] = g["bounds"]
            team_ids = sorted({tid for r in g["rounds"] for tid in r["sides"]})
            wins = Counter(r["winner"] for r in g["rounds"])
            games.append({"id": g["id"], "map": m, "patch": patches.get(g["id"]), "rounds": len(g["rounds"]),
                          "teams": team_ids, "score": {tid: wins.get(tid, 0) for tid in team_ids}})
            for r in g["rounds"]:
                for pid, p in r["players"].items():
                    if p["agent"]:
                        players.setdefault(pid, {"name": s["players"].get(pid, pid), "teams": Counter(), "agents": Counter()})
                        players[pid]["teams"][p["team"]] += 1
                        players[pid]["agents"][p["agent"]] += 1
                    mark(m, p["spawn"])
                    side = r["sides"].get(p["team"])
                    if p["spawn"] and side:
                        spawns[m][side].append(p["spawn"])
                agent_of = {pid: p["agent"] for pid, p in r["players"].items()}
                for c in r["casts"]:
                    abilities[c[2]][agent_of.get(c[1]) or "?"] += 1
                    mark(m, c[3])
                for k in r["kills"]:
                    mark(m, k[4])
                    mark(m, k[5])
                if r["plant"] and r["plant"][2]:
                    plants[m].append(tuple(r["plant"][2]))
                    mark(m, r["plant"][2])
        for tid, name in s["teams"].items():
            t = teams.setdefault(tid, {"id": tid, "name": name, "names": Counter(), "series": 0, "events": Counter()})
            t["names"][name] += 1
            t["series"] += 1
            t["events"][s["event"]] += 1
        series_out.append({"id": s["series_id"], "event": s["event"], "stage": s["stage"], "date": s["date"],
                           "teams": {tid: s["teams"][tid] for tid in s["teams"]}, "games": games})

    maps = {}
    for m, cnt in cells.items():
        if m == "unknown" or sum(cnt.values()) < 200:
            continue
        pts = plants.get(m, [])
        k = 3 if m in THREE_SITE_MAPS else 2
        sites = []
        if len(pts) >= k * 5:
            centers = kmeans(pts, k)
            counts = Counter(min(range(k), key=lambda j: math.dist(p, centers[j])) for p in pts)
            order = sorted(range(k), key=lambda j: (centers[j][0], centers[j][1]))
            for label, j in enumerate(order, 1):
                sites.append({"id": f"S{label}", "x": round(centers[j][0]), "y": round(centers[j][1]), "plants": counts[j]})
        spawn = {side: [round(sum(p[0] for p in ps) / len(ps)), round(sum(p[1] for p in ps) / len(ps))]
                 for side, ps in spawns[m].items() if ps}
        maps[m] = {
            "bounds": bounds.get(m),
            "cell": CELL,
            # Only cells seen at least twice, so a stray position does not draw a wall.
            "cells": [[ix, iy, n] for (ix, iy), n in cnt.items() if n >= 3],
            "sites": sites,
            "spawn": spawn,
        }

    index = {
        "generated_from": "GRID official hackathon data (local clone). Derived for local use only; do not redistribute.",
        "series": sorted(series_out, key=lambda s: s["date"]),
        "teams": sorted(({"id": t["id"], "name": t["names"].most_common(1)[0][0], "names": list(t["names"]),
                          "series": t["series"], "events": list(t["events"])} for t in teams.values()),
                        key=lambda t: -t["series"]),
        "players": {pid: {"name": p["name"], "team": p["teams"].most_common(1)[0][0],
                          "agents": dict(p["agents"].most_common())} for pid, p in players.items()},
        "abilities": {a: dict(c.most_common()) for a, c in sorted(abilities.items())},
        "maps": maps,
    }
    (OUT_DIR / "index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf-8")
    print(f"index: {len(series_out)} series, {len(index['teams'])} teams, {len(players)} players, "
          f"{len(abilities)} abilities, maps: {', '.join(sorted(maps))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
