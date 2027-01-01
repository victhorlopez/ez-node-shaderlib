import { CodePiece } from '../code_piece.js';
import { ShaderCode } from '../shader_code.js';

// The number of the copy of the mesh that is being drawn, from 0. It is always 0 if there is only one.
export var PInstanceID = {};

PInstanceID.id = "instance_id";
PInstanceID.includes = {v_instance:1};

PInstanceID.getCode = function (params) {
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var vertex = new CodePiece(order);
    vertex.setIncludesFromMap(PInstanceID.includes);
    var fragment = new CodePiece(order);
    fragment.setIncludesFromMap(PInstanceID.includes);
    return new ShaderCode(vertex, fragment, "v_instance");
}
