// Author: Karl Bien Madrid
// A slanted shaft of moonlight: soft at the edges, fading toward the ground,
// with a slow shimmer. Very faint, additive.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(0.6, 0.7, 1.0, 1.0);
uniform float alpha = 0.12;
uniform float phase = 0.0;

void fragment() {
	float x = abs(UV.x - 0.5) * 2.0;
	float side = smoothstep(1.0, 0.2, x);
	float vert = smoothstep(0.0, 0.25, UV.y) * smoothstep(1.0, 0.6, UV.y);
	float shimmer = 0.75 + 0.25 * sin(TIME * 0.7 + phase + UV.x * 9.0) * sin(TIME * 0.43 + phase * 2.0);
	float streaks = 0.8 + 0.2 * sin(UV.x * 40.0 + phase);
	ALBEDO = color.rgb * side * vert * shimmer * streaks * alpha;
}
