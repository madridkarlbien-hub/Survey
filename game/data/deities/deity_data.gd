# Author: Karl Bien Madrid
class_name DeityData
extends Resource
## A Filipino deity who offers boons. Boon doors and the boon menu use the color.

@export var display_name: String = ""
@export var domain: String = ""
@export var color: Color = Color.WHITE
## The deity's sigil (see scenes/ui/icons.gd).
@export var icon: String = "star"
@export var boons: Array[BoonData] = []
## Things the deity says in the hub when you walk up to them.
@export var lines: PackedStringArray = []
