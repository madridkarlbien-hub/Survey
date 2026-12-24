# Author: Karl Bien Madrid
class_name AchievementToast3D
extends CanvasLayer
## The small "Gawa natupad!" note that slides in at the right edge when a deed
## (Achievements3D) is unlocked. Never pauses and takes no input; works over
## menus and between scenes (it lives in the Platform autoload). One note at a
## time, queued in Achievements3D.toasts.

const SHOW := 3.6
const SLIDE := 0.35
const SIZE := Vector2(340, 70)
const TOP := 290.0

var current := ""
var _t := 0.0
var _canvas: Control


func _ready() -> void:
	layer = 40
	process_mode = Node.PROCESS_MODE_ALWAYS
	_canvas = Control.new()
	_canvas.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_canvas.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_canvas.draw.connect(_draw_toast)
	add_child(_canvas)


func _process(delta: float) -> void:
	if current == "":
		if Achievements3D.toasts.is_empty():
			return
		current = str(Achievements3D.toasts.pop_front())
		_t = 0.0
		Fx.play("diwa", 0.02, -6.0)
	_t += delta
	if _t >= SHOW:
		current = ""
	_canvas.queue_redraw()


func _draw_toast() -> void:
	if current == "":
		return
	var a := Achievements3D.info(current)
	if a.is_empty():
		return
	var view := _canvas.get_viewport_rect().size
	var slide := minf(clampf(_t / SLIDE, 0.0, 1.0), clampf((SHOW - _t) / SLIDE, 0.0, 1.0))
	var ease := 1.0 - pow(1.0 - slide, 3.0)
	var rect := Rect2(Vector2(view.x - (SIZE.x + 14.0) * ease, TOP), SIZE)
	var accent := Achievements3D.color_of(a)
	_canvas.modulate.a = ease
	UI3D.panel(_canvas, rect, Color(accent.lerp(UI3D.GOLD, 0.5), 0.95), Color(0.05, 0.03, 0.08, 0.92))
	# A brief glint along the top edge when it arrives.
	var glint := clampf(_t / 0.9, 0.0, 1.0)
	if glint < 1.0:
		var gx := rect.position.x + rect.size.x * glint
		_canvas.draw_line(Vector2(gx - 30, rect.position.y + 1), Vector2(gx, rect.position.y + 1), Color(1, 0.95, 0.75, 1.0 - glint), 2.0)
	Icons.medallion(_canvas, Achievements3D.icon_of(a), rect.position + Vector2(36, 35), 22.0, accent, 0.5 + 0.5 * sin(_t * 5.0))
	_canvas.draw_string(UI3D.BOLD_FONT, rect.position + Vector2(70, 24), "GAWA NATUPAD", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, UI3D.GOLD)
	_canvas.draw_string(UI3D.TITLE_FONT, rect.position + Vector2(70, 50), a["name"], HORIZONTAL_ALIGNMENT_LEFT, SIZE.x - 140.0, 21, UI3D.CREAM)
	if int(a["diwa"]) > 0:
		_canvas.draw_string(UI3D.BOLD_FONT, rect.position + Vector2(0, 24), "+%d Diwa" % int(a["diwa"]), HORIZONTAL_ALIGNMENT_RIGHT, SIZE.x - 14.0, 15, Color(0.85, 0.75, 1.0))
