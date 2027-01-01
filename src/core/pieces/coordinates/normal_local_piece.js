import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';

// The normal of the mesh in the space of the object, in both shaders. The vertex offset does not change it.
export var PNormalLocal = {};

PNormalLocal.id = "normal_local";
PNormalLocal.includes = {v_local_normal:1};

PNormalLocal.getCode = function (params) {
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var vertex = new CodePiece(order);
    vertex.setIncludesFromMap(PNormalLocal.includes);
    var fragment = new CodePiece(order);
    fragment.setIncludesFromMap(PNormalLocal.includes);
    return new ShaderCode(vertex, fragment, "v_local_normal");
}
