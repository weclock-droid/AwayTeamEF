#version 450

layout(set = 0, binding = 0) uniform sampler2D texture0;

layout(location = 0) in vec2 frag_tex_coord;

layout(location = 0) out vec4 out_color;

layout(constant_id = 0) const float gamma = 1.0;
layout(constant_id = 1) const float obScale = 2.0;
layout(constant_id = 2) const float greyscale = 0.0;
//
layout(constant_id = 7) const int ditherMode = 0; // 0 - disabled, 1 - ordered
layout(constant_id = 8) const int depth_r = 255;
layout(constant_id = 9) const int depth_g = 255;
layout(constant_id = 10) const int depth_b = 255;

const vec3 sRGB = vec3( 0.2126, 0.7152, 0.0722 );

const int bayerSize = 8;
const float bayerMatrix[bayerSize * bayerSize] = {
	0,  32, 8,  40, 2,  34, 10, 42,
	48, 16, 56, 24, 50, 18, 58, 26,
	12, 44, 4,  36, 14, 46, 6,  38,
	60, 28, 52, 20, 62, 30, 54, 22,
	3,  35, 11, 43, 1,  33, 9,  41,
	51, 19, 59, 27, 49, 17, 57, 25,
	15, 47, 7,  39, 13, 45, 5,  37,
	63, 31, 55, 23, 61, 29, 53, 21
};

float threshold() {
	ivec2 coordDenormalized = ivec2(gl_FragCoord.xy);
	ivec2 bayerCoord = coordDenormalized % bayerSize;
	float bayerSample = bayerMatrix[bayerCoord.x + bayerCoord.y * bayerSize];
	float threshold = (bayerSample + 0.5) / float(bayerSize * bayerSize);
	return threshold;
}

vec3 dither(vec3 color) {
	ivec3 depth = ivec3(depth_r, depth_g, depth_b);
	vec3 cDenormalized = color * depth;
	vec3 cLow = floor(cDenormalized);
	vec3 cFractional = cDenormalized - cLow;
	vec3 cDithered = cLow + step(threshold(), cFractional);
	return cDithered / depth;
}

// Gentle 5-tap Contrast-Adaptive Sharpening (CAS), clamped to local min/max to avoid ringing
vec3 sampleCAS(vec2 uv) {
	vec2 texel = 1.0 / vec2(textureSize(texture0, 0));
	vec3 c = max(texture(texture0, uv).rgb, vec3(0.0));
	vec3 n = max(texture(texture0, uv + vec2(0.0, -texel.y)).rgb, vec3(0.0));
	vec3 s = max(texture(texture0, uv + vec2(0.0,  texel.y)).rgb, vec3(0.0));
	vec3 w = max(texture(texture0, uv + vec2(-texel.x, 0.0)).rgb, vec3(0.0));
	vec3 e = max(texture(texture0, uv + vec2( texel.x, 0.0)).rgb, vec3(0.0));

	vec3 mn = min(c, min(min(n, s), min(w, e)));
	vec3 mx = max(c, max(max(n, s), max(w, e)));

	float amp = clamp(min(dot(mn, sRGB), 1.0 - dot(mx, sRGB)) / max(dot(mx, sRGB), 1e-4), 0.0, 1.0);
	float weight = -0.25 * amp * 0.25;
	vec3 sharpened = (c + weight * (n + s + w + e)) / (1.0 + 4.0 * weight);
	return clamp(sharpened, mn, mx);
}

// ACES Filmic Tonemapping (Narkowicz 2015 fit)
vec3 acesFilm(vec3 x) {
	const float a = 2.51;
	const float b = 0.03;
	const float c = 2.43;
	const float d = 0.59;
	const float e = 0.14;
	return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
	vec3 base = sampleCAS(frag_tex_coord);

	if ( greyscale == 1 )
	{
		base = vec3(dot(base, sRGB));
	}
	else if ( greyscale != 0 )
	{
		vec3 luma = vec3(dot(base, sRGB));
		base = mix(base, luma, greyscale);
	}

	// Apply overbright scale before ACES tonemapping so HDR highlights roll off smoothly
	vec3 scaled = max(base * obScale, vec3(0.0));

	// Convert to linear, apply rich ACES filmic tonemapping for deep, mysterious darks & glowing accents
	vec3 linearIn = pow(scaled, vec3(2.2));
	vec3 mappedLinear = acesFilm(linearIn * 1.12) / acesFilm(vec3(3.8));
	vec3 mapped = pow(clamp(mappedLinear, 0.0, 1.0), vec3(1.0 / 2.2));

	// Blend gently with un-tonemapped output so LCARS menus/HUD remain crisp and readable
	vec3 color = mix(clamp(scaled, 0.0, 1.0), mapped, 0.85);

	// Subtle cinematic vignette (~6% corner falloff)
	float vigDist = length(frag_tex_coord - vec2(0.5)) * 1.4142;
	float vig = 1.0 - 0.06 * smoothstep(0.55, 1.35, vigDist);
	color *= vig;

	if ( gamma != 1.0 )
	{
		out_color = vec4(pow(max(color, vec3(0.0)), vec3(gamma)), 1.0);
	}
	else
	{
		out_color = vec4(color, 1.0);
	}

	if ( ditherMode == 1 ) {
		out_color.rgb = dither(out_color.rgb);
	}
}
