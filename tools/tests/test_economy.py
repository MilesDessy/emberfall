"""Spending gold and shards on heroes: level up, max, recruit, evolve."""
from tools.harness import played

FIRST_HERO = 0
FIRST_RECRUIT = 5
# Evolving is offered once a hero has reached this level.
EVOLVE_LEVEL = 10

WALLET_AND_HEROES = "({gold: G.save.gold, shards: G.save.shards, heroes: G.save.heroes})"


def _heroes_screen(new_game, **progress):
    game = new_game(played(**progress))
    game.page.click('#nav [data-s="heroes"]')
    return game


def _hero(game, index):
    return game.js("index => G.save.heroes[index]", index)


def _assert_kept_after_reload(game):
    before = game.js(WALLET_AND_HEROES)
    game.reload()
    assert game.js(WALLET_AND_HEROES) == before


def test_level_up_costs_gold_and_adds_one_level(new_game):
    game = _heroes_screen(new_game, hero_level=3, gold=1000)

    game.page.click(f'[data-up="{FIRST_HERO}"]')

    assert _hero(game, FIRST_HERO)["lv"] == 4
    assert game.js("G.save.gold") < 1000
    _assert_kept_after_reload(game)


def test_level_up_is_refused_without_gold(new_game):
    game = _heroes_screen(new_game, hero_level=3, gold=0)

    assert game.page.is_disabled(f'[data-up="{FIRST_HERO}"]')


def test_max_buys_levels_until_the_gold_runs_out(new_game):
    game = _heroes_screen(new_game, hero_level=5, gold=600)

    game.page.click(f'[data-max="{FIRST_HERO}"]')

    assert _hero(game, FIRST_HERO)["lv"] > 6
    assert 0 <= game.js("G.save.gold") < 600
    assert game.page.is_disabled(f'[data-up="{FIRST_HERO}"]')
    _assert_kept_after_reload(game)


def test_max_stops_at_the_level_single_level_ups_stop_at(new_game):
    game = _heroes_screen(new_game, hero_level=5, gold=100_000)
    maxed, stepped = FIRST_HERO, FIRST_HERO + 1
    level_up = game.page.locator(f'[data-up="{stepped}"]')

    game.page.click(f'[data-max="{maxed}"]')
    while level_up.count():
        level_up.click()

    assert _hero(game, maxed)["lv"] == _hero(game, stepped)["lv"]
    assert game.page.is_visible(f'[data-evo="{maxed}"]')


def test_recruit_costs_shards_and_adds_the_hero_to_the_team_picker(new_game):
    game = _heroes_screen(new_game, shards=30)

    game.page.click(f'[data-rec="{FIRST_RECRUIT}"]')
    game.page.click("#ok")

    assert _hero(game, FIRST_RECRUIT)["own"] == 1
    assert game.js("G.save.shards") < 30
    _assert_kept_after_reload(game)
    game.page.click(".node.next")
    assert game.page.is_visible(f'.ph[data-h="{FIRST_RECRUIT}"]')


def test_evolve_costs_gold_and_shards_and_opens_more_levels(new_game):
    game = _heroes_screen(new_game, hero_level=EVOLVE_LEVEL, gold=5000, shards=20)

    game.page.click(f'[data-evo="{FIRST_HERO}"]')
    game.page.click("#ok")

    assert _hero(game, FIRST_HERO)["ev"] == 1
    assert game.js("G.save.gold") < 5000
    assert game.js("G.save.shards") < 20
    assert game.page.is_enabled(f'[data-up="{FIRST_HERO}"]')
    _assert_kept_after_reload(game)
