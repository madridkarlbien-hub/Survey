# Author: Karl Bien Madrid
class_name CharacterData
extends Resource
## One playable folklore hero: art, stats, auto-attack and special ability.
## Make a new .tres file from this to add a hero. Level-up upgrades change
## these stats by name (see UpgradeData).

@export var display_name: String = ""
## A short epithet shown under the name, e.g. "Trickster of the Mountains".
@export var title: String = ""
@export_multiline var description: String = ""
@export var sprite: Texture2D
@export var sprite_height: float = 64.0
@export var sprite_faces_right: bool = true
## Theme color for menus and effects.
@export var color: Color = Color.WHITE
## Diwa needed to unlock at the hub (0 = free from the start).
@export var unlock_cost: int = 0

@export_group("Survival")
@export var max_health: int = 100
@export var move_speed: float = 220.0
## How close XP orbs must be before they fly to you.
@export var pickup_radius: float = 80.0
## Share of damage ignored (0.2 = 20% less damage taken).
@export_range(0.0, 0.8) var armor: float = 0.0
@export var dash_charges: int = 1
## Seconds for one dash charge to come back.
@export var dash_cooldown: float = 0.9

@export_group("Attack")
## pulse: ring around you. lob: fire bombs that explode. bite: quick cone in
## front. orbit: blades circling you. beam: piercing line. petal: homing shots.
## turret: plant mounds that shoot. wave: pushing cone of water.
@export_enum("pulse", "lob", "bite", "orbit", "beam", "petal", "turret", "wave") var attack_kind: String = "pulse"
@export var attack_damage: float = 10.0
## Size of the attack: ring radius, explosion size, reach, beam length...
@export var attack_radius: float = 110.0
## Seconds between attacks (for orbit: how often a blade can hit the same enemy).
@export var attack_cooldown: float = 1.5
## How hard enemies are pushed away when hit.
@export var attack_knockback: float = 250.0
## Projectiles, bombs, blades or turrets per attack.
@export var attack_count: int = 1
## Speed of projectiles (petals, bombs).
@export var attack_speed: float = 420.0
## Chance (0-1) for a hit to deal double damage.
@export_range(0.0, 1.0) var crit_chance: float = 0.0

@export_group("Special")
@export_enum("stampede", "fire_rain", "frenzy", "blood_moon", "wail", "bloom", "quake", "tidal") var special_kind: String = "stampede"
@export var special_name: String = ""
@export_multiline var special_description: String = ""
## Damage you must deal to fill the special meter.
@export var special_charge: float = 350.0

@export_group("Placeholder art")
## Body color when there is no sprite.
@export var placeholder_color: Color = Color.WHITE
