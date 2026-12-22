# Author: Karl Bien Madrid
class_name RewardData
extends Resource
## A room reward. Shown on a door; granted when the next room is cleared.

enum Kind {
	UPGRADE, ## A free pick from the upgrade menu.
	HEAL, ## Restore `amount` HP.
	BONUS_XP, ## Gain `amount` XP.
	BOON, ## Choose a boon from `deity`.
	GINTO, ## Gain `amount` ginto.
	RELIC, ## An elite room; choose 1 of 3 anting-anting when cleared.
	SHOP, ## The sari-sari store: spend ginto (no fight).
	SPRING, ## A spring to rest at (no fight).
	EVENT, ## A mystery event with choices (no fight).
}

@export var display_name: String = ""
@export_multiline var description: String = ""
@export var kind: Kind = Kind.UPGRADE
@export var amount: float = 0.0
## Only for BOON rewards.
@export var deity: DeityData
## Door color until real door art exists.
@export var color: Color = Color.WHITE
## Icon shown on the door (see scenes/ui/icons.gd).
@export var icon: String = "star"


## True for rooms with no fight (shop, spring, event).
func is_peaceful() -> bool:
	return kind in [Kind.SHOP, Kind.SPRING, Kind.EVENT]
