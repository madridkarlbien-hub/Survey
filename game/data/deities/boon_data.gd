# Author: Karl Bien Madrid
class_name BoonData
extends Resource
## A blessing from a deity. `effect` picks what it does (the code for each effect
## lives in Shockwave, Enemy and Player); `power`, `duration` and `count` tune it.
## Boons stack: every boon you own is active at once.

@export var display_name: String = ""
@export_multiline var description: String = ""
@export_enum("sunfire_stomp", "warriors_fury", "blazing_trail", "moonlit_stomp", "lunar_veil", "crescent_echo", "tidal_stomp", "undertow", "riptide", "stormcall_stomp", "gale_step", "cleansing_rain", "firestorm", "moon_tide", "night_heat", "tempest") var effect: String = "sunfire_stomp"
## The main strength: damage per second, slow amount, pull force, heal amount...
@export var power: float = 0.0
## Seconds an effect lasts (burn, slow, fire patches).
@export var duration: float = 0.0
## A count: lightning jumps, kills per heal.
@export var count: int = 0
## The deity who gives this boon (for duo boons: both, e.g. "Apolaki+Mayari").
@export var deity_name: String = ""
## Icon name (see scenes/ui/icons.gd).
@export var icon: String = "star"
## Duo boons only: you need a boon from each of these deities first.
@export var requires_deities: PackedStringArray = []
## 0 Common, 1 Rare, 2 Epic. Set on the copy that's offered, not in the file.
var rarity := 0

const RARITY_NAMES := ["Common", "Rare", "Epic"]
const RARITY_POWER := [1.0, 1.5, 2.0]
const RARITY_COLORS := [Color(1, 1, 1), Color(0.5, 0.8, 1.0), Color(0.85, 0.5, 1.0)]


## A copy of this boon at a rarity, with its power scaled up.
func with_rarity(level: int) -> BoonData:
	var copy: BoonData = duplicate()
	copy.rarity = level
	copy.power = power * RARITY_POWER[level]
	if effect == "moonlit_stomp":
		copy.power = minf(copy.power, 0.65)
	if level > 0:
		copy.display_name = "%s (%s)" % [display_name, RARITY_NAMES[level]]
	return copy


func is_duo() -> bool:
	return not requires_deities.is_empty()
