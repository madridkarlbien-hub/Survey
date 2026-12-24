# Author: Karl Bien Madrid
class_name Icons
## Hand-made vector icons for boons, anting-anting, upgrades, doors and deities,
## all drawn in one style: a dark medallion with a ring in the accent color,
## and a solid shape with a pale highlight. No image files needed.
## Use: Icons.medallion(canvas_item, "sun", center, radius, color)

const INK := Color(0.07, 0.05, 0.09)
const HIGHLIGHT := Color(1, 0.96, 0.85)


## A round medallion with the icon inside.
static func medallion(canvas: CanvasItem, icon: String, center: Vector2, radius: float, color: Color, glow := 0.0) -> void:
	if glow > 0.0:
		canvas.draw_circle(center, radius * 1.35, Color(color, 0.18 * glow))
	canvas.draw_circle(center, radius, INK)
	canvas.draw_circle(center, radius * 0.86, Color(color.darkened(0.7), 0.95))
	canvas.draw_arc(center, radius, 0.0, TAU, 48, color, maxf(2.0, radius * 0.08))
	canvas.draw_arc(center, radius * 0.8, 0.0, TAU, 48, Color(color, 0.35), 1.5)
	draw(canvas, icon, center, radius * 0.62, color)


## Just the icon shape, fitted inside a circle of `size` radius.
static func draw(canvas: CanvasItem, icon: String, c: Vector2, s: float, color: Color) -> void:
	var light := color.lerp(HIGHLIGHT, 0.55)
	var back := Color(color.darkened(0.7), 1.0)
	match icon:
		"sun":
			for i in 8:
				var a := TAU * i / 8.0
				canvas.draw_colored_polygon(PackedVector2Array([c + _p(a - 0.18, s * 0.5), c + _p(a, s), c + _p(a + 0.18, s * 0.5)]), color)
			canvas.draw_circle(c, s * 0.48, color)
			canvas.draw_circle(c + Vector2(-s * 0.12, -s * 0.12), s * 0.2, light)
		"eclipse":
			canvas.draw_circle(c, s * 0.9, Color(color, 0.4))
			canvas.draw_circle(c, s * 0.7, color)
			canvas.draw_circle(c + Vector2(s * 0.28, -s * 0.1), s * 0.62, INK)
		"moon":
			canvas.draw_circle(c, s * 0.85, color)
			canvas.draw_circle(c + Vector2(-s * 0.3, -s * 0.2), s * 0.18, light)
			canvas.draw_circle(c + Vector2(s * 0.38, -s * 0.18), s * 0.72, back)
		"tide":
			canvas.draw_circle(c + Vector2(0, -s * 0.35), s * 0.45, light)
			canvas.draw_circle(c + Vector2(s * 0.2, -s * 0.45), s * 0.38, back)
			_wave_line(canvas, c + Vector2(0, s * 0.35), s, color, s * 0.18)
			_wave_line(canvas, c + Vector2(0, s * 0.7), s * 0.8, Color(color, 0.7), s * 0.12)
		"wave":
			_wave_line(canvas, c + Vector2(0, -s * 0.35), s, light, s * 0.16)
			_wave_line(canvas, c + Vector2(0, s * 0.05), s, color, s * 0.2)
			_wave_line(canvas, c + Vector2(0, s * 0.45), s * 0.85, Color(color, 0.75), s * 0.16)
		"splash":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s, s * 0.6), c + Vector2(-s * 0.3, -s * 0.2), c + Vector2(0, s * 0.2),
					c + Vector2(s * 0.35, -s * 0.5), c + Vector2(s, s * 0.6)]), color)
			for k in 3:
				canvas.draw_circle(c + Vector2(-s * 0.5 + k * s * 0.5, -s * 0.75 + (k % 2) * s * 0.2), s * 0.12, light)
		"whirl":
			_spiral(canvas, c, s * 0.9, color, s * 0.16, 2.6)
			canvas.draw_circle(c, s * 0.14, light)
		"spiral":
			_spiral(canvas, c, s * 0.9, color, s * 0.14, 2.0)
			_spiral(canvas, c, s * 0.5, light, s * 0.08, 1.2)
		"bolt":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.15, -s), c + Vector2(-s * 0.55, s * 0.12), c + Vector2(-s * 0.05, s * 0.12),
					c + Vector2(-s * 0.25, s), c + Vector2(s * 0.55, -s * 0.18), c + Vector2(s * 0.05, -s * 0.18)]), color)
			canvas.draw_line(c + Vector2(s * 0.05, -s * 0.7), c + Vector2(-s * 0.3, 0), light, s * 0.08)
		"storm":
			_cloud(canvas, c + Vector2(0, -s * 0.3), s * 0.75, color.darkened(0.15))
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.1, -s * 0.05), c + Vector2(-s * 0.3, s * 0.45), c + Vector2(0, s * 0.45),
					c + Vector2(-s * 0.15, s), c + Vector2(s * 0.35, s * 0.3), c + Vector2(s * 0.05, s * 0.3)]), light)
		"cyclone":
			for k in 5:
				var y := -s * 0.75 + k * s * 0.38
				var half := s * (0.9 - k * 0.17)
				var shift := sin(k * 1.3) * s * 0.15
				canvas.draw_line(c + Vector2(-half + shift, y), c + Vector2(half + shift, y), color if k % 2 == 0 else light, s * 0.2)
		"flame":
			canvas.draw_colored_polygon(_flame(c, s), color)
			canvas.draw_colored_polygon(_flame(c + Vector2(0, s * 0.35), s * 0.5), light)
		"footprint":
			canvas.draw_set_transform(c + Vector2(-s * 0.35, s * 0.15), -0.3, Vector2(0.55, 1.0))
			canvas.draw_circle(Vector2.ZERO, s * 0.45, color)
			canvas.draw_set_transform(c + Vector2(s * 0.35, -s * 0.3), 0.2, Vector2(0.55, 1.0))
			canvas.draw_circle(Vector2.ZERO, s * 0.45, light)
			canvas.draw_set_transform(Vector2.ZERO)
		"wind":
			for k in 3:
				var y := c.y + (k - 1) * s * 0.55
				var pts := PackedVector2Array()
				for i in 13:
					var t := i / 12.0
					pts.append(Vector2(c.x - s + t * s * 1.7, y + sin(t * PI * 1.5) * s * 0.12))
				canvas.draw_polyline(pts, color if k != 1 else light, s * 0.13)
				canvas.draw_arc(Vector2(c.x + s * 0.7, y - s * 0.12), s * 0.15, -PI * 0.5, PI * 0.9, 8, color if k != 1 else light, s * 0.11)
		"drop":
			canvas.draw_colored_polygon(_drop(c, s), color)
			canvas.draw_circle(c + Vector2(-s * 0.22, s * 0.2), s * 0.14, light)
		"heart":
			canvas.draw_circle(c + Vector2(-s * 0.42, -s * 0.2), s * 0.46, color)
			canvas.draw_circle(c + Vector2(s * 0.42, -s * 0.2), s * 0.46, color)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.86, -s * 0.05), c + Vector2(s * 0.86, -s * 0.05), c + Vector2(0, s * 0.9)]), color)
			canvas.draw_circle(c + Vector2(-s * 0.5, -s * 0.35), s * 0.14, light)
		"shield":
			canvas.draw_colored_polygon(_shield(c, s), color)
			canvas.draw_colored_polygon(_shield(c + Vector2(0, -s * 0.05), s * 0.55), Color(light, 0.8))
		"shell":
			canvas.draw_circle(c, s * 0.88, color)
			for i in 6:
				canvas.draw_line(c, c + _p(TAU * i / 6.0 + 0.5, s * 0.88), INK, s * 0.08)
			canvas.draw_circle(c, s * 0.35, light)
			canvas.draw_arc(c, s * 0.35, 0.0, TAU, 6, INK, s * 0.08)
		"sword":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.12, s * 0.35), c + Vector2(-s * 0.12, -s * 0.7), c + Vector2(0, -s),
					c + Vector2(s * 0.12, -s * 0.7), c + Vector2(s * 0.12, s * 0.35)]), light)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.5, s * 0.3), Vector2(s, s * 0.16)), color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.09, s * 0.45), Vector2(s * 0.18, s * 0.45)), color.darkened(0.2))
			canvas.draw_circle(c + Vector2(0, s * 0.95), s * 0.12, color)
		"fang":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.75, -s * 0.6), c + Vector2(-s * 0.05, -s * 0.6), c + Vector2(-s * 0.42, s * 0.85)]), light)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.05, -s * 0.6), c + Vector2(s * 0.75, -s * 0.6), c + Vector2(s * 0.42, s * 0.55)]), color)
			canvas.draw_line(c + Vector2(-s * 0.9, -s * 0.65), c + Vector2(s * 0.9, -s * 0.65), color, s * 0.14)
		"bell":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.75, s * 0.5), c + Vector2(-s * 0.5, -s * 0.2), c + Vector2(-s * 0.35, -s * 0.65),
					c + Vector2(s * 0.35, -s * 0.65), c + Vector2(s * 0.5, -s * 0.2), c + Vector2(s * 0.75, s * 0.5)]), color)
			canvas.draw_circle(c + Vector2(0, s * 0.68), s * 0.18, light)
			canvas.draw_arc(c + Vector2(0, -s * 0.75), s * 0.16, PI, TAU, 8, color, s * 0.1)
		"coin":
			canvas.draw_circle(c, s * 0.9, color)
			canvas.draw_circle(c, s * 0.68, color.lightened(0.15))
			canvas.draw_rect(Rect2(c - Vector2.ONE * s * 0.2, Vector2.ONE * s * 0.4), INK)
			canvas.draw_arc(c + Vector2(-s * 0.1, -s * 0.1), s * 0.55, PI * 1.1, PI * 1.5, 8, light, s * 0.1)
		"pearl":
			canvas.draw_circle(c, s * 0.75, color)
			canvas.draw_circle(c + Vector2(-s * 0.25, -s * 0.25), s * 0.25, light)
			canvas.draw_arc(c, s * 0.9, PI * 0.2, PI * 0.8, 12, Color(light, 0.6), s * 0.08)
		"egg":
			canvas.draw_set_transform(c + Vector2(0, s * 0.05), 0.0, Vector2(0.75, 1.0))
			canvas.draw_circle(Vector2.ZERO, s * 0.9, color)
			canvas.draw_set_transform(Vector2.ZERO)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.5, -s * 0.05), c + Vector2(-s * 0.25, -s * 0.25), c + Vector2(0, -s * 0.05),
					c + Vector2(s * 0.25, -s * 0.3), c + Vector2(s * 0.55, -s * 0.05), c + Vector2(s * 0.5, s * 0.05), c + Vector2(-s * 0.5, s * 0.05)]), Color(light, 0.9))
		"horn":
			# A carabao horn: a thick curve that tapers to a point.
			var pts := PackedVector2Array()
			var pivot := c + Vector2(s * 0.35, s * 0.45)
			for i in 13:
				var t := i / 12.0
				pts.append(pivot + _p(PI * 0.95 + t * PI * 0.75, s * 1.05))
			for i in range(12, -1, -1):
				var t := i / 12.0
				pts.append(pivot + _p(PI * 0.95 + t * PI * 0.75, s * (1.05 - 0.45 * (1.0 - t))))
			canvas.draw_colored_polygon(pts, color)
			canvas.draw_line(pivot + _p(PI * 1.05, s * 0.85), pivot + _p(PI * 1.3, s * 0.9), light, s * 0.1)
		"tree":
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.15, 0), Vector2(s * 0.3, s * 0.9)), color.darkened(0.3))
			canvas.draw_circle(c + Vector2(0, -s * 0.25), s * 0.6, color)
			canvas.draw_circle(c + Vector2(-s * 0.45, -s * 0.05), s * 0.38, color)
			canvas.draw_circle(c + Vector2(s * 0.45, -s * 0.05), s * 0.38, color)
			canvas.draw_circle(c + Vector2(-s * 0.15, -s * 0.45), s * 0.2, light)
		"boat":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.95, 0), c + Vector2(s * 0.95, 0), c + Vector2(s * 0.6, s * 0.5), c + Vector2(-s * 0.6, s * 0.5)]), color)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.45, -s * 0.05), c + Vector2(0, -s * 0.85), c + Vector2(s * 0.45, -s * 0.05)]), light)
		"star":
			canvas.draw_colored_polygon(_star(c, s, s * 0.42, 5), color)
			canvas.draw_colored_polygon(_star(c, s * 0.45, s * 0.2, 5), light)
		"gem":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s * 0.75, -s * 0.2), c + Vector2(0, s), c + Vector2(-s * 0.75, -s * 0.2)]), color)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s), c + Vector2(s * 0.3, -s * 0.2), c + Vector2(0, s * 0.3), c + Vector2(-s * 0.3, -s * 0.2)]), light)
		"plus":
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.2, -s * 0.85), Vector2(s * 0.4, s * 1.7)), color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.85, -s * 0.2), Vector2(s * 1.7, s * 0.4)), color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.1, -s * 0.75), Vector2(s * 0.12, s * 0.5)), light)
		"expand":
			for i in 4:
				var a := TAU * i / 4.0 + PI / 4.0
				var tip := c + _p(a, s)
				canvas.draw_colored_polygon(PackedVector2Array([tip, tip + _p(a + 2.6, s * 0.45), tip + _p(a - 2.6, s * 0.45)]), color)
				canvas.draw_line(c + _p(a, s * 0.2), c + _p(a, s * 0.7), color, s * 0.14)
			canvas.draw_circle(c, s * 0.18, light)
		"hourglass":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.6, -s * 0.8), c + Vector2(s * 0.6, -s * 0.8), c, ]), color)
			canvas.draw_colored_polygon(PackedVector2Array([c, c + Vector2(s * 0.6, s * 0.8), c + Vector2(-s * 0.6, s * 0.8)]), light)
			canvas.draw_line(c + Vector2(-s * 0.75, -s * 0.85), c + Vector2(s * 0.75, -s * 0.85), color, s * 0.14)
			canvas.draw_line(c + Vector2(-s * 0.75, s * 0.85), c + Vector2(s * 0.75, s * 0.85), color, s * 0.14)
		"hammer":
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.1, -s * 0.3), Vector2(s * 0.2, s * 1.2)), color.darkened(0.3))
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.7, -s * 0.8), Vector2(s * 1.4, s * 0.6)), color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.6, -s * 0.72), Vector2(s * 0.5, s * 0.15)), light)
		"magnet":
			canvas.draw_arc(c + Vector2(0, -s * 0.1), s * 0.6, 0.0, PI, 16, color, s * 0.38)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.79, -s * 0.85), Vector2(s * 0.38, s * 0.75)), color)
			canvas.draw_rect(Rect2(c + Vector2(s * 0.41, -s * 0.85), Vector2(s * 0.38, s * 0.75)), color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.79, -s * 0.85), Vector2(s * 0.38, s * 0.25)), light)
			canvas.draw_rect(Rect2(c + Vector2(s * 0.41, -s * 0.85), Vector2(s * 0.38, s * 0.25)), light)
		"wing":
			for k in 3:
				var pts := PackedVector2Array()
				for i in 9:
					var a := PI * 1.05 + i / 8.0 * PI * 0.7
					pts.append(c + Vector2(s * 0.6, s * 0.4) + _p(a, s * (1.2 - k * 0.3)))
				pts.append(c + Vector2(s * 0.6, s * 0.4))
				canvas.draw_colored_polygon(pts, color if k != 1 else light)
		"eye":
			var lid := PackedVector2Array()
			for i in 13:
				lid.append(c + Vector2(-s + i / 12.0 * s * 2.0, -sin(i / 12.0 * PI) * s * 0.6))
			for i in range(12, -1, -1):
				lid.append(c + Vector2(-s + i / 12.0 * s * 2.0, sin(i / 12.0 * PI) * s * 0.6))
			canvas.draw_colored_polygon(lid, light)
			canvas.draw_circle(c, s * 0.4, color)
			canvas.draw_circle(c, s * 0.16, INK)
		"crown":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.85, s * 0.6), c + Vector2(-s * 0.85, -s * 0.4), c + Vector2(-s * 0.42, s * 0.05),
					c + Vector2(0, -s * 0.75), c + Vector2(s * 0.42, s * 0.05), c + Vector2(s * 0.85, -s * 0.4), c + Vector2(s * 0.85, s * 0.6)]), color)
			for x in [-0.85, 0.0, 0.85]:
				canvas.draw_circle(c + Vector2(s * x, -s * (0.4 if absf(x) > 0.1 else 0.75)), s * 0.14, light)
		"bag":
			canvas.draw_circle(c + Vector2(0, s * 0.25), s * 0.68, color)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.3, -s * 0.35), c + Vector2(-s * 0.5, -s * 0.85), c + Vector2(s * 0.5, -s * 0.85), c + Vector2(s * 0.3, -s * 0.35)]), color.darkened(0.15))
			canvas.draw_line(c + Vector2(-s * 0.35, -s * 0.38), c + Vector2(s * 0.35, -s * 0.38), light, s * 0.12)
			canvas.draw_circle(c + Vector2(0, s * 0.3), s * 0.22, light)
		"question":
			canvas.draw_arc(c + Vector2(0, -s * 0.3), s * 0.42, PI * 1.05, PI * 2.4, 16, color, s * 0.2)
			canvas.draw_line(c + Vector2(s * 0.05, s * 0.05), c + Vector2(0, s * 0.35), color, s * 0.2)
			canvas.draw_circle(c + Vector2(0, s * 0.72), s * 0.13, light)
		"skull":
			canvas.draw_circle(c + Vector2(0, -s * 0.15), s * 0.75, color)
			canvas.draw_rect(Rect2(c + Vector2(-s * 0.4, s * 0.35), Vector2(s * 0.8, s * 0.45)), color)
			canvas.draw_circle(c + Vector2(-s * 0.28, -s * 0.1), s * 0.2, INK)
			canvas.draw_circle(c + Vector2(s * 0.28, -s * 0.1), s * 0.2, INK)
			for x in [-0.2, 0.0, 0.2]:
				canvas.draw_line(c + Vector2(s * x, s * 0.45), c + Vector2(s * x, s * 0.78), INK, s * 0.07)
		"crystal":
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.3, s * 0.85), c + Vector2(-s * 0.55, -s * 0.2), c + Vector2(-s * 0.15, -s * 0.9),
					c + Vector2(s * 0.3, -s * 0.5), c + Vector2(s * 0.4, s * 0.85)]), color)
			canvas.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.15, -s * 0.9), c + Vector2(0, s * 0.85), c + Vector2(-s * 0.3, s * 0.85), c + Vector2(-s * 0.55, -s * 0.2)]), light)
		"door":
			var arch := PackedVector2Array()
			for i in 13:
				arch.append(c + Vector2(0, -s * 0.2) + _p(PI + i / 12.0 * PI, s * 0.7))
			arch.append(c + Vector2(s * 0.7, s * 0.9))
			arch.append(c + Vector2(-s * 0.7, s * 0.9))
			canvas.draw_colored_polygon(arch, color)
		"flower":
			# Five round petals around a pale heart (Diwata).
			for i in 5:
				canvas.draw_circle(c + _p(TAU * i / 5.0 - PI / 2.0, s * 0.5), s * 0.36, color)
			canvas.draw_circle(c, s * 0.3, light)
			canvas.draw_circle(c + Vector2(-s * 0.08, -s * 0.08), s * 0.1, HIGHLIGHT)
		"claw":
			# Three tapered claw slashes, slanting down to the left (Aswang).
			for k in 3:
				var off := Vector2((k - 1) * s * 0.42, (k - 1) * -s * 0.08)
				var a := c + off + Vector2(s * 0.42, -s * 0.85)
				var b := c + off + Vector2(-s * 0.42, s * 0.85)
				var along := (b - a).normalized()
				var side := Vector2(-along.y, along.x)
				var left := PackedVector2Array()
				var right := PackedVector2Array()
				for i in 9:
					var t := i / 8.0
					var mid := a.lerp(b, t) + side * s * 0.18 * sin(t * PI)
					var w := s * (0.05 + 0.16 * sin(t * PI) * (1.0 - t * 0.4))
					left.append(mid + side * w)
					right.append(mid - side * w)
				right.reverse()
				left.append_array(right)
				canvas.draw_colored_polygon(left, light if k == 1 else color)
		_:
			canvas.draw_circle(c, s * 0.6, color)


static func _p(angle: float, length: float) -> Vector2:
	return Vector2(cos(angle), sin(angle)) * length


static func _flame(c: Vector2, s: float) -> PackedVector2Array:
	# A flame with a tall tip and two side tongues.
	var shape := [Vector2(0, -1), Vector2(0.22, -0.5), Vector2(0.45, -0.68), Vector2(0.42, -0.2), Vector2(0.62, 0.2),
			Vector2(0.48, 0.66), Vector2(0, 0.92), Vector2(-0.48, 0.66), Vector2(-0.62, 0.2), Vector2(-0.4, -0.12),
			Vector2(-0.5, -0.55), Vector2(-0.2, -0.38)]
	var pts := PackedVector2Array()
	for point in shape:
		pts.append(c + point * s)
	return pts


static func _drop(c: Vector2, s: float) -> PackedVector2Array:
	var pts := PackedVector2Array([c + Vector2(0, -s)])
	for i in 17:
		pts.append(c + Vector2(0, s * 0.3) + _p(-PI * 0.15 + i / 16.0 * PI * 1.3, s * 0.6))
	return pts


static func _shield(c: Vector2, s: float) -> PackedVector2Array:
	var pts := PackedVector2Array([c + Vector2(-s * 0.8, -s * 0.75), c + Vector2(0, -s * 0.95), c + Vector2(s * 0.8, -s * 0.75)])
	for i in 9:
		var t := i / 8.0
		pts.append(c + Vector2(lerpf(s * 0.8, 0, t), lerpf(-s * 0.75, s, t * t)) )
	for i in range(8, -1, -1):
		var t := i / 8.0
		pts.append(c + Vector2(lerpf(-s * 0.8, 0, t), lerpf(-s * 0.75, s, t * t)))
	return pts


static func _star(c: Vector2, outer: float, inner: float, points: int) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in points * 2:
		pts.append(c + _p(-PI / 2.0 + PI * i / points, outer if i % 2 == 0 else inner))
	return pts


static func _wave_line(canvas: CanvasItem, c: Vector2, s: float, color: Color, width: float) -> void:
	var pts := PackedVector2Array()
	for i in 17:
		var t := i / 16.0
		pts.append(c + Vector2(-s + t * s * 2.0, sin(t * TAU * 1.25) * s * 0.18))
	canvas.draw_polyline(pts, color, width, true)


static func _spiral(canvas: CanvasItem, c: Vector2, s: float, color: Color, width: float, turns: float) -> void:
	var pts := PackedVector2Array()
	for i in 41:
		var t := i / 40.0
		pts.append(c + _p(t * turns * TAU, s * t))
	canvas.draw_polyline(pts, color, width, true)


static func _cloud(canvas: CanvasItem, c: Vector2, s: float, color: Color) -> void:
	canvas.draw_circle(c + Vector2(-s * 0.45, s * 0.1), s * 0.45, color)
	canvas.draw_circle(c + Vector2(s * 0.45, s * 0.1), s * 0.45, color)
	canvas.draw_circle(c + Vector2(0, -s * 0.15), s * 0.6, color)
	canvas.draw_rect(Rect2(c + Vector2(-s * 0.45, s * 0.05), Vector2(s * 0.9, s * 0.5)), color)
