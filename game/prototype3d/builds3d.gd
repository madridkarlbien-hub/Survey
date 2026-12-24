# Author: Karl Bien Madrid
class_name Builds3D
## Level-up cards for the 3D run: rolls each card's rarity (Common / Rare /
## Epic), writes short card text with the real numbers, shows evolution hints
## ("Evolves with Liksi"), and the gold evolution card itself.

## Rarity of each card on the menu that is open now: id -> 0 / 1 / 2.
static var offered := {}


## How many cards a level-up shows.
static func choice_count() -> int:
	return (4 if Run3D.has("balintataw") or Run3D.omen == "tadhana" else 3) + Meta3D.bonus_int("choice")


## Card dictionaries for CardMenu3D, with a fresh rarity roll for each.
static func level_cards(ids: Array) -> Array:
	offered = {}
	var rolls: Array = []
	for id in ids:
		# Capped blessings (Dami: whole projectiles) are always Common.
		var can_roll: bool = id in Data3D.WEAPONS or (id in Data3D.PASSIVES and not Data3D.PASSIVES[id].has("max"))
		rolls.append(Run3D.roll_rarity() if can_roll else 0)
	# Laso ng Diwata: at least one Rare-or-better card.
	if Run3D.has("diwata") and not rolls.is_empty() and rolls.max() == 0:
		for i in ids.size():
			if ids[i] in Data3D.WEAPONS or (ids[i] in Data3D.PASSIVES and not Data3D.PASSIVES[ids[i]].has("max")):
				rolls[i] = 1
				break
	var cards: Array = []
	for i in ids.size():
		var id: String = ids[i]
		offered[id] = rolls[i]
		cards.append(card(id, rolls[i]))
	return cards


static func card(id: String, rarity: int) -> Dictionary:
	var r: Dictionary = Data3D.RARITIES[rarity]
	var rare_tag: String = "" if rarity == 0 else r["name"] + "  "
	if id.begins_with("evo:"):
		var wid := id.substr(4)
		var e: Dictionary = Data3D.EVOLUTIONS[wid]
		return {"id": id, "title": e["name"], "tag": "Evolution!  " + Data3D.WEAPONS[wid]["name"],
			"body": e["blurb"], "icon": e["icon"], "color": e["color"], "tier": 3, "frame": Color(1.0, 0.82, 0.3)}
	var l := Run3D.lvl(id)
	if id in Data3D.WEAPONS:
		var w: Dictionary = Data3D.WEAPONS[id]
		var body: String = w["blurb"] if l == 0 else w["per_level"]
		if rarity > 0:
			body += "\n+%d%% damage" % int(round(float(r["weapon"]) * 100.0))
		body += "\n" + evolve_hint(id)
		return {"id": id, "title": w["name"], "tag": rare_tag + ("New weapon" if l == 0 else "Lv %d > %d" % [l, l + 1]),
			"body": body, "icon": w["icon"], "color": w["color"], "tier": rarity, "frame": r["frame"] if rarity > 0 else Color(0, 0, 0, 0)}
	if id in Data3D.PASSIVES:
		var p: Dictionary = Data3D.PASSIVES[id]
		var body := passive_text(id, 1.0 + float(r["passive"]))
		for wid in Run3D.weapons:
			if Data3D.EVOLUTIONS.has(wid) and Data3D.EVOLUTIONS[wid]["with"] == id and not Run3D.evolved.has(wid):
				body += "\nEvolves %s at Lv 5" % Data3D.WEAPONS[wid]["name"]
				break
		return {"id": id, "title": p["name"], "tag": rare_tag + "Blessing  Lv %d > %d" % [l, l + 1],
			"body": body, "icon": p["icon"], "color": p["color"], "tier": rarity, "frame": r["frame"] if rarity > 0 else Color(0, 0, 0, 0)}
	return {"id": id, "title": "Tinola", "tag": "Everything is maxed", "body": "Heal 30% of your HP.", "icon": "heart", "color": Color(1.0, 0.4, 0.45)}


## "Evolves with Liksi" (or the evolved name once done).
static func evolve_hint(weapon: String) -> String:
	if not Data3D.EVOLUTIONS.has(weapon):
		return ""
	if Run3D.evolved.has(weapon):
		return "Evolved: " + Data3D.EVOLUTIONS[weapon]["name"]
	return "Evolves with " + Data3D.PASSIVES[Data3D.EVOLUTIONS[weapon]["with"]]["name"]


## A blessing's card line, e.g. "+15% damage" (x mult for Rare / Epic).
static func passive_text(id: String, mult: float) -> String:
	var p: Dictionary = Data3D.PASSIVES[id]
	var v: float = float(p["step"]) * mult
	var shown := str(int(round(v))) if absf(v - round(v)) < 0.05 else "%.1f" % v
	return String(p["fmt"]) % shown


## Take a card from the open level-up menu, at the rarity it showed.
static func take(id: String) -> void:
	Run3D.take_level_choice(id, int(offered.get(id, 0)))
	offered = {}
