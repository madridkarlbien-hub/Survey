// Author: Karl Bien Madrid
// A gentle, act-tinted vignette over the 3D view: frames the fight and pulls
// the eye to the middle of the screen. Cheap (no screen read).
shader_type canvas_item;

uniform vec4 tint : source_color = vec4(0.0, 0.02, 0.03, 0.55);

void fragment() {
	vec2 uv = UV - 0.5;
	float edge = smoothstep(0.3, 0.85, length(uv * vec2(1.25, 1.0)));
	// A little heavier at the top, where the forest is, than at the bottom.
	edge *= 1.0 + 0.25 * smoothstep(0.1, -0.5, uv.y);
	COLOR = vec4(tint.rgb, clamp(edge * tint.a, 0.0, 1.0));
}
