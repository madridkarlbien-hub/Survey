# Author: Karl Bien Madrid
class_name HubBadge3D
extends Control
## The Diwa medallion in the hub's corner: a soft violet spirit-flame that
## breathes, drawn with the game's icon style.

var _time := 0.0


func _ready() -> void:
	custom_minimum_size = Vector2(52, 52)
	size = custom_minimum_size
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	Icons.medallion(self, "crystal", Vector2(26, 26), 24.0, Color(0.78, 0.7, 1.0), 0.7 + 0.3 * sin(_time * 2.0))
