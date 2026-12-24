// Author: Karl Bien Madrid
// The temple floor of Kaluwalhatian: pale moonstone flagstones laid in rings,
// dark seams, gold inlay rings and an eight-ray sun at the centre. Toon lit.
shader_type spatial;
render_mode specular_disabled;

uniform vec4 stone_a : source_color = vec4(0.2, 0.2, 0.31, 1.0);
uniform vec4 stone_b : source_color = vec4(0.33, 0.32, 0.46, 1.0);
uniform vec4 gold : source_color = vec4(1.0, 0.78, 0.38, 1.0);
uniform float radius = 12.5;

varying vec3 wpos;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = wpos.xz;
	float r = length(p);
	float a = atan(p.y, p.x) + 3.14159;
	float band = 2.1;
	float ring = floor(r / band);
	float count = 6.0 + ring * 6.0;
	float cell = a / (6.28318 / count) + ring * 0.5;
	float h = hash(vec2(ring, floor(cell)));
	vec3 col = mix(stone_a.rgb, stone_b.rgb, 0.25 + h * 0.6);
	col *= 0.85 + noise(p * 1.7) * 0.25;
	float fr = fract(r / band);
	float fa = fract(cell);
	float seam_r = smoothstep(0.035, 0.0, min(fr, 1.0 - fr));
	float seam_a = smoothstep(0.03 * (ring + 1.0) * 0.5, 0.0, min(fa, 1.0 - fa)) * step(1.0, ring);
	col *= 1.0 - 0.4 * clamp(seam_r + seam_a, 0.0, 1.0);
	// Gold inlay rings and the eight-ray sun in the middle.
	float g = smoothstep(0.09, 0.02, abs(r - 4.2)) + smoothstep(0.07, 0.01, abs(r - 4.55));
	g += smoothstep(0.1, 0.02, abs(r - (radius - 0.7)));
	float rays = pow(abs(cos(a * 4.0)), 40.0) * step(r, 4.2) * step(2.6, r);
	g += rays;
	g = clamp(g, 0.0, 1.0);
	col = mix(col, gold.rgb * 0.9, g);
	col *= mix(1.0, 0.72, smoothstep(radius - 2.5, radius, r));
	ALBEDO = col;
	EMISSION = gold.rgb * g * 0.35;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(0.0, 0.08, ndl) * 0.7 + smoothstep(0.45, 0.53, ndl) * 0.3;
	lit *= smoothstep(0.05, 0.5, ATTENUATION);
	DIFFUSE_LIGHT += LIGHT_COLOR * ALBEDO * lit;
}
