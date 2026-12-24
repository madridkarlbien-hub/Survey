// Author: Karl Bien Madrid
// Low ground fog: slow drifting wisps, thick at the edge of the clearing and
// thin in the middle so fights stay readable. Tinted per act.
shader_type spatial;
render_mode unshaded, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

uniform vec4 tint : source_color = vec4(0.5, 0.6, 0.75, 1.0);
uniform float strength = 0.35;
uniform float inner = 0.45;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float r = length(p);
	vec2 q = UV * 7.0;
	float n = noise(q + vec2(TIME * 0.05, TIME * 0.02)) * 0.6 + noise(q * 2.3 - vec2(TIME * 0.08, -TIME * 0.03)) * 0.4;
	float wisps = smoothstep(0.42, 0.85, n);
	float ring = smoothstep(inner, inner + 0.35, r) * smoothstep(1.0, 0.82, r);
	ALBEDO = tint.rgb;
	ALPHA = wisps * (ring + 0.12) * strength;
}
