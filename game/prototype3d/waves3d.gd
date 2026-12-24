# Author: Karl Bien Madrid
class_name Waves3D
## Themed waves instead of pure random picks. A room runs one theme at a
## time (a "rogue pack", a "mage line", a "tiyanak brood"...); when its foes
## have all been sent, the next theme is drawn. Some themes arrive in a
## formation (a line on one side, a cluster), so each wave asks for a
## different move. Pure data: add a theme to THEMES and it joins the mix.

## Per act: themes with the kinds they send (drawn at random from the list),
## a weight, how many foes, the first room it can appear in, a formation
## (random, line, cluster) and an optional call shown as a banner.
const THEMES := [
	[ # Act 1: Gubat ng Gabi - bones, little demons and the first stampede.
		{"id": "horde", "kinds": ["minion"], "weight": 3.0, "count": 10},
		{"id": "rogue_pack", "kinds": ["rogue", "rogue", "minion"], "weight": 2.0, "count": 7, "formation": "cluster"},
		{"id": "brood", "kinds": ["tiyanak", "tiyanak", "minion"], "weight": 2.0, "count": 7, "formation": "cluster", "call": "A tiyanak brood wails..."},
		{"id": "stampede", "kinds": ["kabayo", "minion", "minion"], "weight": 1.2, "count": 6, "from_room": 1, "formation": "line", "call": "Hooves in the dark: a stampede!"},
		{"id": "sparks", "kinds": ["liyab", "minion", "minion"], "weight": 0.8, "count": 6, "from_room": 3, "call": "Wandering flames (liyab) drift close..."},
	],
	[ # Act 2: Latian ng Sumpa - sorcery, mounds and fire.
		{"id": "horde", "kinds": ["minion", "minion", "rogue"], "weight": 2.0, "count": 10},
		{"id": "mage_line", "kinds": ["mage", "mage", "minion"], "weight": 1.8, "count": 7, "formation": "line", "call": "A line of mages takes aim!"},
		{"id": "mounds", "kinds": ["nuno", "nuno", "minion"], "weight": 1.8, "count": 7, "call": "The ground stirs: nuno sa punso!"},
		{"id": "sparks", "kinds": ["liyab", "liyab", "rogue"], "weight": 1.3, "count": 7, "formation": "cluster", "call": "A swarm of liyab!"},
		{"id": "coven", "kinds": ["mambabarang", "rogue", "minion", "minion"], "weight": 1.4, "count": 8, "formation": "cluster", "call": "A mambabarang heals its kin - strike it first!"},
		{"id": "brood", "kinds": ["tiyanak", "tiyanak", "mage"], "weight": 1.2, "count": 7, "formation": "cluster"},
	],
	[ # Act 3: Bundok ng Buwan - shield walls, stampedes, war bands.
		{"id": "warband", "kinds": ["warrior", "rogue", "minion", "minion"], "weight": 2.0, "count": 9},
		{"id": "shield_wall", "kinds": ["bungisngis", "mage", "mage"], "weight": 1.6, "count": 6, "formation": "line", "call": "A bungisngis shield wall! Get behind them."},
		{"id": "stampede", "kinds": ["kabayo", "kabayo", "rogue"], "weight": 1.5, "count": 6, "formation": "line", "call": "A tikbalang stampede!"},
		{"id": "coven", "kinds": ["mambabarang", "warrior", "rogue", "mage"], "weight": 1.3, "count": 8, "formation": "cluster", "call": "Mambabarang among them - strike it first!"},
		{"id": "mounds", "kinds": ["nuno", "nuno", "mage"], "weight": 1.3, "count": 7},
		{"id": "sparks", "kinds": ["liyab", "liyab", "warrior"], "weight": 1.0, "count": 7, "formation": "cluster"},
	],
]
## Golden champions per act.
const ELITES := [
	["warrior", "minion", "rogue", "kabayo", "tiyanak"],
	["warrior", "rogue", "mage", "nuno", "mambabarang"],
	["warrior", "bungisngis", "kabayo", "mage", "mambabarang"],
]

static var theme: Dictionary = {}
static var left := 0
static var themes_seen: Array[String] = []
static var _side := 0.0
static var _center := Vector3.ZERO
static var _placed := 0
static var _call := ""


## Start of every room.
static func reset() -> void:
	theme = {}
	left = 0
	themes_seen.clear()
	_call = ""


static func pick_elite(act: int) -> String:
	var pool: Array = ELITES[clampi(act, 0, ELITES.size() - 1)]
	return pool[randi() % pool.size()]


## The next foe to send (starting a new theme when the last one is spent).
static func next_kind(act: int, room_index: int) -> String:
	if left <= 0 or theme.is_empty():
		_new_theme(act, room_index)
	left -= 1
	var kinds: Array = theme["kinds"]
	return kinds[randi() % kinds.size()]


static func _new_theme(act: int, room_index: int) -> void:
	var options: Array = []
	var total := 0.0
	for t: Dictionary in THEMES[clampi(act, 0, THEMES.size() - 1)]:
		if room_index < int(t.get("from_room", 0)):
			continue
		# Don't repeat the theme that just ran.
		if not theme.is_empty() and t["id"] == theme["id"]:
			continue
		options.append(t)
		total += float(t["weight"])
	var roll := randf() * total
	theme = options[-1]
	for t: Dictionary in options:
		roll -= float(t["weight"])
		if roll <= 0.0:
			theme = t
			break
	left = int(theme["count"])
	themes_seen.append(theme["id"])
	_side = randf() * TAU
	_placed = 0
	_center = Vector3.INF
	_call = theme.get("call", "")


## Where the next foe of this theme should rise (Vector3.INF = anywhere).
## `arena_radius` comes from the room's world, so arena size can change.
static func spot(hero_at: Vector3, arena_radius: float) -> Vector3:
	var formation: String = theme.get("formation", "random")
	var reach := minf(9.5, arena_radius - 2.0)
	match formation:
		"line":
			# A row on one side of the hero, facing them.
			var out := Vector3(cos(_side), 0, sin(_side))
			var across := Vector3(-out.z, 0, out.x)
			var slot := (_placed % 7) - 3
			_placed += 1
			return hero_at + out * reach + across * slot * 1.6
		"cluster":
			if _center == Vector3.INF:
				_center = hero_at + Vector3(cos(_side), 0, sin(_side)) * reach
			_placed += 1
			var a := _placed * 2.4
			return _center + Vector3(cos(a), 0, sin(a)) * (0.8 + 0.35 * float(_placed % 4))
	return Vector3.INF


## The banner line for a theme that just started (once), or "".
static func take_call() -> String:
	var text := _call
	_call = ""
	return text
