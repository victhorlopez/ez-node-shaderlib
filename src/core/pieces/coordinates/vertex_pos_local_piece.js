import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';

// The position in the space of the object, so it does not change when the object moves. As with v_pos, the vertex offset
// reads the position before it is moved, and the fragment shader the final one.
export var PVertexPosLocal = {};

PVertexPosLocal.id = "vertex_pos_local";
PVertexPosLocal.includes = {v_local_pos:1};

PVertexPosLocal.getCode = function (params) {
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var vertex = new CodePiece(order);
    vertex.setIncludesFromMap(PVertexPosLocal.includes);
    var fragment = new CodePiece(order);
    fragment.setIncludesFromMap(PVertexPosLocal.includes);
    return new ShaderCode(vertex, fragment, "v_local_pos");
}
