import { CodePiece, EZShaderLib } from '../../core/index.js';
import { LiteGraph } from '../helpers.js';

export function LGraph3ParamNode()
{
    this.addShaderOutput("Result","", this.getOutputTypes(), this.getOutputExtraInfo() );
    this.addShaderInput("A","", this.getInputTypesA(), this.getInputExtraInfoA());
    this.addShaderInput("B","", this.getInputTypesB(), this.getInputExtraInfoB());
    this.addShaderInput("C","", this.getInputTypesC(), this.getInputExtraInfoC());
    this.shader_piece = EZShaderLib.CodeLib[this.getCodeName()]; // hardcoded for testing

}

LGraph3ParamNode.prototype.constructor = LGraph3ParamNode;

LGraph3ParamNode.prototype.onExecute = function()
{
    //this.processNodePath();
}

LGraph3ParamNode.prototype.processInputCode = function(scope)
{
    this.codes = []; // without its inputs the node has no code

    var output_code = EZShaderLib.EMPTY_CODE;

    var code_A = this.getInputCode(0) || this.onGetNullCode(0, scope);
    var code_B = this.getInputCode(1) || this.onGetNullCode(1, scope);
    var code_C = this.getInputCode(2) || this.onGetNullCode(2, scope);
    if(code_A && code_B && code_C){
        // (out_var, a, b, c, scope, out_type)

        var vars = this.convertInputs([code_A.getOutputVar(), code_B.getOutputVar(), code_C.getOutputVar()]);
        output_code = this.codes[0] = this.shader_piece.getCode(
                { out_var:this.getVarName(this.getCodeName()),
                    a:vars[0],
                    b:vars[1],
                    c:vars[2],
                    scope:scope,
                    out_type:this.getOutputType(),
                    order:this.order
                }); // output var must be fragment
        // if the alpha is an input, otherwise hardcoded
        // we need to set the order into the code so the lines set up correctly
        output_code.setOrder(this.order);

        if(code_C){
            output_code.merge(code_C);
        }
        output_code.merge(code_A);
        output_code.merge(code_B);
    }


}

//LGraph3ParamNode.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//    var input2 = this.getInputNodePath(1);
//    var input3 = this.getInputNodePath(2);
//    this.mergePaths(input1,input2);
//    this.mergePaths(input1,input3);
//    this.insertIntoPath(input1);
//
//    this.node_path[0] = input1;
//
//}


LGraph3ParamNode.prototype.getOutputTypes = function()
{
    return this.output_types ? this.output_types :  this.T_out_types;
}

LGraph3ParamNode.prototype.getInputTypesA = function()
{
    return this.intput_typesA ? this.intput_typesA :  this.T_in_types;
}

LGraph3ParamNode.prototype.getInputTypesB = function()
{
    return this.intput_typesB ? this.intput_typesB :  this.T_in_types;
}

LGraph3ParamNode.prototype.getInputTypesC = function()
{
    return this.intput_typesC ? this.intput_typesC :  this.T_in_types;
}

LGraph3ParamNode.prototype.getOutputType = function()
{
    var obj = this.output_types ? this.output_types :  this.T_out_types;
    var string_type = LiteGraph.getOtputTypeFromMap(obj);
    return string_type;
}

LGraph3ParamNode.prototype.getScope = function()
{
    return CodePiece.FRAGMENT; // TODO need to really check the scope
}

LGraph3ParamNode.prototype.getCodeName = function()
{
    return this.code_name;
}

LGraph3ParamNode.prototype.getInputExtraInfoA = function()
{
    return this.in_extra_infoA;
}

LGraph3ParamNode.prototype.getInputExtraInfoB = function()
{
    return this.in_extra_infoB;
}

LGraph3ParamNode.prototype.getInputExtraInfoC = function()
{
    return this.in_extra_infoC;
}

LGraph3ParamNode.prototype.getOutputExtraInfo = function()
{
    return this.out_extra_info;
}


//LiteGraph.registerNodeType("texture/reflect", LGraphReflect);
