import { CodePiece } from '../code_piece.js';
import { ShaderCode } from '../shader_code.js';
import { EZShaderLib } from '../shaderlib.js';

export function PIf () {
    this.id = "if";
    this.includes = {};
}

PIf.prototype.getVertexCode = function (out_type, out_var, a,b,gt,lt,eq,gt_out,lt_out,eq_out,scope) {
    if(scope == CodePiece.VERTEX || scope == CodePiece.BOTH){
        return EZShaderLib.target.branch(out_type, out_var, a, b, [gt, lt, eq], [gt_out, lt_out, eq_out]);
    }
    return "";
}

PIf.prototype.getFragmentCode = function (out_type, out_var, a,b,gt,lt,eq,gt_out,lt_out,eq_out,scope) {
    if(scope == CodePiece.FRAGMENT || scope == CodePiece.BOTH){
        return EZShaderLib.target.branch(out_type, out_var, a, b, [gt, lt, eq], [gt_out, lt_out, eq_out]);
    }
    return "";
}


PIf.prototype.getCode = function (params) {
    var out_var = params.out_var;
    var out_type = params.out_type;
    var a = params.a;
    var b = params.b;
    var gt = params.gt;
    var lt = params.lt;
    var eq = params.eq;
    var gt_out = params.gt_out;
    var lt_out = params.lt_out;
    var eq_out = params.eq_out;
    var scope = params.scope;
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;

    var vertex = new CodePiece(order);
    vertex.setBody(this.getVertexCode(out_type, out_var, a,b,gt,lt,eq,gt_out,lt_out,eq_out, scope));
    vertex.setIncludesFromMap(this.includes);

    var fragment = new CodePiece(order);
    fragment.setBody(this.getFragmentCode(out_type, out_var, a,b,gt,lt,eq,gt_out,lt_out,eq_out,scope));
    fragment.setIncludesFromMap(this.includes );

    return new ShaderCode(vertex, fragment, out_var);
}
