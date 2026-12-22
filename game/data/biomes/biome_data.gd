# Author: Karl Bien Madrid
class_name BiomeData
extends Resource
## The look of one region of the run: ground, plants, obstacles and night light.

@export var display_name: String = ""
@export var floor_color: Color = Color("2b3a26")
@export var floor_dark: Color = Color("1f2b1b")
@export var floor_light: Color = Color("3a4c30")
@export var grass_color: Color = Color("4f6b3a")
@export var detail_colors: PackedColorArray = [Color("d9c36a"), Color("c96a8a")]
@export var wall_color: Color = Color("16210f")
## tree: trunks with leafy canopies. rock: boulders. pool: shallow water (no collision).
@export_enum("tree", "rock", "pool") var obstacle_kind: String = "tree"
@export var obstacle_color: Color = Color("4a3524")
@export var canopy_color: Color = Color("203a1c")
## The night's tint over everything (lighter = brighter).
@export var ambient: Color = Color(0.62, 0.66, 0.85)
## Fireflies, embers or motes drifting in the air.
@export var mote_color: Color = Color(0.85, 1.0, 0.5)
