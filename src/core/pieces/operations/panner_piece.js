import { CodePiece } from '../../code_piece.js';
import { ShaderCode } from '../../shader_code.js';
import { EZShaderLib } from '../../shaderlib.js';

export function PPanner () {
    this.id = "panner";
    this.includes = {u_time:1};
}

PPanner.prototype.getVertexCode = function (out_var, input, time, dx, dy, scope, out_type) {
    var time = time == "" ? "u_time" : time;
    if(scope == CodePiece.VERTEX || scope == CodePiece.BOTH){
        return EZShaderLib.target.panner(out_type, out_var, input, dx, dy, time);
    }
    return "";
}

PPanner.prototype.getFragmentCode = function (out_var, input, time, dx, dy, scope, out_type) {
    var time = time == "" ? "u_time" : time;
    if(scope == CodePiece.FRAGMENT || scope == CodePiece.BOTH){
        return EZShaderLib.target.panner(out_type, out_var, input, dx, dy, time);
    }
    return "";
}



PPanner.prototype.getCode = function ( params) {
    //out_var, input, time, dx, dy, scope, out_type
    var out_var = params.out_var;
    var input = params.input;
    var time = params.time;
    var dx = params.dx;
    var dy = params.dy;
    var scope = params.scope;
    var out_type = params.out_type;
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;

    var vertex = new CodePiece(order);
    vertex.setBody(this.getVertexCode(out_var, input, time, dx, dy, scope, out_type));
    vertex.setIncludesFromMap(this.includes);

    var fragment = new CodePiece(order);
    fragment.setBody(this.getFragmentCode(out_var, input, time, dx, dy, scope, out_type));
    fragment.setIncludesFromMap(this.includes );

    return new ShaderCode(vertex, fragment, out_var);
}
