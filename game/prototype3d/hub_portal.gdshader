// Author: Karl Bien Madrid
// The Lagusan gate's portal: a soft oval of swirling moonlight with a bright
// rim, fading at the bottom where it meets the floor.
shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, fog_disabled, shadows_disabled;

uniform vec4 color : source_color = vec4(0.55, 0.7, 1.0, 1.0);
uniform vec4 core : source_color = vec4(0.95, 0.9, 1.0, 1.0);

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float r = length(p * vec2(1.0, 0.85));
	float a = atan(p.y, p.x);
	float swirl = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - TIME * 1.6);
	float body = smoothstep(1.0, 0.2, r) * (0.35 + 0.4 * swirl);
	float rim = smoothstep(0.08, 0.0, abs(r - 0.92));
	float fade = smoothstep(1.0, 0.55, UV.y) * 0.6 + 0.4;
	vec3 c = mix(color.rgb, core.rgb, smoothstep(0.6, 0.0, r)) * body + color.rgb * rim * 1.5;
	ALBEDO = c * fade * step(r, 1.0);
}
