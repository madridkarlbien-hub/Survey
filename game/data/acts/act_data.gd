# Author: Karl Bien Madrid
class_name ActData
extends Resource
## One act of a run: a region with its own rooms, look and boss.

@export var display_name: String = ""
## A line shown when the act begins.
@export var intro: String = ""
@export var biome: BiomeData
@export var room_pool: Array[RoomData] = []
## Combat rooms before the boss.
@export var rooms_before_boss: int = 4
@export var boss_room: RoomData
## Enemy health is multiplied by this in the act (later acts are tougher).
@export var enemy_health_scale: float = 1.0
@export var enemy_damage_scale: float = 1.0
