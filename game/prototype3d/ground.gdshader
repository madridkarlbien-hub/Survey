// Author: Karl Bien Madrid
// A painted forest floor: brushy greens, moss and dirt patches, and the
// carved stone circle in the middle, lit with the same toon bands.
shader_type spatial;
render_mode specular_disabled;

uniform vec4 grass_a : source_color = vec4(0.10, 0.20, 0.15, 1.0);
uniform vec4 grass_b : source_color = vec4(0.20, 0.31, 0.18, 1.0);
uniform vec4 dirt : source_color = vec4(0.26, 0.20, 0.15, 1.0);
uniform vec4 stone : source_color = vec4(0.50, 0.49, 0.45, 1.0);
uniform vec4 stone_dark : source_color = vec4(0.32, 0.31, 0.30, 1.0);
uniform float circle_radius = 6.5;

varying vec3 world_pos;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
	float v = 0.0;
	float a = 0.5;
	for (int i = 0; i < 4; i++) {
		v += noise(p) * a;
		p *= 2.03;
		a *= 0.5;
	}
	return v;
}

void vertex() {
	world_pos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = world_pos.xz;
	// Brush strokes: noise stretched along a diagonal.
	vec2 stroke = vec2(p.x * 0.8 + p.y * 0.6, p.y * 2.2 - p.x * 0.4);
	float big = fbm(p * 0.12);
	float brush = fbm(stroke * 0.9);
	vec3 col = mix(grass_a.rgb, grass_b.rgb, smoothstep(0.35, 0.7, big * 0.7 + brush * 0.5));
	col = mix(col, dirt.rgb, smoothstep(0.62, 0.72, fbm(p * 0.09 + 7.0)) * 0.8);
	col *= 0.9 + brush * 0.2;
	// The stone circle: slabs, rings and radial joints.
	float r = length(p);
	float a = atan(p.y, p.x);
	float in_circle = smoothstep(circle_radius + 0.05, circle_radius - 0.05, r);
	float joints = smoothstep(0.46, 0.5, abs(fract(a / 6.2831853 * 16.0) - 0.5));
	float rings = smoothstep(0.06, 0.0, abs(r - circle_radius * 0.72)) + smoothstep(0.06, 0.0, abs(r - circle_radius * 0.3));
	vec3 slab = mix(stone.rgb, stone_dark.rgb, fbm(p * 1.5) * 0.6);
	slab = mix(slab, stone_dark.rgb * 0.7, max(joints * step(circle_radius * 0.3, r), rings));
	slab = mix(slab, stone_dark.rgb * 0.6, smoothstep(0.12, 0.0, abs(r - circle_radius + 0.15)));
	col = mix(col, slab, in_circle);
	ALBEDO = col;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(0.0, 0.08, ndl) * smoothstep(0.2, 0.6, ATTENUATION);
	DIFFUSE_LIGHT += LIGHT_COLOR * ALBEDO * lit;
}
