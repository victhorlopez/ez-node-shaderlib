import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';
import { EZShaderLib } from '../../shaderlib.js';

export var PTextureSampleCube = {};

PTextureSampleCube.id = "texture_sample_cube";
PTextureSampleCube.includes = {};

PTextureSampleCube.getVertexCode = function (output, input, texture_id, scope, is_sharp) {
    if(EZShaderLib.target.cubes_in_vertex && scope == CodePiece.VERTEX)
        return this.getFragmentCode(output, input, texture_id, scope, is_sharp);
    return "";
}

PTextureSampleCube.getFragmentCode = function (output, input, texture_id, scope, is_sharp) {
    if(!input)
        throw("input for sample cube not defined")
    var code = EZShaderLib.target.declare("vec4", output, EZShaderLib.target.sampleCube(texture_id, input, is_sharp));
    return code;
}


PTextureSampleCube.getCode = function (params) {
    var out_var = params.out_var;
    var input = params.input;
    var texture_id = params.texture_id;
    var scope = params.scope;
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var vertex = new CodePiece(order);
    vertex.setBody(this.getVertexCode(out_var, input, texture_id, scope, params.is_sharp));
    if(EZShaderLib.target.cubes_in_vertex)
        vertex.addHeaderLine("uniform samplerCube "+texture_id+";\n");
    vertex.setIncludesFromMap(PTextureSampleCube.includes);

    var fragment = new CodePiece(order);
    fragment.setBody(this.getFragmentCode(out_var, input, texture_id, scope, params.is_sharp));
    fragment.addHeaderLine("uniform samplerCube "+texture_id+";\n");
    fragment.setIncludesFromMap(PTextureSampleCube.includes);

    return new ShaderCode(vertex, fragment, out_var);
}
