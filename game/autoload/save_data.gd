# Author: Karl Bien Madrid
extends Node
## Progress that lasts between runs and game sessions: Diwa, permanent upgrades
## bought at Bathala's shrine, and run records. Saved as JSON in the user folder.
## Always loaded (autoload), so every scene can reach it as `SaveData`.

const DEFAULT_PATH := "user://save.json"
const SHRINE: MetaUpgradePool = preload("res://data/meta/shrine_upgrades.tres")
const HERO_DIR := "res://data/characters/"
const DEFAULT_HERO := "tikbalang"

var save_path := DEFAULT_PATH
var diwa := 0
var runs := 0
var wins := 0
## Upgrade effect name -> level bought.
var levels := {}
## The hero picked at the hub, and the heroes unlocked with Diwa.
var selected_hero := DEFAULT_HERO
var unlocked_heroes: Array = []
var seen_story := false
var last_run_won := false
## Fewer lights and particles (faster on phones). On by default on mobile.
var low_effects := OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios")
## First-run tips already shown.
var hints_seen: Array = []
## Tests use a fixed hero, whatever is saved (null in the game).
var hero_override: CharacterData
## Difficulty: the highest Lagim level unlocked (win at a level to unlock the next).
var lagim_unlocked := 0
var best_lagim_won := -1
## Settings (kept across resets of progress).
var sfx_volume := 0.8
var music_volume := 0.6
var screen_shake := true
## Floating damage numbers over foes in the 3D run.
var show_damage_numbers := true
## 3D run records: runs, wins, best_rooms, best_time (fastest win, s), best_kills.
var records := {}
## 3D meta (Kaluwalhatian hub). Shrine levels share `levels` above.
## hero3d / omen3d / lagim3d: the choices made at the hub, kept for next time.
var hero3d := "tikbalang"
var omen3d := ""
var lagim3d: Array = []
## 3D heroes bought at the Altar of Heroes (Tikbalang and Sigbin are free).
var heroes3d: Array = []
## Talaan (codex): category -> ids discovered (see Meta3D.CODEX).
var codex := {}
## Highest Lagim heat won with in the 3D run (-1 = none yet).
var best_heat3d := -1
## Story (Lore3D): lines seen, story beats, the last run, boss meetings.
var story3d := {}
## Mga Gawa (Achievements3D): {"got": {id: unix time}, "stats": {kills, won_heroes}}.
var gawa3d := {}


func _ready() -> void:
	load_game()


func reset() -> void:
	records = {}
	hero3d = "tikbalang"
	omen3d = ""
	lagim3d = []
	heroes3d = []
	codex = {}
	best_heat3d = -1
	story3d = {}
	gawa3d = {}
	diwa = 0
	runs = 0
	wins = 0
	levels = {}
	selected_hero = DEFAULT_HERO
	unlocked_heroes = []
	lagim_unlocked = 0
	best_lagim_won = -1
	seen_story = false
	hints_seen = []


func load_game() -> void:
	reset()
	if not FileAccess.file_exists(save_path):
		return
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(save_path))
	if not parsed is Dictionary:
		push_warning("Save file is damaged; starting fresh: " + save_path)
		return
	diwa = int(parsed.get("diwa", 0))
	runs = int(parsed.get("runs", 0))
	wins = int(parsed.get("wins", 0))
	selected_hero = str(parsed.get("selected_hero", DEFAULT_HERO))
	unlocked_heroes = Array(parsed.get("unlocked_heroes", []))
	lagim_unlocked = int(parsed.get("lagim_unlocked", 0))
	best_lagim_won = int(parsed.get("best_lagim_won", -1))
	seen_story = bool(parsed.get("seen_story", false))
	hints_seen = Array(parsed.get("hints_seen", []))
	last_run_won = bool(parsed.get("last_run_won", false))
	records = parsed.get("records", {}) if parsed.get("records", {}) is Dictionary else {}
	hero3d = str(parsed.get("hero3d", hero3d))
	omen3d = str(parsed.get("omen3d", omen3d))
	lagim3d = Array(parsed.get("lagim3d", [])) if parsed.get("lagim3d", []) is Array else []
	heroes3d = Array(parsed.get("heroes3d", [])) if parsed.get("heroes3d", []) is Array else []
	codex = parsed.get("codex", {}) if parsed.get("codex", {}) is Dictionary else {}
	best_heat3d = int(parsed.get("best_heat3d", -1))
	story3d = parsed.get("story3d", {}) if parsed.get("story3d", {}) is Dictionary else {}
	gawa3d = parsed.get("gawa3d", {}) if parsed.get("gawa3d", {}) is Dictionary else {}
	var settings: Dictionary = parsed.get("settings", {})
	sfx_volume = float(settings.get("sfx_volume", sfx_volume))
	music_volume = float(settings.get("music_volume", music_volume))
	screen_shake = bool(settings.get("screen_shake", screen_shake))
	low_effects = bool(settings.get("low_effects", low_effects))
	show_damage_numbers = bool(settings.get("show_damage_numbers", show_damage_numbers))
	var saved_levels: Dictionary = parsed.get("levels", {})
	for effect in saved_levels:
		levels[effect] = int(saved_levels[effect])


func save_game() -> void:
	var file := FileAccess.open(save_path, FileAccess.WRITE)
	if file == null:
		push_warning("Could not write save file: " + save_path)
		return
	file.store_string(JSON.stringify({
		"diwa": diwa, "runs": runs, "wins": wins, "levels": levels,
		"selected_hero": selected_hero, "unlocked_heroes": unlocked_heroes,
		"lagim_unlocked": lagim_unlocked, "best_lagim_won": best_lagim_won, "seen_story": seen_story, "hints_seen": hints_seen, "last_run_won": last_run_won,
		"records": records,
		"hero3d": hero3d, "omen3d": omen3d, "lagim3d": lagim3d, "heroes3d": heroes3d, "codex": codex, "best_heat3d": best_heat3d, "story3d": story3d, "gawa3d": gawa3d,
		"settings": {"sfx_volume": sfx_volume, "music_volume": music_volume, "screen_shake": screen_shake, "low_effects": low_effects, "show_damage_numbers": show_damage_numbers},
	}, "\t"))


func level_of(effect: String) -> int:
	return int(levels.get(effect, 0))


## The total bonus from an upgrade's bought levels (0 if none).
func bonus(effect: String) -> float:
	var upgrade := SHRINE.find(effect)
	return upgrade.amount_per_level * level_of(effect) if upgrade else 0.0


## Price of the next level, or -1 when the upgrade is maxed.
func next_cost(upgrade: MetaUpgradeData) -> int:
	var level := level_of(upgrade.effect)
	return -1 if level >= upgrade.max_level() else upgrade.costs[level]


func can_buy(upgrade: MetaUpgradeData) -> bool:
	var cost := next_cost(upgrade)
	return cost >= 0 and diwa >= cost


## Spend Diwa on the next level. Returns false if maxed or too expensive.
func buy(upgrade: MetaUpgradeData) -> bool:
	if not can_buy(upgrade):
		return false
	diwa -= next_cost(upgrade)
	levels[upgrade.effect] = level_of(upgrade.effect) + 1
	save_game()
	return true


## The picked hero's data (a fresh load; the player works on a copy).
func selected_character() -> CharacterData:
	if hero_override:
		return hero_override
	var path := HERO_DIR + selected_hero + ".tres"
	return load(path) if ResourceLoader.exists(path) else null


func is_hero_unlocked(hero: CharacterData) -> bool:
	return hero.unlock_cost <= 0 or hero_key(hero) in unlocked_heroes


func unlock_hero(hero: CharacterData) -> bool:
	if is_hero_unlocked(hero) or diwa < hero.unlock_cost:
		return false
	diwa -= hero.unlock_cost
	unlocked_heroes.append(hero_key(hero))
	save_game()
	return true


static func hero_key(hero: CharacterData) -> String:
	return hero.resource_path.get_file().get_basename()


const MAX_LAGIM := 5


## Record a win at a Lagim level; unlocks the next level.
func record_win(level: int) -> void:
	wins += 1
	best_lagim_won = maxi(best_lagim_won, level)
	if level >= lagim_unlocked and lagim_unlocked < MAX_LAGIM:
		lagim_unlocked = level + 1
