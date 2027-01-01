"""Frame pacing in battle on a throttled CPU, and how much the game draws when idle.

    python -m tools.dev.perf
"""
import json

from tools.harness import game_session, played

CPU_SLOWDOWN = 4
# The game warms its art in a second batch 1.5 s after boot.
STARTUP_WINDOW_MS = 3000
PLAYER_SPEED = 1
BATTLE_MOVES = 8
IDLE_WINDOW_S = 4
# A new battle plays an ambient animation for 15 s; idle starts after it.
AMBIENCE_TIMEOUT_MS = 20_000
LONG_FRAME_MS = 50
TRACE_CATEGORIES = ["disabled-by-default-devtools.timeline.frame", "devtools.timeline", "cc", "viz"]

# Chrome only reports long tasks to an observer that exists when they happen.
WATCH_LONG_TASKS = """
    window.longTasksMs = [];
    new PerformanceObserver(list => list.getEntries().forEach(
        task => window.longTasksMs.push(Math.round(task.duration)))).observe({type: 'longtask'});
"""

RECORD_FRAMES = """() => {
    window.frameGapsMs = [];
    let lastMs = performance.now();
    const onFrame = nowMs => {
        window.frameGapsMs.push(nowMs - lastMs);
        lastMs = nowMs;
        requestAnimationFrame(onFrame);
    };
    requestAnimationFrame(onFrame);
}"""


def _percentile(sorted_values, fraction):
    return sorted_values[min(len(sorted_values) - 1, int(len(sorted_values) * fraction))]


def report_battle_frames(game):
    cdp = game.page.context.new_cdp_session(game.page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": CPU_SLOWDOWN})
    game.page.add_init_script(WATCH_LONG_TASKS)
    game.reload()
    game.page.wait_for_timeout(STARTUP_WINDOW_MS)
    print(
        f"long tasks in the first {STARTUP_WINDOW_MS} ms at {CPU_SLOWDOWN}x CPU slowdown (ms):"
        f" {game.js('window.longTasksMs')}"
    )
    game.set_speed(PLAYER_SPEED)
    game.start_battle("G.stageCfg(14)")
    game.js(RECORD_FRAMES)
    for _ in range(BATTLE_MOVES):
        game.play_best_move()
    gaps_ms = sorted(game.js("window.frameGapsMs"))
    print(
        f"battle, {BATTLE_MOVES} moves at {CPU_SLOWDOWN}x CPU slowdown: {len(gaps_ms)} frames"
        f" | median {_percentile(gaps_ms, 0.5):.1f} ms | p95 {_percentile(gaps_ms, 0.95):.1f} ms"
        f" | max {gaps_ms[-1]:.0f} ms"
        f" | over {LONG_FRAME_MS} ms: {sum(gap > LONG_FRAME_MS for gap in gaps_ms)}"
    )


def _frames_per_second(game):
    browser = game.page.context.browser
    browser.start_tracing(page=game.page, categories=TRACE_CATEGORIES)
    game.page.wait_for_timeout(IDLE_WINDOW_S * 1000)
    events = json.loads(browser.stop_tracing())["traceEvents"]
    return sum(event.get("name") == "DrawFrame" for event in events) / IDLE_WINDOW_S


def report_idle_drawing(game):
    game.js("G.show('map')")
    print(f"idle on the map:          {_frames_per_second(game):.1f} frames/s")
    game.start_battle("G.stageCfg(3)")
    game.wait_for("!document.getElementById('stage').classList.contains('amb')", AMBIENCE_TIMEOUT_MS)
    game.wait_player_turn()
    print(f"idle on the player's turn: {_frames_per_second(game):.1f} frames/s")
    game.page.click("#retreat")
    print(f"idle with battle paused:   {_frames_per_second(game):.1f} frames/s")


def main():
    progress = played(hero_level=9, cleared_stages=15)
    with game_session() as open_game:
        with open_game(progress) as game:
            report_battle_frames(game)
        with open_game(progress) as game:
            report_idle_drawing(game)


if __name__ == "__main__":
    main()
