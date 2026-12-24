# Author: Karl Bien Madrid
class_name Look3D
## Gives 3D models the game's painterly look: toon shading, ink outline.

const TOON := preload("res://prototype3d/toon.gdshader")
const OUTLINE := preload("res://prototype3d/outline.gdshader")


## Swap every mesh's material for the toon shader (keeping its texture) and
## add an ink outline. Returns the toon materials, so callers can flash them.
static func apply(root: Node, tint := Color.WHITE, rim := Color(1.0, 0.86, 0.62), outline_width := 0.022, glow_eyes := Color(0, 0, 0, 0)) -> Array[ShaderMaterial]:
	var made: Array[ShaderMaterial] = []
	var cache := {}
	for mesh_instance: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		var mesh := mesh_instance.mesh
		if mesh == null:
			continue
		for surface in mesh.get_surface_count():
			var original := mesh_instance.get_active_material(surface)
			var key := original
			if cache.has(key):
				mesh_instance.set_surface_override_material(surface, cache[key])
				continue
			var mat := _toon_for(original, tint, rim, outline_width, glow_eyes)
			if mat.next_pass:
				made.append(mat)
			cache[key] = mat
			mesh_instance.set_surface_override_material(surface, mat)
	return made


static func _toon_for(original: Material, tint: Color, rim: Color, outline_width: float, glow_eyes: Color) -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = TOON
	var texture: Texture2D = null
	if original is BaseMaterial3D:
		texture = (original as BaseMaterial3D).albedo_texture
	mat.set_shader_parameter("use_texture", texture != null)
	if texture:
		mat.set_shader_parameter("albedo_tex", texture)
	mat.set_shader_parameter("tint", tint)
	mat.set_shader_parameter("rim_color", rim)
	if original and original.resource_name == "Glow" and glow_eyes.a > 0.0:
		mat.set_shader_parameter("use_texture", false)
		mat.set_shader_parameter("tint", glow_eyes)
		mat.set_shader_parameter("flash_color", glow_eyes)
		mat.set_shader_parameter("flash", 1.0)
	else:
		var outline := ShaderMaterial.new()
		outline.shader = OUTLINE
		outline.set_shader_parameter("width", outline_width)
		# Models with glowing eyes are the Corrupted: a crimson-black ink line
		# tells them apart from the hero at a glance.
		if glow_eyes.a > 0.0:
			outline.set_shader_parameter("color", FOE_OUTLINE)
		mat.next_pass = outline
	return mat


const FOE_OUTLINE := Color(0.5, 0.03, 0.08)


## Like `apply`, but for small props from .gltf files (weapons, shields) that
## never flash: every copy shares one set of materials, kept for the whole
## game. Freeing a prop then never frees its materials. (Godot frees a
## MeshInstance3D's own override materials before its render instance, and
## when the shared .gltf mesh has a pending update that prints "Parameter
## 'material' is null". Shared materials also save work per thrown blade.)
static func apply_shared(root: Node, tint := Color.WHITE, rim := Color(1.0, 0.86, 0.62), outline_width := 0.022) -> void:
	for mesh_instance: MeshInstance3D in root.find_children("*", "MeshInstance3D", true, false):
		var mesh := mesh_instance.mesh
		if mesh == null:
			continue
		for surface in mesh.get_surface_count():
			var original := mesh_instance.get_active_material(surface)
			var texture: Texture2D = (original as BaseMaterial3D).albedo_texture if original is BaseMaterial3D else null
			var source: String = texture.resource_path if texture else (original.resource_name if original else "")
			var key := "%s|%s|%s|%.4f" % [source, tint, rim, outline_width]
			if not _shared.has(key):
				_shared[key] = _toon_for(original, tint, rim, outline_width, Color(0, 0, 0, 0))
			mesh_instance.set_surface_override_material(surface, _shared[key])


static var _shared := {}


## A double-sided toon material for thin leaves (no outline).
static func leaf(color: Color) -> ShaderMaterial:
	if _leaf_shader == null:
		_leaf_shader = Shader.new()
		_leaf_shader.code = TOON.code.replace("render_mode specular_disabled;", "render_mode specular_disabled, cull_disabled;").replace("void fragment() {", "void fragment() {\n\tNORMAL = FRONT_FACING ? NORMAL : -NORMAL;")
	var mat := ShaderMaterial.new()
	mat.shader = _leaf_shader
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("rim_strength", 0.25)
	mat.set_shader_parameter("burn_edge", false)
	return mat


## An arching leaf or frond as a mesh: a strip along a curve, tapering at both
## ends; serrated makes coconut-style leaflets.
static func frond_mesh(length: float, width: float, rise: float, droop: float, serrated: bool) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var steps := 14
	var prev_l := Vector3.ZERO
	var prev_r := Vector3.ZERO
	var prev_c := Vector3.ZERO
	for k in steps + 1:
		var t := float(k) / steps
		var center := Vector3(t * length, rise * sin(t * PI * 0.7) - droop * t * t, 0)
		var w := width * pow(sin(t * PI), 0.6)
		if serrated:
			w *= 1.0 if k % 2 == 0 else 0.35
		var left := center + Vector3(0, 0, w)
		var right := center - Vector3(0, 0, w)
		if k > 0:
			for tri in [[prev_c, prev_l, left], [prev_c, left, center], [prev_c, center, right], [prev_c, right, prev_r]]:
				var normal := ((tri[1] as Vector3) - (tri[0] as Vector3)).cross((tri[2] as Vector3) - (tri[0] as Vector3)).normalized()
				if normal.y < 0.0:
					normal = -normal
				for v in tri:
					st.set_normal(normal)
					st.add_vertex(v)
		prev_l = left
		prev_r = right
		prev_c = center
	return st.commit()


static var _leaf_shader: Shader


## A simple toon material with a flat color (for props built from primitives).
static func flat(color: Color, outline_width := 0.03, rim_strength := 0.2) -> ShaderMaterial:
	var mat := ShaderMaterial.new()
	mat.shader = TOON
	mat.set_shader_parameter("use_texture", false)
	mat.set_shader_parameter("tint", color)
	mat.set_shader_parameter("rim_strength", rim_strength)
	if outline_width > 0.0:
		var outline := ShaderMaterial.new()
		outline.shader = OUTLINE
		outline.set_shader_parameter("width", outline_width)
		mat.next_pass = outline
	return mat
