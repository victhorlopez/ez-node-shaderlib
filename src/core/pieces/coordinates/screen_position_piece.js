import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';

// Where the surface is seen in the image, from 0 to 1. It is calculated with the camera and not with the size of the canvas, so it
// is also right when only a part of it is drawn.
export var PScreenPosition = {};

PScreenPosition.id = "screen_position";
PScreenPosition.includes = {screen_pos:1};

PScreenPosition.getCode = function (params) {
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;
    var vertex = new CodePiece(order);
    vertex.setIncludesFromMap(PScreenPosition.includes);
    var fragment = new CodePiece(order);
    fragment.setIncludesFromMap(PScreenPosition.includes);
    return new ShaderCode(vertex, fragment, "screen_pos");
}
