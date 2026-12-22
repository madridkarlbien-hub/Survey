// Author: Karl Bien Madrid
// An expanding glowing ring on the ground (shockwaves, telegraphs).
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled;

uniform vec4 color : source_color = vec4(1.0, 0.75, 0.3, 1.0);
uniform float progress = 0.0;
uniform float thickness = 0.12;
uniform float fill = 0.15;
uniform float alpha = 1.0;

void fragment() {
	float r = length(UV - 0.5) * 2.0;
	float edge = smoothstep(thickness, 0.0, abs(r - progress));
	float inner = step(r, progress) * fill * (r / max(progress, 0.001));
	float a = (edge + inner) * alpha;
	ALBEDO = color.rgb * a * 2.0;
}
