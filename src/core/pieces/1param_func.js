import { CodePiece } from '../code_piece.js';
import { ShaderCode } from '../shader_code.js';
import { EZShaderLib } from '../shaderlib.js';

function P1ParamFunc (type, name) {
    this.type = type;
    this.name = name;
    this.id = "1paramfunc";
    this.includes = {};
}

P1ParamFunc.prototype.getVertexCode = function (out_var, a, scope, out_type, in_type) {
    if(scope == CodePiece.VERTEX || scope == CodePiece.BOTH){
        var code = EZShaderLib.target.declare(out_type || this.type, out_var, EZShaderLib.target.call(this.name, [a], in_type));
        return code;
    }
    return "";
}

P1ParamFunc.prototype.getFragmentCode = function (out_var, a, scope, out_type, in_type) {
    if(scope == CodePiece.FRAGMENT || scope == CodePiece.BOTH){
        var code = EZShaderLib.target.declare(out_type || this.type, out_var, EZShaderLib.target.call(this.name, [a], in_type));
        return code;
    }
    return "";
}


/**
 * @param {out_var} name of the output var
 *  @param {a} value a in the function
 *  @param {b} value a in the function
 *  @param {scope} either CodePiece.BOTH CodePiece.FRAGMENT CodePiece.VERTEX
 *  @param {in_type} "float" if there is no vector in the inputs
 *  @param {out_type} in case the output var type has to be defined in run time example "vec3"
 */
P1ParamFunc.prototype.getCode = function (params) {
    var out_var = params.out_var;
    var a = params.a;
    var scope = params.scope;
    var out_type = params.out_type;
    var in_type = params.in_type;
    var order = params.hasOwnProperty("order") ? params.order : Number.MAX_VALUE;

    var vertex = new CodePiece(order);
    vertex.setBody(this.getVertexCode(out_var, a, scope, out_type, in_type));
    vertex.setIncludesFromMap(this.includes);

    var fragment = new CodePiece(order);
    fragment.setBody(this.getFragmentCode(out_var, a, scope, out_type, in_type));
    fragment.setIncludesFromMap(this.includes );

    return new ShaderCode(vertex, fragment, out_var);
}

// https://www.khronos.org/files/webgl/webgl-reference-card-1_0.pdf
// undefined means T
EZShaderLib.CodeLib["length"] = new P1ParamFunc ("float", "length");
EZShaderLib.CodeLib["exp2"] = new P1ParamFunc (undefined, "exp2");
EZShaderLib.CodeLib["sin"] = new P1ParamFunc (undefined, "sin");
EZShaderLib.CodeLib["normalize"] = new P1ParamFunc (undefined, "normalize");
EZShaderLib.CodeLib["cos"] = new P1ParamFunc (undefined, "cos");
EZShaderLib.CodeLib["tan"] = new P1ParamFunc (undefined, "tan");
EZShaderLib.CodeLib["asin"] = new P1ParamFunc (undefined, "asin");
EZShaderLib.CodeLib["acos"] = new P1ParamFunc (undefined, "acos");
EZShaderLib.CodeLib["atan"] = new P1ParamFunc (undefined, "atan");
EZShaderLib.CodeLib["abs"] = new P1ParamFunc (undefined, "abs");
EZShaderLib.CodeLib["sign"] = new P1ParamFunc (undefined, "sign");
EZShaderLib.CodeLib["floor"] = new P1ParamFunc (undefined, "floor");
EZShaderLib.CodeLib["ceil"] = new P1ParamFunc (undefined, "ceil");
EZShaderLib.CodeLib["sqrt"] = new P1ParamFunc (undefined, "sqrt");
EZShaderLib.CodeLib["log"] = new P1ParamFunc (undefined, "log");
EZShaderLib.CodeLib["fract"] = new P1ParamFunc (undefined, "fract");
EZShaderLib.CodeLib["fwidth"] = new P1ParamFunc (undefined, "fwidth");
// there are no derivatives in the vertex shader, so it is zero there
EZShaderLib.CodeLib["fwidth"].getVertexCode = function (out_var, a, scope, out_type) {
    if(scope == CodePiece.VERTEX || scope == CodePiece.BOTH)
        return EZShaderLib.target.declare(out_type, out_var, EZShaderLib.target.operation("-", a, a));
    return "";
}
