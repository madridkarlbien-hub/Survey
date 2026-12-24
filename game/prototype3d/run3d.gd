# Author: Karl Bien Madrid
class_name Run3D
## The current 3D run, kept between rooms: hero, omen, where you are, what you
## own (weapons, blessings, boons, relics), HP, level and ginto. Also decides
## what each room and door holds, so every run is shuffled differently.

static var active := false
static var hero_id := "tikbalang"
static var omen := ""
static var act := 0
static var room := 0 # 0..ROOMS_PER_ACT-1, then ROOMS_PER_ACT = boss
static var room_kind := "fight" # fight, survive, elite, boss, store, spring
static var reward := "" # what clearing this room gives
static var reward_deity := ""
static var twist := ""
static var weapons := {} # id -> level
static var passives := {} # id -> level
static var evolved := {} # weapon id -> true once evolved
static var weapon_bonus := {} # weapon id -> extra damage from Rare / Epic cards
static var passive_bonus := {} # blessing id -> extra levels from Rare / Epic cards
static var boons := {} # id -> true
static var relics: Array = []
static var health := -1.0
static var level := 1
static var xp := 0
static var ginto := 0
static var rerolls := 2
static var bonus_hp := 0.0
static var kills := 0
static var time := 0.0
static var revived := false
static var rooms_cleared := 0
static var bosses := 0
static var won := false
static var lagim: Array = [] # Lagim curse ids picked at the hub (Meta3D.LAGIM)
static var shrine_revived := false # Pangalawang Buhay (shrine) used this run
static var seen_foes := {} # foe kinds met this run, for the Talaan (codex)
static var rng := RandomNumberGenerator.new()


static func start(new_hero: String, new_omen: String, new_lagim: Array = []) -> void:
	active = true
	lagim = new_lagim.duplicate()
	shrine_revived = false
	seen_foes = {}
	hero_id = new_hero
	omen = new_omen
	act = 0
	room = 0
	weapons = {}
	passives = {}
	evolved = {}
	weapon_bonus = {}
	passive_bonus = {}
	boons = {}
	relics = []
	health = -1.0
	level = 1
	xp = 0
	ginto = 0
	rerolls = 2
	bonus_hp = 0.0
	kills = 0
	time = 0.0
	revived = false
	rooms_cleared = 0
	bosses = 0
	won = false
	# Bathala's shrine (Meta3D): extra rerolls and starting ginto.
	rerolls += Meta3D.bonus_int("reroll")
	ginto = Meta3D.bonus_int("ginto")
	Results3D.reset()
	rng.randomize()
	if omen == "bathala":
		var picks := boon_choices(random_deity(), 1)
		if not picks.is_empty():
			boons[picks[0]] = true
	if omen == "sugarol":
		rerolls = 6
		var r := relic_choices(1)
		if not r.is_empty():
			add_relic(r[0])
	if omen == "adarna":
		var keys := Data3D.WEAPONS.keys()
		weapons[keys[rng.randi() % keys.size()]] = 1
	if omen == "tadhana":
		rerolls = 0
	if "dukha" in lagim:
		rerolls = 0
		ginto = 0
	_plan_room("fight", "power", "")


static func end() -> void:
	active = false


static func xp_needed() -> int:
	return 6 + level * 6 + int(level * level / 4.0)


static func has(relic: String) -> bool:
	return relic in relics


static func add_relic(relic: String) -> void:
	if not relic in relics:
		relics.append(relic)
		if relic == "kabibe":
			rerolls += 3


static func lvl(id: String) -> int:
	return int(weapons.get(id, passives.get(id, 0)))


## A blessing's strength: its level plus any Rare / Epic bonus.
static func plv(id: String) -> float:
	return float(passives.get(id, 0)) + float(passive_bonus.get(id, 0.0))


## Damage multiplier for one auto weapon: Rare / Epic bonuses and Bagsik.
static func weapon_mult(id: String) -> float:
	return (1.0 + float(weapon_bonus.get(id, 0.0))) * (1.0 + 0.2 * plv("bagsik"))


static func passive_max(id: String) -> int:
	return int(Data3D.PASSIVES[id].get("max", 5))


static func weapon_slots() -> int:
	return 5 if has("kampilan") else 4


## True when this weapon can evolve right now (Lv 5 + its paired blessing).
static func can_evolve(id: String) -> bool:
	if evolved.has(id) or int(weapons.get(id, 0)) < 5 or not Data3D.EVOLUTIONS.has(id):
		return false
	return int(passives.get(Data3D.EVOLUTIONS[id]["with"], 0)) > 0


static func random_deity() -> String:
	var keys := Data3D.DEITIES.keys()
	return keys[rng.randi() % keys.size()]


## Level-up cards: a mix of new weapons, weapon levels and blessings.
## A ready evolution always takes the first card ("evo:<weapon>").
static func level_choices(count: int) -> Array:
	var out: Array = []
	for id in weapons:
		if can_evolve(id) and out.is_empty():
			out.append("evo:" + id)
	var pool: Array = []
	for id in Data3D.WEAPONS:
		var l := int(weapons.get(id, 0))
		if l < 5 and (l > 0 or weapons.size() < weapon_slots()):
			pool.append(id)
			if l > 0:
				pool.append(id) # owned weapons show up more, to build them up
	for id in Data3D.PASSIVES:
		var pl := int(passives.get(id, 0))
		if pl < passive_max(id):
			pool.append(id)
			# Blessings that would evolve an owned weapon show up more.
			for w in weapons:
				if pl == 0 and Data3D.EVOLUTIONS.has(w) and Data3D.EVOLUTIONS[w]["with"] == id:
					pool.append(id)
	while out.size() < count and not pool.is_empty():
		var pick: String = pool[rng.randi() % pool.size()]
		out.append(pick)
		while pick in pool:
			pool.erase(pick)
	if out.is_empty():
		out.append("heal_card")
	return out


## rarity: 0 Common, 1 Rare, 2 Epic (see Data3D.RARITIES).
static func take_level_choice(id: String, rarity := 0) -> void:
	var r: Dictionary = Data3D.RARITIES[clampi(rarity, 0, 2)]
	if id.begins_with("evo:"):
		evolved[id.substr(4)] = true
	elif id in Data3D.WEAPONS:
		weapons[id] = int(weapons.get(id, 0)) + 1
		weapon_bonus[id] = float(weapon_bonus.get(id, 0.0)) + float(r["weapon"])
	elif id in Data3D.PASSIVES:
		passives[id] = int(passives.get(id, 0)) + 1
		passive_bonus[id] = float(passive_bonus.get(id, 0.0)) + float(r["passive"])


## Roll a card's rarity. Suwerte and the Adarna omen make rarer cards likelier.
static func roll_rarity() -> int:
	var luck := 0.03 * int(passives.get("suwerte", 0)) + (0.15 if omen == "adarna" else 0.0)
	var roll := rng.randf()
	if roll < 0.06 + luck * 0.5:
		return 2
	if roll < 0.28 + luck * 1.5:
		return 1
	return 0


static func boon_choices(deity: String, count := 3) -> Array:
	var pool: Array = []
	var duos: Array = []
	var owned_deities := {}
	for id in boons:
		owned_deities[Data3D.BOONS[id]["deity"]] = true
		if Data3D.BOONS[id].has("duo"):
			owned_deities[Data3D.BOONS[id]["duo"]] = true
	for id in Data3D.BOONS:
		if boons.has(id):
			continue
		var b: Dictionary = Data3D.BOONS[id]
		if b.has("duo"):
			var pair := [b["deity"], b["duo"]]
			if deity in pair and owned_deities.has(pair[0]) and owned_deities.has(pair[1]):
				duos.append(id)
		elif b["deity"] == deity:
			pool.append(id)
	var out: Array = []
	if not duos.is_empty():
		out.append(duos[rng.randi() % duos.size()])
	while out.size() < count and not pool.is_empty():
		out.append(pool.pop_at(rng.randi() % pool.size()))
	return out


static func relic_choices(count := 3) -> Array:
	var pool: Array = []
	for id in Data3D.RELICS:
		if not id in relics:
			pool.append(id)
	var out: Array = []
	while out.size() < count and not pool.is_empty():
		out.append(pool.pop_at(rng.randi() % pool.size()))
	return out


## Which deities still have something to give.
static func deities_with_boons() -> Array:
	var out: Array = []
	for d in Data3D.DEITIES:
		if not boon_choices(d, 1).is_empty():
			out.append(d)
	return out


## The doors shown when a room is cleared. Each is a Dictionary:
## {kind (room kind), reward, deity, twist}.
static func make_doors() -> Array:
	var next_room := room + 1
	var next_act := act
	if room >= Data3D.ROOMS_PER_ACT:
		next_room = 0
		next_act = act + 1
	if next_act >= Data3D.ACTS.size():
		return []
	if next_room == Data3D.ROOMS_PER_ACT:
		return [{"kind": "boss", "reward": "relic", "deity": "", "twist": ""}]
	var count := 3 if rng.randf() < 0.6 else 2
	if omen == "bathala":
		count = maxi(1, count - 1)
	var doors: Array = []
	var used := {}
	# The room before the boss always offers the store.
	if next_room == Data3D.ROOMS_PER_ACT - 1 and room_kind != "store":
		doors.append({"kind": "store", "reward": "store", "deity": "", "twist": ""})
		used["store"] = true
	var deities := deities_with_boons()
	deities.shuffle()
	while doors.size() < count:
		var roll := rng.randf()
		var door := {"kind": "fight", "reward": "", "deity": "", "twist": ""}
		if roll < 0.4 and not deities.is_empty():
			door["reward"] = "boon"
			door["deity"] = deities.pop_back()
		elif roll < 0.52 and not used.has("elite") and next_room > 0:
			door["kind"] = "elite"
			door["reward"] = "relic"
		elif roll < 0.6 and not used.has("spring") and next_room > 0:
			door["kind"] = "spring"
			door["reward"] = "spring"
		elif roll < 0.68 and not used.has("chaos"):
			door["reward"] = "chaos"
			door["twist"] = random_twist()
		elif roll < 0.74 and not used.has("store") and room_kind != "store" and next_room < Data3D.ROOMS_PER_ACT - 2:
			door["kind"] = "store"
			door["reward"] = "store"
		else:
			door["reward"] = ["ginto", "heal", "power", "power"][rng.randi() % 4]
		var key: String = door["reward"] + door["kind"] + door["deity"]
		if used.has(key):
			continue
		used[key] = true
		used[door["kind"]] = true
		used[door["reward"]] = true
		if door["kind"] in ["fight", "elite"]:
			if door["twist"] == "" and (omen == "kaguluhan" or rng.randf() < 0.35):
				door["twist"] = random_twist()
			if door["kind"] == "fight" and rng.randf() < 0.3:
				door["kind"] = "survive"
		doors.append(door)
	doors.shuffle()
	return doors


static func random_twist() -> String:
	var keys := Data3D.TWISTS.keys()
	return keys[rng.randi() % keys.size()]


## Walk through a door: move on to the next room.
static func enter(door: Dictionary) -> void:
	room += 1
	if room > Data3D.ROOMS_PER_ACT:
		room = 0
		act += 1
		if has("kabibe"):
			rerolls += 1
	_plan_room(door["kind"], door["reward"], door["deity"], door.get("twist", ""))


static func _plan_room(kind: String, new_reward: String, deity: String, new_twist := "") -> void:
	room_kind = kind
	reward = new_reward
	reward_deity = deity
	twist = new_twist


static func ginto_gain(amount: int) -> int:
	var mult := 1.0
	if has("salakot"):
		mult += 0.6
	if omen == "pula":
		mult += 0.5
	if omen == "kaguluhan":
		mult *= 2.0
	return int(round(amount * mult))


## Diwa (saved currency) earned by this run: 5 for trying, plus kills, rooms,
## bosses and a win, raised by Lagim heat and the Pagpapala upgrade (Meta3D).
static func diwa_earned() -> int:
	var base := 5 + int(kills / 12) + rooms_cleared * 2 + bosses * 12 + (25 if won else 0)
	return int(round(base * Meta3D.diwa_mult()))
