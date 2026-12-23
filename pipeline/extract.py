"""Turn GRID VALORANT series feeds into small per-series round files for Sightline Zero.

Reads the official hackathon data from a local clone of
cloud9esports/stl-hackathon-2026-grid-starter (never from this repository) and writes
derived files to ./derived, which is git-ignored. The data license forbids
redistributing the data or anything that can rebuild it, so derived files stay on
the machine that made them.

Usage:
    python pipeline/extract.py                     # all series of the default events
    python pipeline/extract.py --events all        # every VALORANT series in the clone
    python pipeline/extract.py --only 2972877      # one series (handy for testing)

Environment: STL_DATA_DIR (default ../stl-hackathon-2026-grid-starter).
Needs Python 3.14+ (compression.zstd). No third-party packages.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import os
import sys
import time
from compression import zstd
from datetime import datetime
from multiprocessing import Pool
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("STL_DATA_DIR", ROOT.parent / "stl-hackathon-2026-grid-starter")).resolve()
OUT_DIR = ROOT / "derived"
SERIES_DIR = OUT_DIR / "series"

DEFAULT_EVENTS = ("VCT Americas", "VALORANT Masters", "Game Changers NA")

# Only envelopes holding one of these event types are parsed. Everything else
# (damage, item pickups, clock updates) is skipped without json.loads, which is
# most of the cost on a slow machine.
KEEP = (
    '"round-ended-freezetime"',
    '"game-started-round"',
    '"player-killed-player"',
    '"player-used-ability"',
    '"player-completed-plantBomb"',
    '"team-won-round"',
    '"series-started-game"',
    '"series-!started-game"',
)


def ms(iso: str) -> int:
    return int(datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp() * 1000)


def xy(pos) -> list[int] | None:
    if not pos or pos.get("x") is None or pos.get("y") is None:
        return None
    return [round(pos["x"]), round(pos["y"])]


def yaw(view) -> int | None:
    if not view or view.get("x") is None:
        return None
    return round(math.degrees(math.atan2(view["y"], view["x"])))


def read_jsonl(path: Path):
    with zstd.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            yield line


def supplement_casts(series_id: str) -> tuple[dict, list]:
    """Precise cast positions, keyed by GRID event id, plus casts GRID never reported."""
    path = DATA_DIR / "val-ability-supplements" / f"{series_id}.jsonl.zst"
    by_event: dict[str, dict] = {}
    extra: list[dict] = []
    if not path.exists():
        return by_event, extra
    for line in read_jsonl(path):
        rec = json.loads(line)
        q = rec.get("quality")
        pos = view = None
        interp = rec.get("interpolated") or {}
        if q in ("ok", "missing_before") or (q == "missing_after" and interp.get("weight") is None):
            pos, view = interp.get("position"), interp.get("view")
        elif q == "gap_exceeded":
            frames = [fr for fr in (rec.get("frame_before"), rec.get("frame_after")) if fr]
            if frames:
                best = min(frames, key=lambda fr: abs(fr.get("offset_ms", 1e9)))
                pos, view = best.get("position"), best.get("view")
        item = {
            "t": ms(rec["occurred_at"]),
            "game": rec.get("game_id"),
            "player": rec.get("player_id"),
            "ability": rec.get("ability"),
            "slot": rec.get("slot"),
            "pos": xy(pos),
            "yaw": yaw(view),
            "quality": q,
        }
        if rec.get("in_grid") and rec.get("grid_event_id"):
            by_event[rec["grid_event_id"]] = item
        else:
            extra.append(item)
    return by_event, extra


def new_round(n: int, t_start: int) -> dict:
    return {
        "n": n, "t0": t_start, "t1": None, "t2": None,
        "winner": None, "winType": None,
        "sides": {}, "loadout": {}, "players": {},
        "plant": None, "kills": [], "casts": [],
    }


def rel(r: dict, t: int) -> float:
    """Seconds since the buy phase ended (negative = during the buy phase)."""
    base = r["t1"] if r["t1"] is not None else r["t0"]
    return round((t - base) / 1000, 1)


def extract_series(row: dict) -> dict:
    sid = row["series_id"]
    by_event, extra = supplement_casts(sid)
    games: dict[str, dict] = {}
    rolled_back: set[str] = set()
    teams: dict[str, str] = {}
    players: dict[str, str] = {}
    current: dict[str, dict] = {}  # game id -> round being played

    for line in read_jsonl(DATA_DIR / row["file"]):
        if not any(k in line for k in KEEP):
            continue
        env = json.loads(line)
        t = ms(env["occurredAt"])
        for e in env["events"]:
            typ = e["type"]
            state = e.get("seriesState") or {}
            sgames = state.get("games") or []
            if typ == "series-!started-game":
                rolled_back.add(e["target"]["id"])
                continue
            if typ == "series-started-game":
                gid = e["target"]["id"]
                games.setdefault(gid, {"id": gid, "map": None, "rounds": []})
                continue
            if not sgames:
                continue
            g = sgames[-1]
            gid = g["id"]
            game = games.setdefault(gid, {"id": gid, "map": None, "rounds": []})
            if g.get("map") and g["map"].get("name"):
                game["map"] = g["map"]["name"]
                game["bounds"] = g["map"].get("bounds")

            if typ == "game-started-round":
                n = e["target"]["state"].get("sequenceNumber") or len(game["rounds"]) + 1
                # A round can be restarted; keep only the last attempt with this number.
                game["rounds"] = [r for r in game["rounds"] if r["n"] != n]
                r = new_round(n, t)
                game["rounds"].append(r)
                current[gid] = r
                continue

            r = current.get(gid)
            if r is None:
                continue

            if typ == "round-ended-freezetime":
                r["t1"] = t
                for team in g.get("teams") or []:
                    tid = str(team["id"])
                    teams[tid] = team.get("name") or teams.get(tid, tid)
                    r["sides"][tid] = team.get("side")
                    r["loadout"][tid] = team.get("loadoutValue")
                    for p in team.get("players") or []:
                        pid = str(p["id"])
                        players[pid] = p.get("name") or players.get(pid, pid)
                        inv = [it["id"] for it in ((p.get("inventory") or {}).get("items") or [])
                               if it.get("id") not in ("melee",)]
                        r["players"][pid] = {
                            "team": tid,
                            "agent": (p.get("character") or {}).get("id"),
                            "inv": inv,
                            "spawn": xy(p.get("position")),
                        }
            elif typ == "player-killed-player":
                a, v = e["actor"], e["target"]
                weapons = ((a.get("stateDelta") or {}).get("round") or {}).get("weaponKills") or {}
                weapon = next(iter(weapons), None)
                r["kills"].append([
                    rel(r, t), str(a["id"]), str(v["id"]), weapon,
                    xy(((a.get("state") or {}).get("game") or {}).get("position")),
                    xy(((v.get("state") or {}).get("game") or {}).get("position")),
                ])
            elif typ == "player-used-ability":
                a = e["actor"]
                sup = by_event.get(e["id"])
                grid_pos = xy(((a.get("state") or {}).get("game") or {}).get("position"))
                pos = (sup or {}).get("pos") or grid_pos
                r["casts"].append([
                    rel(r, t), str(a["id"]), e["target"]["id"], pos,
                    (sup or {}).get("yaw"), "s" if sup and sup.get("pos") else "g",
                ])
            elif typ == "player-completed-plantBomb":
                a = e["actor"]
                r["plant"] = [rel(r, t), str(a["id"]),
                              xy(((a.get("state") or {}).get("game") or {}).get("position"))]
            elif typ == "team-won-round":
                r["t2"] = t
                r["winner"] = str(e["actor"]["id"])
                r["winType"] = (((e["actor"].get("stateDelta") or {}).get("round") or {}).get("winType"))

    # Casts GRID did not report (mostly buy-phase setups such as trapwires): place them
    # in the round whose time window holds them.
    for c in extra:
        game = games.get(c["game"])
        if not game or not c["pos"]:
            continue
        for r in game["rounds"]:
            end = r["t2"] or r["t1"] or r["t0"]
            if r["t0"] <= c["t"] <= end + 1000:
                r["casts"].append([rel(r, c["t"]), str(c["player"]), c["ability"], c["pos"], c["yaw"], "x"])
                break

    out_games = []
    for gid, game in games.items():
        if gid in rolled_back or not game["rounds"]:
            continue
        rounds = [r for r in game["rounds"] if r["t1"] is not None and r["winner"]]
        for r in rounds:
            r["casts"].sort(key=lambda c: c[0])
        if rounds:
            out_games.append({"id": gid, "map": game["map"], "bounds": game.get("bounds"), "rounds": rounds})

    return {
        "series_id": sid, "event": row["event"], "stage": row["stage"],
        "date": row["scheduled_start"], "games": out_games,
        "teams": teams, "players": players,
    }


def work(row: dict) -> tuple[str, str, float]:
    started = time.time()
    target = SERIES_DIR / f"{row['series_id']}.json"
    try:
        data = extract_series(row)
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
        tmp.replace(target)
        return row["series_id"], "ok", time.time() - started
    except Exception as exc:  # keep going; report at the end
        return row["series_id"], f"error: {exc!r}", time.time() - started


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--events", default="default", help="'default', 'all', or comma-separated event prefixes")
    ap.add_argument("--only", help="comma-separated series ids")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    ap.add_argument("--force", action="store_true", help="re-extract series that already have a file")
    args = ap.parse_args()

    index_csv = DATA_DIR / "val" / "series.csv"
    if not index_csv.exists():
        print(f"GRID data not found at {DATA_DIR}. Clone cloud9esports/stl-hackathon-2026-grid-starter "
              "next to this project or set STL_DATA_DIR.", file=sys.stderr)
        return 1
    rows = list(csv.DictReader(index_csv.open(encoding="utf-8")))
    if args.only:
        wanted = set(args.only.split(","))
        rows = [r for r in rows if r["series_id"] in wanted]
    elif args.events != "all":
        prefixes = DEFAULT_EVENTS if args.events == "default" else tuple(p.strip() for p in args.events.split(","))
        rows = [r for r in rows if r["event"].startswith(prefixes)]
    rows = [r for r in rows if (DATA_DIR / r["file"]).exists()]

    SERIES_DIR.mkdir(parents=True, exist_ok=True)
    todo = [r for r in rows if args.force or not (SERIES_DIR / f"{r['series_id']}.json").exists()]
    print(f"{len(rows)} series selected, {len(rows) - len(todo)} already extracted, {len(todo)} to do "
          f"with {args.workers} workers. Data: {DATA_DIR}")
    started = time.time()
    errors = []
    with Pool(args.workers) as pool:
        for i, (sid, status, secs) in enumerate(pool.imap_unordered(work, todo), 1):
            if status != "ok":
                errors.append((sid, status))
            print(f"[{i}/{len(todo)}] {sid} {status} ({secs:.1f}s)", flush=True)
    print(f"done in {time.time() - started:.0f}s, {len(errors)} errors")
    for sid, status in errors:
        print(f"  {sid}: {status}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
