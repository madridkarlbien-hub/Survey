// Author: Karl Bien Madrid
// Painted ground: soft patches of dark and light earth from layered noise,
// fine grain, and shadow toward the room's edges. No textures needed.
shader_type canvas_item;

uniform vec4 base_color : source_color;
uniform vec4 dark_color : source_color;
uniform vec4 light_color : source_color;
uniform vec2 half_size = vec2(1200.0, 800.0);
uniform float seed = 0.0;

varying vec2 world;

void vertex() {
	world = VERTEX;
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7)) + seed) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
	float total = 0.0;
	float amp = 0.5;
	for (int i = 0; i < 4; i++) {
		total += noise(p) * amp;
		p = p * 2.03 + vec2(17.0, 9.0);
		amp *= 0.5;
	}
	return total;
}

void fragment() {
	float big = fbm(world / 340.0);
	float mid = fbm(world / 90.0 + 31.0);
	float fine = noise(world / 6.0);
	vec3 c = mix(dark_color.rgb, base_color.rgb, smoothstep(0.32, 0.52, big));
	c = mix(c, light_color.rgb, smoothstep(0.58, 0.75, big) * 0.65);
	// Painterly bands: quantize the mid noise a little.
	c *= 0.9 + 0.14 * floor(mid * 5.0) / 5.0;
	c *= 0.97 + 0.06 * fine;
	vec2 e = abs(world) / half_size;
	float edge = max(e.x, e.y);
	c *= mix(1.0, 0.5, smoothstep(0.8, 1.02, edge));
	COLOR = vec4(c, 1.0);
}
