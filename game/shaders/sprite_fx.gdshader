// Author: Karl Bien Madrid
// Character look: a dark ink outline, a soft moonlit rim on top, a hit flash,
// and a burn-away dissolve used when a creature is defeated.
shader_type canvas_item;

uniform vec4 outline_color : source_color = vec4(0.05, 0.03, 0.06, 1.0);
uniform float outline_width = 2.0;
uniform vec4 rim_color : source_color = vec4(0.75, 0.85, 1.0, 1.0);
uniform float rim_strength = 0.35;
uniform vec4 flash_color : source_color = vec4(1.0, 1.0, 1.0, 1.0);
uniform float flash = 0.0;
uniform float dissolve = 0.0;
uniform vec4 dissolve_edge : source_color = vec4(1.0, 0.35, 0.3, 1.0);

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void fragment() {
	vec4 tex = texture(TEXTURE, UV);
	vec2 px = TEXTURE_PIXEL_SIZE * outline_width;
	float around = 0.0;
	around = max(around, texture(TEXTURE, UV + vec2(px.x, 0.0)).a);
	around = max(around, texture(TEXTURE, UV - vec2(px.x, 0.0)).a);
	around = max(around, texture(TEXTURE, UV + vec2(0.0, px.y)).a);
	around = max(around, texture(TEXTURE, UV - vec2(0.0, px.y)).a);
	around = max(around, texture(TEXTURE, UV + px * 0.7).a);
	around = max(around, texture(TEXTURE, UV - px * 0.7).a);
	around = max(around, texture(TEXTURE, UV + vec2(px.x, -px.y) * 0.7).a);
	around = max(around, texture(TEXTURE, UV + vec2(-px.x, px.y) * 0.7).a);
	// Rim: lit where the pixel above is transparent (light from above).
	float above = texture(TEXTURE, UV - vec2(0.0, TEXTURE_PIXEL_SIZE.y * 3.0)).a;
	vec3 color = tex.rgb + rim_color.rgb * rim_strength * (1.0 - above) * tex.a;
	color = mix(color, flash_color.rgb, flash * tex.a);
	vec4 body = vec4(color, tex.a);
	vec4 line = vec4(outline_color.rgb, outline_color.a * around * (1.0 - tex.a));
	vec4 result = body + line * (1.0 - body.a);
	result.a = max(tex.a, line.a);
	if (dissolve > 0.0) {
		float n = hash(floor(UV / (TEXTURE_PIXEL_SIZE * 4.0)));
		float cut = n - dissolve;
		if (cut < 0.0) {
			result.a = 0.0;
		} else if (cut < 0.08) {
			result.rgb = dissolve_edge.rgb;
		}
	}
	COLOR = result * COLOR;
}
