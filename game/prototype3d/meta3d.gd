# Author: Karl Bien Madrid
class_name Meta3D
## Progress between 3D runs, bought and chosen in Kaluwalhatian (the hub):
## Bathala's shrine (permanent upgrades for Diwa), hero unlocks at the Altar
## of Heroes, Lagim (optional "heat" curses that raise the Diwa reward,
## unlocked after the first win), and the Talaan (codex) of discoveries.
## Saved in SaveData: shrine levels in `levels` (the four 2D upgrades share
## their keys, so old purchases carry over), the rest in the *3d fields.
##
## Economy (see CLAUDE.md): cheapest rank 6 Diwa so a first loss buys one;
## everything costs ~1480 Diwa, about 15-25 runs of a learning player.

## Bathala's shrine. "amount" is per level; costs = price of each level.
## max_health / attack_damage / move_speed / room_clear_heal / second_life use
## the same keys and amounts as data/meta/shrine_upgrades.tres (2D shrine).
const SHRINE := {
	"max_health": {"name": "Tibay", "icon": "heart", "color": Color(1.0, 0.42, 0.45), "amount": 10.0,
		"fmt": "+%d max HP", "costs": [6, 15, 25, 40, 60]},
	"attack_damage": {"name": "Lakas", "icon": "hammer", "color": Color(1.0, 0.55, 0.35), "amount": 2.0,
		"fmt": "+%d main attack damage", "costs": [12, 22, 35, 55, 80]},
	"move_speed": {"name": "Bilis", "icon": "wing", "color": Color(0.75, 1.0, 0.75), "amount": 10.0,
		"fmt": "+%d%% move speed", "scale": 0.4, "costs": [10, 25, 45]},
	"room_clear_heal": {"name": "Biyaya", "icon": "drop", "color": Color(0.5, 1.0, 0.65), "amount": 10.0,
		"fmt": "Heal %d HP when a room is cleared", "costs": [15, 30, 55]},
	"reroll": {"name": "Barya ng Kapalaran", "icon": "coin", "color": Color(1.0, 0.85, 0.35), "amount": 1.0,
		"fmt": "+%d level-up rerolls each run", "costs": [10, 25, 45]},
	"ginto": {"name": "Pamana", "icon": "bag", "color": Color(1.0, 0.78, 0.4), "amount": 20.0,
		"fmt": "Start each run with %d ginto", "costs": [10, 25, 45]},
	"xp": {"name": "Talino ng Ninuno", "icon": "eye", "color": Color(0.6, 0.95, 1.0), "amount": 6.0,
		"fmt": "+%d%% experience", "costs": [15, 35, 60]},
	"diwa": {"name": "Pagpapala", "icon": "star", "color": Color(0.85, 0.75, 1.0), "amount": 10.0,
		"fmt": "+%d%% Diwa from every run", "costs": [20, 45, 80]},
	"dash": {"name": "Pakpak ng Hangin", "icon": "wind", "color": Color(0.7, 0.9, 1.0), "amount": 1.0,
		"fmt": "+%d dash charge", "costs": [90]},
	"second_life": {"name": "Pangalawang Buhay", "icon": "pearl", "color": Color(1.0, 0.9, 0.6), "amount": 0.3,
		"fmt": "Once per run, rise again with 30% HP", "costs": [120]},
	"choice": {"name": "Mata ni Bathala", "icon": "sun", "color": Color(1.0, 0.9, 0.5), "amount": 1.0,
		"fmt": "+%d card on every level-up", "costs": [140]},
}

## 3D heroes bought at the Altar of Heroes. Missing = free.
const HERO_COSTS := {"santelmo": 60, "diwata": 90, "kapre": 120, "aswang": 150}

## Lagim: curses picked at the Pact before a run (after the first win).
## Each adds its heat; every heat point gives +HEAT_DIWA Diwa.
const HEAT_DIWA := 0.15
const LAGIM := {
	"balat": {"name": "Makapal na Balat", "icon": "shield", "heat": 1, "blurb": "Foes have +30% HP."},
	"pangil": {"name": "Matalas na Pangil", "icon": "fang", "heat": 1, "blurb": "Foes deal +30% damage."},
	"bilis": {"name": "Mabilis na Sumpa", "icon": "wind", "heat": 1, "blurb": "Foes move 12% faster."},
	"hari": {"name": "Galit ng Hari", "icon": "crown", "heat": 1, "blurb": "Bosses have +40% HP."},
	"hukbo": {"name": "Hukbo ng Gabi", "icon": "skull", "heat": 2, "blurb": "25% more foes in every fight."},
	"dukha": {"name": "Dukha", "icon": "coin", "heat": 1, "blurb": "No rerolls and no starting ginto."},
}

## Talaan categories, in display order: [key, title].
const CODEX := [["heroes", "Bayani"], ["weapons", "Weapons"], ["evolutions", "Evolutions"], ["boons", "Boons"],
	["relics", "Anting-anting"], ["foes", "Foes"], ["bosses", "Bosses"], ["deities", "Gods"], ["words", "Salita"]]
const BOSS_LORE := {
	"kalansay": "Lord of the bone forest. Slams, charges, and calls rains of bone.",
	"mangkukulam": "The swamp witch. Curses the ground and blinks away.",
	"hari": "King of the Curse, on the Moon Mountain. Brings the stars down.",
}


# --- Bathala's shrine ----------------------------------------------------------

static func level(id: String) -> int:
	return SaveData.level_of(id)


static func max_level(id: String) -> int:
	return (SHRINE[id]["costs"] as Array).size()


## Price of the next level, or -1 when maxed.
static func cost(id: String) -> int:
	var l := level(id)
	return -1 if l >= max_level(id) else int(SHRINE[id]["costs"][l])


static func can_buy(id: String) -> bool:
	var c := cost(id)
	return c >= 0 and SaveData.diwa >= c


static func buy(id: String) -> bool:
	if not can_buy(id):
		return false
	SaveData.diwa -= cost(id)
	SaveData.levels[id] = level(id) + 1
	SaveData.save_game()
	return true


## Total bonus bought (amount x level).
static func bonus(id: String) -> float:
	return float(SHRINE[id]["amount"]) * level(id) if SHRINE.has(id) else 0.0


static func bonus_int(id: String) -> int:
	return int(round(bonus(id)))


## Card text for one upgrade: what you have now and the next step.
static func shrine_text(id: String) -> String:
	var u: Dictionary = SHRINE[id]
	var fmt: String = u["fmt"]
	var per := float(u["amount"]) * float(u.get("scale", 1.0))
	if not fmt.contains("%d"):
		return fmt + "." if level(id) == 0 else fmt + ".\nOwned."
	var now := fmt % int(round(per * level(id)))
	var next := fmt % int(round(per * (level(id) + 1)))
	if level(id) == 0:
		return next + "."
	if cost(id) < 0:
		return "Now: " + now + "."
	return "Now: %s.\nNext: %s." % [now, next]


static func shrine_spent() -> int:
	var total := 0
	for id in SHRINE:
		for i in level(id):
			total += int(SHRINE[id]["costs"][i])
	return total


static func shrine_total() -> int:
	var total := 0
	for id in SHRINE:
		for c in SHRINE[id]["costs"]:
			total += int(c)
	return total


# --- Heroes --------------------------------------------------------------------

static func hero_unlocked(id: String) -> bool:
	return not HERO_COSTS.has(id) or id in SaveData.heroes3d


static func unlock_hero(id: String) -> bool:
	if hero_unlocked(id) or SaveData.diwa < int(HERO_COSTS[id]):
		return false
	SaveData.diwa -= int(HERO_COSTS[id])
	SaveData.heroes3d.append(id)
	SaveData.save_game()
	return true


## The hero picked at the hub (falls back to Tikbalang if it is locked).
static func chosen_hero() -> String:
	var id := SaveData.hero3d
	return id if Data3D.HEROES.has(id) and hero_unlocked(id) else "tikbalang"


static func chosen_omen() -> String:
	return SaveData.omen3d if Data3D.OMENS.has(SaveData.omen3d) else ""


# --- Lagim (heat) --------------------------------------------------------------

static func lagim_open() -> bool:
	return int(SaveData.records.get("wins", 0)) > 0


## The curses that apply to the next run (none until Lagim is unlocked).
static func chosen_lagim() -> Array:
	if not lagim_open():
		return []
	return SaveData.lagim3d.filter(func(id: Variant) -> bool: return LAGIM.has(str(id)))


static func toggle_lagim(id: String) -> void:
	if id in SaveData.lagim3d:
		SaveData.lagim3d.erase(id)
	elif LAGIM.has(id):
		SaveData.lagim3d.append(id)
	SaveData.save_game()


static func heat_of(ids: Array) -> int:
	var total := 0
	for id in ids:
		total += int(LAGIM.get(str(id), {}).get("heat", 0))
	return total


## Heat of the run in progress.
static func heat() -> int:
	return heat_of(Run3D.lagim)


static func on(id: String) -> bool:
	return id in Run3D.lagim


static func foe_hp_mult(boss: bool) -> float:
	var m := 1.3 if on("balat") else 1.0
	if boss and on("hari"):
		m *= 1.4
	return m


static func foe_dmg_mult() -> float:
	return 1.3 if on("pangil") else 1.0


static func foe_speed_mult() -> float:
	return 1.12 if on("bilis") else 1.0


static func foe_count_mult() -> float:
	return 1.25 if on("hukbo") else 1.0


## Diwa multiplier for this run: heat and the Pagpapala upgrade.
static func diwa_mult() -> float:
	return (1.0 + HEAT_DIWA * heat()) * (1.0 + bonus("diwa") / 100.0)


# --- Talaan (codex) -------------------------------------------------------------

## Every entry of a category: [{id, name, blurb, icon, color}].
static func codex_entries(category: String) -> Array:
	var out: Array = []
	match category:
		"heroes":
			for id in Data3D.HEROES:
				var h: Dictionary = Data3D.HEROES[id]
				var lore: String = h.get("lore", "")
				out.append({"id": id, "name": h["name"], "blurb": (lore + "\n" if lore != "" else "") + str(h["blurb"]).replace("\n", "  "), "icon": h["icon"], "color": h["color"]})
		"weapons":
			for id in Data3D.WEAPONS:
				var w: Dictionary = Data3D.WEAPONS[id]
				out.append({"id": id, "name": w["name"], "blurb": w["blurb"], "icon": w["icon"], "color": w["color"]})
		"evolutions":
			for id in Data3D.EVOLUTIONS:
				var e: Dictionary = Data3D.EVOLUTIONS[id]
				var blurb := "%s\nFrom %s Lv 5 + %s." % [e["blurb"], Data3D.WEAPONS[id]["name"], Data3D.PASSIVES[e["with"]]["name"]]
				out.append({"id": id, "name": e["name"], "blurb": blurb, "icon": e["icon"], "color": e["color"]})
		"boons":
			for id in Data3D.BOONS:
				var b: Dictionary = Data3D.BOONS[id]
				var d: Dictionary = Data3D.DEITIES[b["deity"]]
				var who: String = d["name"] + (" + " + Data3D.DEITIES[b["duo"]]["name"] if b.has("duo") else "")
				out.append({"id": id, "name": b["name"], "blurb": "%s\n(%s)" % [b["blurb"], who], "icon": b["icon"], "color": d["color"]})
		"relics":
			for id in Data3D.RELICS:
				var r: Dictionary = Data3D.RELICS[id]
				out.append({"id": id, "name": r["name"], "blurb": r["blurb"], "icon": r["icon"], "color": Color(1.0, 0.6, 0.9)})
		"foes":
			for id in Corrupted3D.ROLES:
				if id == "tiyanak_spawn":
					continue
				out.append({"id": id, "name": Corrupted3D.ROLES[id][0], "blurb": Corrupted3D.ROLES[id][1], "icon": "skull", "color": Color(1.0, 0.4, 0.4)})
		"bosses":
			for act in Data3D.ACTS:
				out.append({"id": act["boss"], "name": act["boss_name"], "blurb": "%s\nGuards %s." % [BOSS_LORE.get(act["boss"], ""), act["name"]], "icon": "crown", "color": Color(1.0, 0.3, 0.35)})
		"deities": # met by talking to them in the hub (Lore3D)
			for id in Lore3D.SPEAKERS:
				var sp: Dictionary = Lore3D.SPEAKERS[id]
				out.append({"id": id, "name": sp["name"], "blurb": sp["title"], "icon": sp["icon"], "color": sp["color"]})
		"words": # the glossary: always open, not counted
			for pair in Lore3D.GLOSSARY:
				out.append({"id": pair[0], "name": pair[0], "blurb": pair[1], "icon": "star", "color": Color(0.95, 0.85, 0.6)})
	return out


static func discovered(category: String, id: String) -> bool:
	if category == "words":
		return true
	return id in (SaveData.codex.get(category, []) as Array)


static func discover(category: String, id: String) -> bool:
	if not SaveData.codex.has(category) or not SaveData.codex[category] is Array:
		SaveData.codex[category] = []
	if id in SaveData.codex[category]:
		return false
	(SaveData.codex[category] as Array).append(id)
	return true


static func codex_count() -> Vector2i:
	var found := 0
	var total := 0
	for c in CODEX:
		if c[0] == "words":
			continue
		for e in codex_entries(c[0]):
			total += 1
			if discovered(c[0], e["id"]):
				found += 1
	return Vector2i(found, total)


## Write down everything this run met: weapons, evolutions, boons, relics,
## foes and bosses. Returns how many entries were new. Saves.
static func record_run() -> int:
	var fresh := int(discover("heroes", Run3D.hero_id))
	for id in Run3D.weapons:
		fresh += int(discover("weapons", id))
	for id in Run3D.evolved:
		fresh += int(discover("evolutions", id))
	for id in Run3D.boons:
		fresh += int(discover("boons", id))
	for id in Run3D.relics:
		fresh += int(discover("relics", id))
	for kind in Run3D.seen_foes:
		var k: String = "tiyanak" if kind == "tiyanak_spawn" else kind
		fresh += int(discover("bosses" if k in Corrupted3D.BOSSES else "foes", k))
	SaveData.save_game()
	return fresh


## Called once when a run ends (results screen): codex, heat record.
static func finish_run(won: bool) -> int:
	if won:
		SaveData.best_heat3d = maxi(SaveData.best_heat3d, heat())
	return record_run()
