// Author: Karl Bien Madrid
// Painterly toon shading for 3D characters and props: two soft light bands,
// cool painted shadows, a warm rim, plus hit flash, corruption glow and a
// dissolve for deaths.
shader_type spatial;
render_mode specular_disabled;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap;
uniform bool use_texture = true;
uniform vec4 tint : source_color = vec4(1.0);
uniform vec4 rim_color : source_color = vec4(1.0, 0.86, 0.62, 1.0);
uniform float rim_strength = 0.35;
uniform float flash = 0.0;
uniform vec4 flash_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float corrupt = 0.0;
uniform float dissolve = 0.0;
uniform bool burn_edge = true;
uniform float band_soft = 0.06;
// Moonlight catching the tops of things (canopies, rocks): off by default.
uniform vec4 top_light : source_color = vec4(0.0, 0.0, 0.0, 1.0);

varying vec3 obj_pos;

float hash(vec3 p) {
	p = fract(p * 0.3183099 + 0.1);
	p *= 17.0;
	return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
	vec3 i = floor(x);
	vec3 f = fract(x);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

void vertex() {
	obj_pos = VERTEX;
}

void fragment() {
	vec4 base = use_texture ? texture(albedo_tex, UV) : vec4(1.0);
	vec3 color = base.rgb * tint.rgb;
	float n = noise(obj_pos * 6.0);
	// Painted props: brushy light and dark patches across flat colors.
	if (!use_texture) {
		float brush = noise(obj_pos * vec3(2.5, 5.0, 2.5)) * 0.6 + noise(obj_pos * 11.0) * 0.4;
		color *= 0.78 + brush * 0.45;
	}
	if (dissolve > 0.0 && n < dissolve) {
		discard;
	}
	float rim = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0);
	vec3 glow = rim_color.rgb * rim * rim_strength;
	vec3 world_n = (INV_VIEW_MATRIX * vec4(NORMAL, 0.0)).xyz;
	glow += top_light.rgb * color * smoothstep(0.15, 0.85, world_n.y) * 2.5;
	// Corruption: crimson cracks that pulse through the body.
	float cracks = smoothstep(0.48, 0.5, n) * smoothstep(0.54, 0.5, n);
	glow += vec3(1.0, 0.08, 0.15) * corrupt * (cracks * 2.5 + rim * 0.35);
	// Dissolve edge burns gold.
	if (dissolve > 0.0 && burn_edge) {
		glow += vec3(1.0, 0.55, 0.2) * smoothstep(dissolve + 0.08, dissolve, n) * 3.0;
	}
	ALBEDO = mix(color, flash_color.rgb, flash);
	EMISSION = glow + flash_color.rgb * flash * 0.6;
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	float lit = smoothstep(0.0, band_soft, ndl) * 0.7 + smoothstep(0.45, 0.45 + band_soft, ndl) * 0.3;
	lit *= smoothstep(0.2, 0.6, ATTENUATION);
	DIFFUSE_LIGHT += LIGHT_COLOR * ALBEDO * lit;
}
