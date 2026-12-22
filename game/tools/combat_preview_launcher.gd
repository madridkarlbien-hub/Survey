# Author: Karl Bien Madrid
extends SceneTree
## Starts tools/combat_preview.gd one frame late (autoloads must exist first).


func _initialize() -> void:
	_start.call_deferred()


func _start() -> void:
	root.add_child(load("res://tools/combat_preview.gd").new())
