import { ShaderCode } from './shader_code.js';
import { EZShaderLib } from './shaderlib.js';

export var ShaderConstructor = {};

function sortMapByValue(map)
{
    var tupleArray = [];
    for (var key in map) tupleArray.push([key, map[key]]);
    tupleArray.sort(function (a, b) { return a[1].order - b[1].order });
    return tupleArray;
}

// codes it's [vertex, fragment]
ShaderConstructor.createShader = function (properties , albedo,normal,emission,specular,gloss,alpha,alphaclip, refraction, offset) {

    // the code of every input is gathered in albedo, and nothing can be merged into the shared EMPTY_CODE
    if(albedo === EZShaderLib.EMPTY_CODE)
        albedo = new ShaderCode();

    albedo.merge(normal);
    albedo.merge(emission);
    albedo.merge(specular);
    albedo.merge(gloss);
    albedo.merge(alpha);
    albedo.merge(alphaclip);
    albedo.merge(refraction);
    albedo.merge(offset);


    var vertex_code = this.createVertexCode(properties ,albedo,normal,emission,specular,gloss,alpha,alphaclip, refraction, offset);
    var fragment_code = this.createFragmentCode(properties ,albedo,normal,emission,specular,gloss,alpha,alphaclip, refraction, offset);

    var shader = {};
    shader.vertex_code = vertex_code;
    shader.fragment_code = fragment_code;
    return shader;
}

// Only the value of `code`, a vec3, without light. For the previews of the nodes.
ShaderConstructor.createPreview = function (code) {
    var none = EZShaderLib.EMPTY_CODE;
    return {
        vertex_code: this.createVertexCode({}, code, none, none, none, none, none, none, none, none),
        fragment_code: this.createFragmentCode({}, code, none, none, none, none, none, none, none, none, true)
    };
}

ShaderConstructor.createVertexCode = function (properties ,albedo,normal,emission,specular,gloss,alpha,alphaclip, refraction, offset) {

    var t = EZShaderLib.target;
    var functions = albedo.vertex.writeCalls(true).map(function(item){ return item.code; }).join("");

    // header
    var r = t.vertex_header+
        t.attribute+" vec3 "+t.position+";\n"+
        t.attribute+" vec3 "+t.normal+";\n"+
        t.attribute+" vec2 "+t.uv+";\n";
    if (albedo.vertex.isLineIncluded("v_coord"))
        r += t.vertex_varying+" vec2 v_coord;\n";
    //if (includes["v_normal"] || normal != EZShaderLib.EMPTY_CODE)
        r += t.vertex_varying+" vec3 v_normal;\n";

    r += t.vertex_varying+" vec3 v_pos;\n";
    var has_local_pos = albedo.vertex.isLineIncluded("v_local_pos");
    if (has_local_pos)
        r += t.vertex_varying+" vec3 v_local_pos;\n";
    var has_local_normal = albedo.vertex.isLineIncluded("v_local_normal");
    if (has_local_normal)
        r += t.vertex_varying+" vec3 v_local_normal;\n";
    var has_instance = albedo.vertex.isLineIncluded("v_instance");
    if (has_instance)
        r += t.vertex_varying+" float v_instance;\n";
    var has_screen_pos = albedo.vertex.isLineIncluded("screen_pos");
    if (has_screen_pos)
        r += t.vertex_varying+" vec4 v_clip_pos;\n";
    if (albedo.vertex.isLineIncluded("u_time"))
        r += "uniform float u_time;\n";
    if (albedo.vertex.isLineIncluded("u_frame_time"))
        r += "uniform float u_frame_time;\n";
    //if (includes["u_eye"])
        r += "uniform vec3 "+t.eye+";\n";
    r += t.matrices;
    r += "uniform vec3 u_light_dir;\n";
    r += "uniform vec4 u_light_color;\n";
    r += "uniform float u_alpha_threshold;\n";

    var h = albedo.vertex.getHeader();
    for(var id in h)
        r += h[id];
    r += functions;


    // body
    r += "void main() {\n";
    if (albedo.vertex.isLineIncluded("v_coord"))
        r += "      v_coord = "+t.uv+";\n";
    r += "      v_normal = ("+t.model+" * vec4("+t.normal+", 0.0)).xyz;\n";
    r += "      vec3 pos = "+t.position+";\n";
    if (has_local_normal)
        r += "      v_local_normal = "+t.normal+";\n";
    if (has_instance)
        r += "      v_instance = "+t.instance+";\n";
    if (albedo.vertex.isLineIncluded("depth")){
        r += "      vec4 pos4 = ("+t.model+" * vec4(pos,1.0));\n";
        r += "      float depth = pos4.z / pos4.w;\n";
    }

    // The vertex offset can read the position, so it needs a value before the offset is added. It is written again after that.
    // The includes are not enough to know it: some pieces ask for variables that they only read in the fragment shader.
    var offset_body = offset.vertex.getBody();
    var offset_code = Object.keys(offset_body).map(function(id){ return offset_body[id].str; }).concat(offset.getOutputVar() || "", functions).join("\n");
    var offset_uses_reflection = /\breflected_vector\b/.test(offset_code);
    var offset_uses_view_dir = offset_uses_reflection || /\bview_dir\b/.test(offset_code);
    if (offset_uses_view_dir || /\bv_pos\b/.test(offset_code))
        r += "      v_pos = ("+t.model+" * vec4(pos,1.0)).xyz;\n";
    if (/\bv_local_pos\b/.test(offset_code))
        r += "      v_local_pos = pos;\n";
    if (offset_uses_view_dir)
        r += "      vec3 view_dir = normalize(v_pos - "+t.eye+");\n";
    if (offset_uses_reflection || /\bpixel_normal_ws\b/.test(offset_code))
        r += "      vec3 pixel_normal_ws = normalize(v_normal);\n";
    if (offset_uses_reflection)
        r += "      vec3 reflected_vector = reflect(view_dir, pixel_normal_ws);\n";

    if (/\bscreen_pos\b/.test(offset_code)){
        r += "      vec4 clip_pos = "+t.mvp+" * vec4(pos,1.0);\n";
        r += "      vec2 screen_pos = clip_pos.xy / clip_pos.w * 0.5 + 0.5;\n";
    }

    var body_hash = albedo.vertex.getBody();
    var sorted_map = sortMapByValue(body_hash);
    for(var i in sorted_map){
        r += "      "+sorted_map[i][1].str;
        //console.log(sorted_map[i][1].str +" "+    sorted_map[i][1].order);
    }

    if(offset.getOutputVar()){
        r += "      pos += "+(offset.is_vector ? "" : t.normal+" * ")+offset.getOutputVar()+";\n";
    }



    if (has_local_pos)
        r += "      v_local_pos = pos;\n";
    //if (includes["v_pos"])
    r += "      v_pos = ("+t.model+" * vec4(pos,1.0)).xyz;\n";
    r += "      gl_Position = "+t.mvp+" * vec4(pos,1.0);\n"+
        (has_screen_pos ? "      v_clip_pos = gl_Position;\n" : "")+
        "}\n";

    return r;
}

ShaderConstructor.createFragmentCode = function (properties, albedo,normal,emission,specular,gloss,alpha,alphaclip, refraction, offset, is_unlit) {

    var t = EZShaderLib.target;

    var has_gloss = gloss.fragment.isCodeUsed();
    var has_albedo = albedo.fragment.isCodeUsed();
    var has_normal = normal.fragment.isCodeUsed();
    var has_specular = specular.fragment.isCodeUsed();
    var has_emission = emission.fragment.isCodeUsed();
    var has_gloss = gloss.fragment.isCodeUsed();
    var has_alpha = alpha.fragment.isCodeUsed();
    var has_alphaclip = alphaclip.fragment.isCodeUsed();
    var has_refraction = refraction.fragment.isCodeUsed();


//    var includes = albedo.fragment.includes;
//    for (var line in albedo.fragment.includes) { includes[line] = 1; }
//    for (var line in normal.fragment.includes) { includes[line] = 1; }
//    for (var line in emission.fragment.includes) { includes[line] = 1; }
//    for (var line in specular.fragment.includes) { includes[line] = 1; }
//    for (var line in gloss.fragment.includes) { includes[line] = 1; }
//    for (var line in alpha.fragment.includes) { includes[line] = 1; }
//    for (var line in offset.fragment.includes) { includes[line] = 1; }
    var functions = albedo.fragment.writeCalls(false).map(function(item){ return item.code; }).join("");

    if(albedo.fragment !== EZShaderLib.EMPTY_CODE.fragment && !is_unlit)
        albedo.fragment.addHeaderLine("uniform samplerCube u_cube_default_texture;\n");



    // header
    var r = t.fragment_header;
    if (albedo.fragment.isLineIncluded("v_coord"))
        r += t.fragment_varying+" vec2 v_coord;\n";
    //if (includes["v_normal"] || normal != EZShaderLib.EMPTY_CODE )
        r += t.fragment_varying+" vec3 v_normal;\n";
    //if (includes["v_pos"])
        r += t.fragment_varying+" vec3 v_pos;\n";
    if (albedo.fragment.isLineIncluded("v_local_pos"))
        r += t.fragment_varying+" vec3 v_local_pos;\n";
    if (albedo.fragment.isLineIncluded("v_local_normal"))
        r += t.fragment_varying+" vec3 v_local_normal;\n";
    if (albedo.fragment.isLineIncluded("v_instance"))
        r += t.fragment_varying+" float v_instance;\n";
    if (albedo.fragment.isLineIncluded("screen_pos"))
        r += t.fragment_varying+" vec4 v_clip_pos;\n";
    if (albedo.fragment.isLineIncluded("u_time"))
        r += "uniform float u_time;\n";
    if (albedo.fragment.isLineIncluded("u_frame_time"))
        r += "uniform float u_frame_time;\n";
    //if (includes["u_eye"])
        r += "uniform vec3 "+t.eye+";\n";
    r += "uniform vec4 u_color;\n";
    r += "uniform vec3 u_light_dir;\n";
    r += "uniform vec4 u_light_color;\n";
    r += "uniform float u_alpha_threshold;\n";
    var h = albedo.fragment.getHeader();
    for(var id in h)
        r += h[id];

    // http://www.thetenthplanet.de/archives/1180
    if(albedo.fragment.isLineIncluded("TBN")) {
        r+= "\nmat3 computeTBN(){\n" +
            "      vec3 dp1 = dFdx( v_pos );\n" +
            "      vec3 dp2 = dFdy( v_pos );\n" +
            "      vec2 duv1 = dFdx( v_coord );\n" +
            "      vec2 duv2 = dFdy( v_coord );\n" +
            "      vec3 dp2perp = cross( dp2, v_normal );\n" +
            "      vec3 dp1perp = cross( v_normal, dp1 );\n" +
            "      vec3 tangent = dp2perp * duv1.x + dp1perp * duv2.x;\n" +
            "      vec3 binormal = dp2perp * duv1.y + dp1perp * duv2.y;\n" +
            "      float invmax = inversesqrt( max( dot(tangent,tangent), dot(binormal,binormal) ) );\n" +
            "      return mat3( tangent * invmax, binormal * invmax, v_normal );\n" +
            "}\n\n";
    }
    r += functions;

    r += "void main() {\n";
    r += "      vec3 normal = normalize(v_normal);\n";

    if (albedo.fragment.isLineIncluded("depth"))
        r += "      float depth = gl_FragCoord.z / gl_FragCoord.w;\n";
    if (albedo.fragment.isLineIncluded("screen_pos"))
        r += "      vec2 screen_pos = v_clip_pos.xy / v_clip_pos.w * 0.5 + 0.5;\n";


    //if (albedo.fragment.isLineIncluded("view_dir"))
    r += "      vec3 view_dir = normalize(v_pos - "+t.eye+");\n";
    // constans for light
    r +="      vec3 light_dir = normalize(u_light_dir);\n" +
        "      vec3 half_dir = normalize(view_dir + light_dir);\n";



    if(albedo.fragment.isLineIncluded("TBN")){
        // http://www.thetenthplanet.de/archives/1180
        r+= "      mat3 TBN = computeTBN();\n";
    }



    var body_hash = albedo.fragment.getBody();
    var sorted_map = sortMapByValue(body_hash);
    for(var i in sorted_map){
        r += "      "+sorted_map[i][1].str;
    }

    if(is_unlit)
        return r + "      "+t.output+" = vec4("+albedo.getOutputVar()+", 1.0);\n}";

    if(has_alphaclip) {
        r += "       if ("+alphaclip.getOutputVar()+" < u_alpha_threshold)\n" +
            "      {\n" +
            "           discard;\n" +
            "      }\n";
    }


    if(!has_specular) {
        r += "      float specular_intensity = 1.0;\n";
    } else {
        r +="      float specular_intensity = "+specular.getOutputVar()+";\n";
    }

    if( !has_gloss) {
        r += "      float gloss = 1.0;\n";
    } else{
        r +="      float gloss = "+gloss.getOutputVar()+";\n";
    }


    // diffuse light
    var diffuse_color = albedo.getOutputVar() ? albedo.getOutputVar()+".xyz" : "vec3(1.0)"; // white if there is no albedo
    r +="      vec3 diffuse_color = "+diffuse_color+";\n" +
        "      float lambertian = max(dot(light_dir,normal), 0.0);\n" +
        "      vec3 diffuse_light = lambertian * vec3(1.0);\n"; // vec3(1.0) is the light color

    //ambient light
    r +="      float ambient_intensity = 0.2;\n" +
        "      vec3 ambient_light =  vec3(1.0) * ambient_intensity;\n";


    //specular color
    r +="      vec3 reflect_dir = reflect(light_dir, normal);\n" +
        "      float spec_angle = max(dot(reflect_dir, view_dir), 0.0);\n" +
        "      float specular_light = pow(spec_angle, gloss) * specular_intensity;\n" +
        "      vec3 specular_color = u_light_color.xyz * specular_light;\n"; // vec3(1.0) is the light color

//    // reflections
//    r +="      vec3 reflected_vector2 = reflect(view_dir,normal);\n" +
//        "      float fresnel_dot = dot(normal, -view_dir);\n" +
//        "      vec4 env_color = textureCube(u_cube_default_texture, reflected_vector2);\n" +
//        "      float w = pow( 1.0 - clamp(0.0,fresnel_dot,1.0), 5.0);\n" +
//        "      vec4 reflection_color = env_color * w;\n";

    if(has_refraction){
        r += "      vec3 refraction_vec = refract(view_dir,normal, 1.0 / "+refraction.getOutputVar()+");\n" +
             "      vec3 refraction_color = "+t.sampleCube("u_cube_default_texture", "refraction_vec")+".xyz;\n";
    } else {
        r += "      vec3 refraction_color = vec3(0.0);\n";
    }
    // emission color
    if( !has_emission){
        r += "      vec3 emission = vec3(0.0);\n";
    } else {
        r +="      vec3 emission = "+emission.getOutputVar()+".xyz;\n";
    }

//    // specular light
//    r +="      vec3 pixel_normal_ws = normal;\n" +
//        "      vec3 reflected_vector = reflect(view_dir,pixel_normal_ws);\n" +
//        "      vec4 specular_color = textureCube(u_cube_default_texture, reflected_vector);\n" +
//        "      float w = pow( 1.0 - max(0.0, dot(normal, -view_dir)), 2.0);\n" +
//
//        "      vec3 ambient_light = ambient_color * ("+albedo.getOutputVar()+").xyz;\n" +
//        "      vec3 diffuse_reflection = lambertian *("+albedo.getOutputVar()+").xyz;\n" +
//        "      vec3 specular_reflection =   mix( diffuse_reflection, vec3(1.0), w) ;\n"; // vec3(1.0 is the light color)
    //specular_color * specular * specular_intensity

    var alpha_value = has_alpha ? alpha.getOutputVar() : "1.0";

    r +="      "+t.output+" = vec4( emission + refraction_color +"+ /*reflection_color.xyz +*/ " specular_color + (ambient_light + diffuse_light) * diffuse_color, "+ alpha_value +" );\n" +
        "}";

    return r;
}
