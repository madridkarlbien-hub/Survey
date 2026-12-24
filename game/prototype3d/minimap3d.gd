# Author: Karl Bien Madrid
class_name Minimap3D
## A small round map for the HUD corner, in the lacquer-and-gold style: the
## clearing, its walls, water and trail, the jars, shrine and chest still to
## find, foes (gold = elite, big skull = boss), the doors, and the hero.

const GOLD := Color(0.86, 0.68, 0.36)
const INK := Color(0.06, 0.04, 0.08, 0.82)


static func draw(canvas: CanvasItem, room: Node, center: Vector2, radius: float, time: float) -> void:
	var world: Arena3D = room.get("world")
	if world == null:
		return
	var s := (radius - 5.0) / (world.ARENA_RADIUS + 0.5)
	canvas.draw_circle(center, radius + 3.0, Color(0, 0, 0, 0.35))
	canvas.draw_circle(center, radius, INK)
	canvas.draw_circle(center, (world.ARENA_RADIUS) * s, Color(0.12, 0.2, 0.14, 0.55))
	var to_map := func(p: Vector3) -> Vector2:
		var v := Vector2(p.x, p.z) * s
		if v.length() > radius - 3.0:
			v = v.normalized() * (radius - 3.0)
		return center + v
	# The trail and the water.
	if world.path_line.size() > 1:
		var line := PackedVector2Array()
		for q in world.path_line:
			line.append(to_map.call(Vector3(q.x, 0, q.y)))
		canvas.draw_polyline(line, Color(0.55, 0.42, 0.28, 0.55), maxf(1.5, 2.4 * s))
	if world.stream_line.size() > 1:
		var line := PackedVector2Array()
		for q in world.stream_line:
			line.append(to_map.call(Vector3(q.x, 0, q.y)))
		canvas.draw_polyline(line, Color(0.3, 0.55, 0.75, 0.9), maxf(2.0, Arena3D.STREAM_HALF * 2.0 * s))
	for pool in world.pools:
		canvas.draw_circle(to_map.call(pool[0]), pool[1] * s, Color(0.3, 0.5, 0.6, 0.85))
	canvas.draw_arc(to_map.call(world.circle_center), world.circle_radius * s, 0, TAU, 20, Color(GOLD, 0.45), 1.0)
	# Walls and obstacles.
	for w in world.walls:
		if w[3] != 0.0:
			continue
		canvas.draw_line(to_map.call(w[0]), to_map.call(w[1]), Color(0.75, 0.72, 0.68, 0.9), maxf(1.5, w[2] * 2.0 * s))
	for o in world.obstacles:
		if world.pools.has(o):
			continue
		canvas.draw_circle(to_map.call(o[0]), maxf(1.2, o[1] * s), Color(0.6, 0.58, 0.55, 0.7))
	# Things still to find.
	if world.points:
		for item: Dictionary in world.points.markers():
			var p: Vector2 = to_map.call(item["at"])
			match item["kind"]:
				"jar":
					canvas.draw_rect(Rect2(p - Vector2(1.6, 1.6), Vector2(3.2, 3.2)), Color(0.85, 0.5, 0.3))
				"shrine":
					var pulse := 0.7 + 0.3 * sin(time * 4.0)
					_diamond(canvas, p, 4.5, Color(0.55, 0.95, 1.0, pulse))
				"chest":
					var pulse := 0.7 + 0.3 * sin(time * 5.0)
					canvas.draw_rect(Rect2(p - Vector2(3.5, 2.5), Vector2(7, 5)), Color(1.0, 0.82, 0.3, pulse))
					canvas.draw_rect(Rect2(p - Vector2(3.5, 2.5), Vector2(7, 5)), Color(0.3, 0.18, 0.08), false, 1.0)
	# Foes.
	for e: Corrupted3D in room.get("enemies"):
		if not is_instance_valid(e) or e.dead:
			continue
		var p: Vector2 = to_map.call(e.global_position)
		if e.boss:
			canvas.draw_circle(p, 6.0, Color(0.9, 0.15, 0.2))
			Icons.medallion(canvas, "skull", p, 5.0, Color(1.0, 0.35, 0.35))
		elif e.elite:
			canvas.draw_circle(p, 2.6, Color(1.0, 0.8, 0.3))
		else:
			canvas.draw_circle(p, 1.6, Color(0.95, 0.25, 0.3))
	# Doors.
	if room.get("state") == "doors":
		for d in room.get("doors"):
			var p: Vector2 = to_map.call(d[1])
			var color: Color = room.door_color(d[0])
			canvas.draw_circle(p, 6.0 + sin(time * 5.0) * 1.0, Color(color, 0.3))
			_diamond(canvas, p, 4.5, color)
	# The hero, as an arrowhead.
	var hero: Node3D = room.get("hero")
	if hero:
		var p: Vector2 = to_map.call(hero.global_position)
		var model: Node3D = hero.get("model")
		var yaw := model.rotation.y if model else PI
		var fwd := Vector2(sin(yaw), cos(yaw))
		var side := Vector2(-fwd.y, fwd.x)
		canvas.draw_colored_polygon(PackedVector2Array([p + fwd * 6.0, p - fwd * 4.0 + side * 4.0, p - fwd * 2.0, p - fwd * 4.0 - side * 4.0]), Color(1.0, 0.95, 0.75))
	canvas.draw_arc(center, radius, 0, TAU, 48, GOLD, 2.0)
	canvas.draw_arc(center, radius - 3.0, 0, TAU, 48, Color(GOLD, 0.35), 1.0)
	# North marker.
	_diamond(canvas, center + Vector2(0, -radius), 4.0, GOLD)


static func _diamond(canvas: CanvasItem, p: Vector2, r: float, color: Color) -> void:
	canvas.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -r), p + Vector2(r, 0), p + Vector2(0, r), p + Vector2(-r, 0)]), color)
