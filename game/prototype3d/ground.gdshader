// Author: Karl Bien Madrid
// A painted forest floor: brushy greens, moss and dirt patches, and the
// carved stone circle, a dirt trail, streams and bog pools (all set by the
// arena layout), and a darker forest floor past the edge, lit with the same
// toon bands.
shader_type spatial;
render_mode specular_disabled;

uniform vec4 grass_a : source_color = vec4(0.10, 0.20, 0.15, 1.0);
uniform vec4 grass_b : source_color = vec4(0.20, 0.31, 0.18, 1.0);
uniform vec4 dirt : source_color = vec4(0.26, 0.20, 0.15, 1.0);
uniform vec4 stone : source_color = vec4(0.50, 0.49, 0.45, 1.0);
uniform vec4 stone_dark : source_color = vec4(0.32, 0.31, 0.30, 1.0);
uniform float circle_radius = 6.5;
uniform vec2 circle_center = vec2(0.0);
uniform float arena_radius = 17.0;
uniform vec4 water : source_color = vec4(0.05, 0.15, 0.2, 1.0);
uniform vec4 mud : source_color = vec4(0.13, 0.11, 0.08, 1.0);
uniform vec4 trail : source_color = vec4(0.30, 0.24, 0.17, 1.0);
uniform float rocky = 0.0;
uniform float muddy = 0.0;
uniform float path_on = 0.0;
uniform vec4 path_a = vec4(2.0, 0.1, 0.0, 0.0); // amp, freq, phase, shift
uniform vec2 path_z = vec2(-20.0, 10.0);
uniform float stream_on = 0.0;
uniform vec4 stream_a = vec4(0.0, 0.0, 2.0, 0.12); // offset, tilt, amp, freq
uniform vec2 stream_b = vec2(0.0, 1.5); // phase, half width
uniform vec4 pools[12];
uniform int pool_count = 0;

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
	// Stony ground (moonlit rocks) and mud (the bog).
	col = mix(col, mix(stone.rgb, stone_dark.rgb, brush) * 0.8, rocky * smoothstep(0.45, 0.6, fbm(p * 0.18 + 3.0)));
	col = mix(col, mud.rgb * (0.85 + brush * 0.3), muddy * smoothstep(0.4, 0.65, fbm(p * 0.15 + 11.0)));
	// Past the edge of the clearing: darker forest floor.
	float edge = length(p);
	col *= mix(1.0, 0.6, smoothstep(arena_radius - 0.5, arena_radius + 6.0, edge + (brush - 0.5) * 2.0));
	// The dirt trail from the start to the doors.
	if (path_on > 0.5) {
		float px = path_a.x * (sin(p.y * path_a.y + path_a.z) - path_a.w);
		float wob = (fbm(p * 0.7) - 0.5) * 0.9;
		float on_path = smoothstep(1.5, 0.9, abs(p.x - px) + wob);
		on_path *= smoothstep(path_z.x - 1.0, path_z.x + 1.0, p.y) * smoothstep(path_z.y + 1.5, path_z.y - 1.5, p.y);
		col = mix(col, trail.rgb * (0.8 + brush * 0.35), on_path * 0.8);
	}
	vec3 glint = vec3(0.0);
	// Water: the stream and the bog pools, with muddy banks and moon glints.
	float wet = 99.0;
	if (stream_on > 0.5) {
		float zs = stream_a.x + stream_a.y * p.x + stream_a.z * sin(p.x * stream_a.w + stream_b.x);
		float slope = stream_a.y + stream_a.z * stream_a.w * cos(p.x * stream_a.w + stream_b.x);
		wet = abs(p.y - zs) / sqrt(1.0 + slope * slope) - stream_b.y;
	}
	for (int i = 0; i < pool_count; i++) {
		wet = min(wet, length(p - pools[i].xy) - pools[i].z - 0.1);
	}
	if (wet < 1.0) {
		float w = wet + (fbm(p * 0.9) - 0.5) * 0.5;
		col = mix(col, mud.rgb * (0.8 + brush * 0.3), smoothstep(1.0, 0.2, w));
		float in_water = smoothstep(0.1, -0.15, w);
		float ripple = fbm(vec2(p.x * 1.3 + TIME * 0.25, p.y * 2.6 - TIME * 0.15));
		vec3 wc = water.rgb * (0.75 + ripple * 0.5);
		wc = mix(wc, vec3(0.75, 0.8, 0.85), smoothstep(0.1, 0.0, abs(w + 0.1)) * 0.45);
		col = mix(col, wc, in_water);
		glint = (water.rgb * 0.35 + vec3(0.55, 0.65, 0.8) * pow(ripple, 5.0) * 1.8) * in_water;
	}
	// The stone circle: slabs, rings and radial joints.
	vec2 cp = p - circle_center;
	float r = length(cp);
	float a = atan(cp.y, cp.x);
	float in_circle = smoothstep(circle_radius + 0.05, circle_radius - 0.05, r);
	float joints = smoothstep(0.46, 0.5, abs(fract(a / 6.2831853 * 16.0) - 0.5));
	float rings = smoothstep(0.06, 0.0, abs(r - circle_radius * 0.72)) + smoothstep(0.06, 0.0, abs(r - circle_radius * 0.3));
	vec3 slab = mix(stone.rgb, stone_dark.rgb, fbm(cp * 1.5) * 0.6);
	slab = mix(slab, stone_dark.rgb * 0.7, max(joints * step(circle_radius * 0.3, r), rings));
	slab = mix(slab, stone_dark.rgb * 0.6, smoothstep(0.12, 0.0, abs(r - circle_radius + 0.15)));
	col = mix(col, slab, in_circle);
	ALBEDO = col;
	EMISSION = glint;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(0.0, 0.08, ndl) * smoothstep(0.2, 0.6, ATTENUATION);
	DIFFUSE_LIGHT += LIGHT_COLOR * ALBEDO * lit;
}
