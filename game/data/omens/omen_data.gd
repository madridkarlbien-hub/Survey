# Author: Karl Bien Madrid
class_name OmenData
extends Resource
## A twist on one whole run, revealed when it starts (like an event modifier).

@export var display_name: String = ""
@export_multiline var description: String = ""
@export var color: Color = Color(1, 0.85, 0.45)
## +0.2 = enemies have 20% more health.
@export var enemy_health_pct: float = 0.0
@export var enemy_speed_pct: float = 0.0
@export var enemy_count_pct: float = 0.0
@export var ginto_pct: float = 0.0
## Share added to the chance of elite and mystery doors.
@export var elite_chance: float = 0.0
@export var event_chance: float = 0.0
## 0.3 = shop prices 30% lower.
@export var shop_discount: float = 0.0
## Share of all healing (0.5 = half; 1.0 = normal).
@export var healing_scale: float = 1.0
@export var xp_pct: float = 0.0
