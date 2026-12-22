# Author: Karl Bien Madrid
class_name UpgradeData
extends Resource
## One level-up choice: changes one of the hero's stats.
## With `multiply` on, the stat is scaled (amount 0.25 = +25%); otherwise
## `amount` is added (negative lowers it).

@export var display_name: String = ""
@export_multiline var description: String = ""
@export_enum("max_health", "move_speed", "pickup_radius", "attack_damage", "attack_radius", "attack_cooldown", "attack_knockback", "attack_count", "crit_chance", "armor", "dash_charges", "special_charge") var stat: String = "attack_damage"
@export var amount: float = 0.0
@export var multiply: bool = false
## Icon name (see scenes/ui/icons.gd).
@export var icon: String = "plus"
## Only offered to heroes with one of these attack kinds (empty = everyone).
@export var for_attack_kinds: PackedStringArray = []
## Never offered once the stat reaches this (0 = no limit).
@export var stat_limit: float = 0.0


func fits(hero: CharacterData) -> bool:
	if not for_attack_kinds.is_empty() and not hero.attack_kind in for_attack_kinds:
		return false
	if stat_limit > 0.0 and float(hero.get(stat)) >= stat_limit:
		return false
	return true
