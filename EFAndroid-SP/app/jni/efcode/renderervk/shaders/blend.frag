#version 450

layout(set = 0, binding = 0) uniform sampler2D texture0;
layout(set = 1, binding = 0) uniform sampler2D texture1;
layout(set = 2, binding = 0) uniform sampler2D texture2;
layout(set = 3, binding = 0) uniform sampler2D texture3;

layout(location = 0) in vec2 tex_coord;

layout(location = 0) out vec4 out_color;

//layout(constant_id = 0) const float gamma = 1.0;
//layout(constant_id = 1) const float obScale = 2.0;
//layout(constant_id = 2) const float greyscale = 0.0;
//layout(constant_id = 3) const float threshold = 0.6;
layout(constant_id = 4) const float factor = 0.5;

void main()
{
	// Weighted multi-scale pyramid blend: crisp inner glow (LCARS/phasers) + soft outer halo
	vec3 base = texture( texture0, tex_coord ).rgb * 1.15
	          + texture( texture1, tex_coord ).rgb * 0.95
	          + texture( texture2, tex_coord ).rgb * 0.70
	          + texture( texture3, tex_coord ).rgb * 0.45;

	if ( dot( base, base ) <= 1e-6 )
	{
		discard;
	}

	out_color = vec4( base * factor, 0.0 );
}
