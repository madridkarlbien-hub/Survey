# Author: Karl Bien Madrid
class_name RelicData
extends Resource
## An anting-anting (amulet): a lasting item for the rest of the run. Found in
## elite rooms, bought at the sari-sari store, or won in events. A legendary
## one appears by itself when you own every relic in its `recipe`.

enum Rarity { COMMON, RARE, LEGENDARY }

@export var display_name: String = ""
@export_multiline var description: String = ""
@export var rarity: Rarity = Rarity.COMMON
@export var color: Color = Color(1, 0.85, 0.45)
## Icon name (see scenes/ui/icons.gd).
@export var icon: String = "gem"
## Legendary only: these relics (RelicData) combine into this one. Plain
## Resource because a list of its own type would keep the script alive forever.
@export var recipe: Array[Resource] = []

@export_group("Stat bonuses")
## +0.2 = 20% more attack damage.
@export var damage_pct: float = 0.0
@export var max_health: int = 0
@export var move_speed: float = 0.0
@export var dash_charges: int = 0
@export var crit_chance: float = 0.0
@export var armor: float = 0.0
@export var pickup_radius: float = 0.0
## +0.25 = the special fills 25% faster.
@export var special_pct: float = 0.0
@export var attack_count: int = 0
## +0.25 = 25% more XP.
@export var xp_pct: float = 0.0
## +0.5 = 50% more ginto.
@export var ginto_pct: float = 0.0

@export_group("Special effect")
## shield: block the first hit in each room. revive: come back once with half
## health. thorns: enemies touching you take `power` damage. explode: defeated
## enemies burst for `power` damage. burn: every hit burns `power` per second.
## heal_on_kill: heal 1 HP every `power` kills. elite_damage: +`power` (share)
## damage to elites and bosses. dash_strike: dashing through enemies hits them
## for `power`.
@export_enum("none", "shield", "revive", "thorns", "explode", "burn", "heal_on_kill", "elite_damage", "dash_strike") var effect: String = "none"
@export var power: float = 0.0


func rarity_name() -> String:
	return ["Common", "Rare", "Legendary"][rarity]
