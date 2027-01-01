import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';
import { EZShaderLib } from '../../shaderlib.js';

export var PTextureSample = {};

PTextureSample.id = "texture_sample";
// Not a property of PTextureSample: the graphs are saved with a copy of it, and loading them would overwrite the includes
var texture_sample_includes = {v_pos:1, v_coord:1, camera_to_pixel_ws:1, u_eye:1};

PTextureSample.getVertexCode = function (output, input, texture_id, texture_type, scope, order) {
    var code = new CodePiece(order);
    var code_str = "";
    code.setIncludesFromMap(texture_sample_includes);
    if(scope == CodePiece.VERTEX) {
        code_str = EZShaderLib.target.declare("vec4", output, EZShaderLib.target.sample2D(texture_id, input));
        code.addHeaderLine("uniform sampler2D "+texture_id+";\n");
    }
    code.setBody(code_str);
    return code;
}

PTextureSample.getFragmentCode = function (output, input, texture_id, texture_type, scope, order) {
    input = input || "v_coord";
    var code = new CodePiece(order);

    var code_str = "";
    if(scope == CodePiece.FRAGMENT) {
        code.addHeaderLine("uniform sampler2D " + texture_id + ";\n");
        // only tangent space normal maps need the TBN matrix
        if(texture_type == EZShaderLib.TANGENT_MAP)
            code.setIncludesFromMap({TBN:1});
        code_str = EZShaderLib.target.readTexture(output, texture_id, input, texture_type);
    }
//    else if( texture_type == EZShaderLib.BUMP_MAP){
//        code_str += "      const vec2 size = vec2(2.0,0.0);\n" +
//                    "      const ivec3 off = ivec3(-1,0,1);\n" +
//                    "      float s11 = "+output+".x;\n" +
//                    "      float s01 = textureOffset("+texture_id+", v_coord, off.xy).x;\n" +
//                    "      float s21 = textureOffset("+texture_id+", v_coord, off.zy).x;\n" +
//                    "      float s10 = textureOffset("+texture_id+", v_coord, off.yx).x;\n" +
//                    "      float s12 = textureOffset("+texture_id+", v_coord, off.yz).x;\n" +
//                    "      vec3 va = normalize(vec3(size.xy,s21-s01));\n" +
//                    "      vec3 vb = normalize(vec3(size.yx,s12-s10));\n" +
//                    "      "+output+" = vec4( cross(va,vb), s11 );\n";
//
//        code.setIncludesFromMap(texture_sample_includes);
//    }

    code.setIncludesFromMap(texture_sample_includes);
    code.setBody(code_str);

    return code;
}


PTextureSample.getCode = function (params) {
    //output, input, texture_id, texture_type, scope
    var out_var = params.out_var;
    var input = params.input;
    var texture_id = params.texture_id;
    var texture_type = params.texture_type;
    var scope = params.scope;
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;

    var vertex = this.getVertexCode(out_var, input, texture_id, texture_type, scope , order);

    var fragment = this.getFragmentCode(out_var, input, texture_id, texture_type, scope, order);

    return new ShaderCode(vertex, fragment, out_var);
}
