# Author: Karl Bien Madrid
class_name HeroAltar
extends StaticBody2D
## The Altar of Heroes in the hub: a stone pedestal showing the hero you'll play.

const RADIUS := 34.0


func _ready() -> void:
	var shape := CircleShape2D.new()
	shape.radius = RADIUS
	var collision := CollisionShape2D.new()
	collision.shape = shape
	add_child(collision)
	refresh()


## Show the currently picked hero on the pedestal.
func refresh() -> void:
	var hero := SaveData.selected_character()
	var statue: Sprite2D = get_node_or_null("Statue")
	if statue == null:
		statue = Sprite2D.new()
		statue.name = "Statue"
		add_child(statue)
	statue.texture = hero.sprite
	statue.scale = Vector2.ONE * (70.0 / hero.sprite.get_height())
	statue.position = Vector2(0, -52)
	statue.modulate = Color(0.85, 0.85, 1.0)


func _draw() -> void:
	draw_set_transform(Vector2(8, 10), 0.0, Vector2(1, 0.5))
	draw_circle(Vector2.ZERO, RADIUS + 8.0, Color(0, 0, 0, 0.35))
	draw_set_transform(Vector2.ZERO)
	# A round stone altar ringed with gold, with three steps.
	for k in 3:
		var r := RADIUS + 14.0 - k * 7.0
		draw_set_transform(Vector2(0, -k * 5.0), 0.0, Vector2(1, 0.6))
		draw_circle(Vector2.ZERO, r + 2.0, Color(0.05, 0.03, 0.08))
		draw_circle(Vector2.ZERO, r, Color(0.36, 0.33, 0.48).lightened(k * 0.1))
		draw_arc(Vector2.ZERO, r, 0.0, TAU, 40, Color(1, 0.85, 0.45, 0.5 + k * 0.2), 2.0)
	draw_set_transform(Vector2.ZERO)
