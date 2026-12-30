#version 450

layout(set = 0, binding = 0) uniform sampler2D texture0;

layout(location = 0) in vec2 frag_tex_coord;

layout(location = 0) out vec4 out_color;

//layout(constant_id = 0) const float gamma = 1.0;
//layout(constant_id = 1) const float obScale = 2.0;
//layout(constant_id = 2) const float greyscale = 0.0;
layout(constant_id = 3) const float threshold = 0.6;
//layout(constant_id = 4) const float factor = 0.5;
layout(constant_id = 5) const int extract_mode = 0;
layout(constant_id = 6) const int base_modulate = 0;

const vec3 LUMA_WEIGHTS = vec3( 0.2126, 0.7152, 0.0722 );

void main() {
	vec3 base = max( texture( texture0, frag_tex_coord ).rgb, vec3( 0.0 ) );

	float brightness;
	if ( extract_mode == 1 ) // (r+g+b)/3
	{
		brightness = ( base.r + base.g + base.b ) * 0.33333333;
	}
	else if ( extract_mode == 2 ) // luma(r,g,b)
	{
		brightness = dot( LUMA_WEIGHTS, base );
	}
	else // max(r,g,b)
	{
		brightness = max( base.r, max( base.g, base.b ) );
	}

	// Smooth quadratic soft-knee threshold
	float knee = max( threshold * 0.35, 0.05 );
	float soft = clamp( brightness - threshold + knee, 0.0, 2.0 * knee );
	soft = ( soft * soft ) / ( 4.0 * knee );
	float contribution = max( brightness - threshold, soft ) / max( brightness, 1e-4 );
	contribution = clamp( contribution, 0.0, 1.0 );

	vec3 result = base * contribution;

	if ( base_modulate == 1 )
	{
		result *= base;
	}
	else if ( base_modulate == 2 )
	{
		result *= dot( LUMA_WEIGHTS, base );
	}

	// Firefly clamp to prevent 16-bit HDR spikes from blowing out the bloom buffer
	result = min( result, vec3( 6.0 ) );

	out_color = vec4( result, 1.0 );
}
