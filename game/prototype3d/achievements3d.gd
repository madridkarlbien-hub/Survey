# Author: Karl Bien Madrid
class_name Achievements3D
## Mga Gawa (achievements) of the 3D game: 33 deeds in five kinds, after
## what works in Hades, Vampire Survivors and Slay the Spire:
## - Simula (onboarding): the first room, boss, evolution, duo, win.
## - Bayani (mastery): win with each hero, then with all six.
## - Hamon (challenge): no-damage rooms and bosses, a fast act-3 boss, no store.
## - Lagim (heat): win at heat 3, 5 and 7.
## - Talaan / Habambuhay (discovery and lifetime): codex pages, all gods met,
##   foes slain across every run (big round numbers only, no grind ladders).
##
## Each deed has a stable string id: it is the save key and the Steam API
## name (upper-cased, see `steam_name`), so Steam only needs `_platform_unlock`.
## Saved in `SaveData.gawa3d`: {"got": {id: unix time}, "stats": {...}}.
## Some deeds give a little Diwa (425 in all, most of it late; see CLAUDE.md).
##
## How progress is seen, with few hooks in shared files:
## - `watch(scene)` adds a small Watcher node to the run room and the hub: it
##   notices cleared rooms (Run3D.rooms_cleared), boss time and run totals.
## - Hero3D.hurt calls `on_hero_hurt()`; the store calls `flag("bought")`;
##   the results screen calls `run_ended(won)`.
## - Unlocks go to `toasts`, shown by the Platform autoload without pausing.

const GROUPS := {
	"start": "Simula", "hero": "Bayani", "challenge": "Hamon", "heat": "Lagim", "codex": "Talaan", "life": "Habambuhay",
}
const HERO_ORDER := ["tikbalang", "sigbin", "santelmo", "diwata", "kapre", "aswang"]

## Every deed, in display order. goal/stat = a counter shown as progress.
const LIST := [
	{"id": "first_room", "group": "start", "name": "Unang Hakbang", "icon": "footprint", "diwa": 5, "desc": "Clear your first room in the mortal world."},
	{"id": "first_boss", "group": "start", "name": "Bagsak ang Bantay", "icon": "crown", "diwa": 10, "desc": "Defeat the guardian at the end of an act."},
	{"id": "first_evolution", "group": "start", "name": "Bagong Anyo", "icon": "crystal", "diwa": 10, "desc": "Evolve a weapon: Lv 5 plus its paired blessing."},
	{"id": "first_duo", "group": "start", "name": "Dalawang Diyos", "icon": "eclipse", "diwa": 10, "desc": "Take a Duo boon, the gift of two gods at once."},
	{"id": "first_shrine", "group": "start", "name": "Handog", "icon": "sun", "diwa": 0, "desc": "Buy a blessing at Bathala's shrine."},
	{"id": "first_win", "group": "start", "name": "Unang Buwan", "icon": "moon", "diwa": 20, "desc": "Win a run and return a moon to the sky."},
	{"id": "meet_gods", "group": "start", "name": "Kausap ng mga Diyos", "icon": "bell", "diwa": 10, "desc": "Speak with every god in Kaluwalhatian."},
	{"id": "win_tikbalang", "group": "hero", "hero": "tikbalang", "name": "Alamat ng Tikbalang", "diwa": 10, "desc": "Win a run as the Tikbalang."},
	{"id": "win_sigbin", "group": "hero", "hero": "sigbin", "name": "Alamat ng Sigbin", "diwa": 10, "desc": "Win a run as the Sigbin."},
	{"id": "win_santelmo", "group": "hero", "hero": "santelmo", "name": "Alamat ng Santelmo", "diwa": 10, "desc": "Win a run as the Santelmo."},
	{"id": "win_diwata", "group": "hero", "hero": "diwata", "name": "Alamat ng Diwata", "diwa": 10, "desc": "Win a run as the Diwata."},
	{"id": "win_kapre", "group": "hero", "hero": "kapre", "name": "Alamat ng Kapre", "diwa": 10, "desc": "Win a run as the Kapre."},
	{"id": "win_aswang", "group": "hero", "hero": "aswang", "name": "Alamat ng Aswang", "diwa": 10, "desc": "Win a run as the Aswang."},
	{"id": "win_all_heroes", "group": "hero", "name": "Mga Alamat", "icon": "star", "diwa": 30, "desc": "Win a run with all six heroes.", "goal": 6, "stat": "won_heroes"},
	{"id": "flawless_room", "group": "challenge", "name": "Walang Galos", "icon": "shield", "diwa": 5, "desc": "Clear a fight, survival or elite room without taking damage."},
	{"id": "flawless_boss", "group": "challenge", "name": "Di Natinag", "icon": "shield", "diwa": 20, "desc": "Defeat a boss without taking any damage."},
	{"id": "speed_boss", "group": "challenge", "name": "Kidlat ng Langit", "icon": "bolt", "diwa": 20, "desc": "Defeat the Hari ng Sumpa (act 3 boss) in under 60 seconds."},
	{"id": "last_breath", "group": "challenge", "name": "Hininga na Lang", "icon": "heart", "diwa": 10, "desc": "Defeat a boss with less than 10% of your HP left."},
	{"id": "triple_evo", "group": "challenge", "name": "Tatlong Anyo", "icon": "crystal", "diwa": 15, "desc": "Evolve 3 weapons in one run."},
	{"id": "relics_6", "group": "challenge", "name": "Kolektor", "icon": "gem", "diwa": 10, "desc": "Carry 6 anting-anting in one run."},
	{"id": "rich", "group": "challenge", "name": "Mayaman", "icon": "coin", "diwa": 5, "desc": "Hold 300 ginto at once."},
	{"id": "no_store", "group": "challenge", "name": "Payak na Pamumuhay", "icon": "bag", "diwa": 15, "desc": "Win without buying anything at the Sari-sari Store."},
	{"id": "fast_win", "group": "challenge", "name": "Mabilis na Buwan", "icon": "hourglass", "diwa": 15, "desc": "Win a run in under 12 minutes."},
	{"id": "heat_3", "group": "heat", "name": "Sumpa ng Gabi", "icon": "skull", "diwa": 15, "desc": "Win with Lagim heat 3 or more."},
	{"id": "heat_5", "group": "heat", "name": "Puso ng Dilim", "icon": "skull", "diwa": 25, "desc": "Win with Lagim heat 5 or more."},
	{"id": "heat_7", "group": "heat", "name": "Lagim ng Bakunawa", "icon": "skull", "diwa": 35, "desc": "Win with Lagim heat 7, every curse at once."},
	{"id": "codex_half", "group": "codex", "name": "Kalahating Talaan", "icon": "eye", "diwa": 10, "desc": "Write half of the Talaan."},
	{"id": "codex_full", "group": "codex", "name": "Buong Talaan", "icon": "eye", "diwa": 30, "desc": "Fill every page of the Talaan."},
	{"id": "all_evolutions", "group": "codex", "name": "Lahat ng Anyo", "icon": "crystal", "diwa": 15, "desc": "Discover every weapon evolution."},
	{"id": "all_heroes", "group": "codex", "name": "Buong Altar", "icon": "horn", "diwa": 0, "desc": "Unlock every hero at the Altar ng mga Bayani."},
	{"id": "kills_1000", "group": "life", "name": "Isang Libo", "icon": "skull", "diwa": 5, "desc": "Slay 1,000 corrupted foes across all runs.", "goal": 1000, "stat": "kills"},
	{"id": "kills_10000", "group": "life", "name": "Sampung Libo", "icon": "skull", "diwa": 20, "desc": "Slay 10,000 corrupted foes across all runs.", "goal": 10000, "stat": "kills"},
	{"id": "shrine_full", "group": "life", "name": "Ganap na Pagpapala", "icon": "sun", "diwa": 0, "desc": "Raise every blessing at Bathala's shrine to its last rank."},
]
const GROUP_COLORS := {
	"start": Color(0.6, 0.9, 1.0), "hero": Color(1.0, 0.78, 0.4), "challenge": Color(1.0, 0.5, 0.45),
	"heat": Color(0.9, 0.35, 0.5), "codex": Color(0.7, 0.85, 1.0), "life": Color(0.85, 0.75, 1.0),
}
const BOSS_FAST := 60.0
const FAST_WIN := 720.0
const RICH := 300

## Ids unlocked but not yet shown as a toast (read by the toast layer).
static var toasts: Array = []
## This run's flags (reset in its first room): bought, hurt (this room),
## boss_time (seconds fighting this room's boss).
static var run := {"bought": false, "hurt": false, "boss_time": 0.0}


# --- Data ------------------------------------------------------------------------

static func info(id: String) -> Dictionary:
	for a: Dictionary in LIST:
		if a["id"] == id:
			return a
	return {}


static func icon_of(a: Dictionary) -> String:
	if a.has("hero"):
		return Data3D.HEROES[a["hero"]]["icon"]
	return a.get("icon", "star")


static func color_of(a: Dictionary) -> Color:
	if a.has("hero"):
		return Data3D.HEROES[a["hero"]]["color"]
	return GROUP_COLORS.get(a["group"], UI3D.GOLD)


## The Steam API name of a deed (set the same names in Steamworks).
static func steam_name(id: String) -> String:
	return id.to_upper()


static func total_diwa() -> int:
	var sum := 0
	for a: Dictionary in LIST:
		sum += int(a["diwa"])
	return sum


# --- Saved state -----------------------------------------------------------------

static func _got() -> Dictionary:
	if not SaveData.gawa3d.get("got") is Dictionary:
		SaveData.gawa3d["got"] = {}
	return SaveData.gawa3d["got"]


static func _stats() -> Dictionary:
	if not SaveData.gawa3d.get("stats") is Dictionary:
		SaveData.gawa3d["stats"] = {}
	return SaveData.gawa3d["stats"]


static func is_unlocked(id: String) -> bool:
	return _got().has(id)


static func unlocked_count() -> int:
	var n := 0
	for a: Dictionary in LIST:
		n += int(is_unlocked(a["id"]))
	return n


static func stat(key: String) -> int:
	var v: Variant = _stats().get(key, 0)
	return (v as Array).size() if v is Array else int(v)


## Progress toward a counted deed (x of y), or (0, 0) for yes/no deeds.
static func progress(id: String) -> Vector2i:
	var a := info(id)
	if not a.has("goal"):
		return Vector2i.ZERO
	var now := stat(a["stat"])
	if a["stat"] == "kills" and Run3D.active:
		now += Run3D.kills
	return Vector2i(mini(now, int(a["goal"])), int(a["goal"]))


## Unlocks a deed once: saves, pays its Diwa, queues a toast and tells the
## platform (Steam). Returns false if it was already unlocked or unknown.
static func unlock(id: String) -> bool:
	var a := info(id)
	if a.is_empty() or is_unlocked(id):
		return false
	_got()[id] = int(Time.get_unix_time_from_system())
	SaveData.diwa += int(a["diwa"])
	SaveData.save_game()
	toasts.append(id)
	_platform_unlock(id)
	return true


## The one platform hook. With GodotSteam in the Steam build this is all
## that is needed; without it (web, tests) nothing happens.
static func _platform_unlock(id: String) -> void:
	if Engine.has_singleton("Steam"):
		var steam: Object = Engine.get_singleton("Steam")
		steam.call("setAchievement", steam_name(id))
		steam.call("storeStats")


## Pushes every saved deed to the platform (deeds earned offline). Startup.
static func sync_platform() -> void:
	for id in _got():
		_platform_unlock(str(id))


# --- Events ----------------------------------------------------------------------

static func begin_run() -> void:
	run = {"bought": false, "hurt": false, "boss_time": 0.0}


static func begin_room() -> void:
	run["hurt"] = false
	run["boss_time"] = 0.0


static func on_hero_hurt() -> void:
	run["hurt"] = true


static func flag(what: String) -> void:
	run[what] = true


## A room was just cleared. `hero` gives the HP left (may be null in tests).
static func room_cleared(kind: String, act: int, hero: Node) -> void:
	unlock("first_room")
	var flawless: bool = not run.get("hurt", false)
	if kind in ["fight", "survive", "elite"] and flawless:
		unlock("flawless_room")
	if kind == "boss":
		unlock("first_boss")
		if flawless:
			unlock("flawless_boss")
		if act == Data3D.ACTS.size() - 1 and float(run.get("boss_time", 999.0)) < BOSS_FAST:
			unlock("speed_boss")
		if hero and float(hero.get("max_health")) > 0.0 and float(hero.get("health")) / float(hero.get("max_health")) < 0.1:
			unlock("last_breath")


## Things that can happen at any moment of a run (polled twice a second).
static func check_run() -> void:
	if not Run3D.active:
		return
	if Run3D.evolved.size() >= 1:
		unlock("first_evolution")
	if Run3D.evolved.size() >= 3:
		unlock("triple_evo")
	for id in Run3D.boons:
		if Data3D.BOONS.has(id) and Data3D.BOONS[id].has("duo"):
			unlock("first_duo")
	if Run3D.relics.size() >= 6:
		unlock("relics_6")
	if Run3D.ginto >= RICH:
		unlock("rich")
	_check_counters()


## Hub and Talaan progress (polled, and checked after every run).
static func check_meta() -> void:
	var c := Meta3D.codex_count()
	if c.y > 0 and c.x * 2 >= c.y:
		unlock("codex_half")
	if c.y > 0 and c.x >= c.y:
		unlock("codex_full")
	var evo := Meta3D.codex_entries("evolutions")
	if not evo.is_empty() and evo.all(func(e: Dictionary) -> bool: return Meta3D.discovered("evolutions", e["id"])):
		unlock("all_evolutions")
	var gods := Meta3D.codex_entries("deities")
	if not gods.is_empty() and gods.all(func(e: Dictionary) -> bool: return Meta3D.discovered("deities", e["id"])):
		unlock("meet_gods")
	if Meta3D.HERO_COSTS.keys().all(func(id: String) -> bool: return Meta3D.hero_unlocked(id)):
		unlock("all_heroes")
	if Meta3D.shrine_spent() > 0:
		unlock("first_shrine")
	if Meta3D.shrine_spent() >= Meta3D.shrine_total():
		unlock("shrine_full")
	_check_counters()


static func _check_counters() -> void:
	for a: Dictionary in LIST:
		if a.has("goal") and not is_unlocked(a["id"]):
			var p := progress(a["id"])
			if p.x >= p.y:
				unlock(a["id"])


## The run is over (results screen). Adds the run's totals, checks wins.
static func run_ended(won: bool) -> void:
	check_run()
	var stats := _stats()
	stats["kills"] = int(stats.get("kills", 0)) + Run3D.kills
	if won:
		unlock("first_win")
		var heroes: Array = stats.get("won_heroes", []) if stats.get("won_heroes", []) is Array else []
		if not Run3D.hero_id in heroes:
			heroes.append(Run3D.hero_id)
		stats["won_heroes"] = heroes
		if Data3D.HEROES.has(Run3D.hero_id):
			unlock("win_" + Run3D.hero_id)
		var heat := Meta3D.heat()
		for step in [3, 5, 7]:
			if heat >= step:
				unlock("heat_%d" % step)
		if not run.get("bought", false):
			unlock("no_store")
		if Run3D.time < FAST_WIN:
			unlock("fast_win")
	# Counters must not add this run's kills twice (Run3D is still active).
	var was_active := Run3D.active
	Run3D.active = false
	check_meta()
	Run3D.active = was_active
	SaveData.save_game()


# --- Watcher ---------------------------------------------------------------------

## Adds the watcher to the run room or the hub. One line in each scene.
static func watch(scene: Node) -> void:
	var w := Watcher.new()
	w.room = scene
	w.name = "Achievements"
	scene.add_child(w)


## Sees cleared rooms and boss time in the run; polls run and hub progress.
class Watcher extends Node:
	var room: Node
	var _cleared := -1
	var _poll := 0.5

	func _ready() -> void:
		if Run3D.active:
			if Run3D.act == 0 and Run3D.room == 0 and Run3D.rooms_cleared == 0:
				Achievements3D.begin_run()
			Achievements3D.begin_room()
			_cleared = Run3D.rooms_cleared

	func _process(delta: float) -> void:
		if Run3D.active and room:
			if Run3D.room_kind == "boss" and room.get("state") == "fight" and is_instance_valid(room.get("boss")):
				Achievements3D.run["boss_time"] = float(Achievements3D.run["boss_time"]) + delta
			if Run3D.rooms_cleared > _cleared:
				_cleared = Run3D.rooms_cleared
				Achievements3D.room_cleared(Run3D.room_kind, Run3D.act, room.get("hero"))
		_poll -= delta
		if _poll <= 0.0:
			_poll = 0.5
			if Run3D.active:
				Achievements3D.check_run()
			else:
				Achievements3D.check_meta()
