"""How the bot fares: win rate per stage, or how high it climbs the tower.

    python -m tools.dev.sim stages 0,7,14 --level 8 --reps 3
    python -m tools.dev.sim stages 29 --level 10 --swaps 6        # a player who keeps a run going
    python -m tools.dev.sim tower --level 10 --evolved --team 0,1,2,3,6
"""
import argparse

from tools.harness import game_session, played

STARTING_TEAM = "0,1,2,3,4"


def _int_list(text):
    return [int(item) for item in text.split(",")]


def _parse_args():
    team = argparse.ArgumentParser(add_help=False)
    team.add_argument("--level", type=int, default=8, help="level of every hero")
    team.add_argument("--evolved", action="store_true", help="heroes are in Ultimate form")
    team.add_argument("--team", type=_int_list, default=STARTING_TEAM, help="five hero indexes")
    team.add_argument("--swaps", type=int, default=1, help="swaps the bot makes in a turn: 1 casual, 6 expert")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    modes = parser.add_subparsers(dest="mode", required=True)
    stages = modes.add_parser("stages", parents=[team], help="win rate on stage indexes")
    stages.add_argument("stages", type=_int_list, help="comma-separated stage indexes")
    stages.add_argument("--reps", type=int, default=3, help="battles per stage")
    tower = modes.add_parser("tower", parents=[team], help="climb from floor 1 until the team falls")
    tower.add_argument("--max-floors", type=int, default=60)
    return parser.parse_args()


def _average(values):
    return sum(values) / len(values)


def report_stages(game, stages, reps, swaps):
    for stage in stages:
        results = [game.run_bot(f"G.stageCfg({stage})", swapsPerTurn=swaps) for _ in range(reps)]
        wins = sum(result["win"] for result in results)
        print(
            f"stage {stage:>2}: {wins}/{reps} wins"
            f" | health left {_average([r['hp'] for r in results]):.0f}%"
            f" | moves {_average([r['moves'] for r in results]):.1f}"
            f" | specials {_average([r['specials'] for r in results]):.1f}",
            flush=True,
        )


def report_tower(game, max_floors, swaps):
    # With auto-climb off, each win stops on a card whose button starts the next floor.
    game.js("() => { G.save.tower.auto = 0; return G.startTower(1); }")
    health_per_floor = []
    while len(health_per_floor) < max_floors:
        result = game.run_bot(swapsPerTurn=swaps)
        health_per_floor.append(result["hp"])
        if not result["win"]:
            break
        game.page.click("#tnext")
        game.wait_player_turn()
    print(f"reached floor {len(health_per_floor)} | best floor saved {game.js('G.save.tower.best')}")
    print("health left per floor (%):", health_per_floor)


def main():
    args = _parse_args()
    progress = played(
        hero_level=args.level, heroes_evolved=args.evolved, all_recruited=True, team=args.team
    )
    with game_session() as open_game, open_game(progress) as game:
        if args.mode == "stages":
            report_stages(game, args.stages, args.reps, args.swaps)
        else:
            report_tower(game, args.max_floors, args.swaps)


if __name__ == "__main__":
    main()
