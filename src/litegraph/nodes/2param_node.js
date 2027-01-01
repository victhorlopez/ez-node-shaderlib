import { CodePiece, EZShaderLib } from '../../core/index.js';
import { LiteGraph } from '../helpers.js';

export function LGraph2ParamNode()
{
    this.addShaderOutput("Result","", this.getOutputTypes(), this.getOutputExtraInfo() );
    this.addShaderInput("A","", this.getInputTypesA(), this.getInputExtraInfoA());
    this.addShaderInput("B","", this.getInputTypesB(), this.getInputExtraInfoB());
    this.shader_piece = EZShaderLib.CodeLib[this.getCodeName()];


}

LGraph2ParamNode.prototype.constructor = LGraph2ParamNode;


LGraph2ParamNode.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraph2ParamNode.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//    var input2 = this.getInputNodePath(1);
//    this.mergePaths(input1,input2);
//    this.insertIntoPath(input1);
//    this.node_path[0] = input1;
//}


LGraph2ParamNode.prototype.processInputCode = function(scope)
{
    this.codes = []; // without its inputs the node has no code
    var output_code = EZShaderLib.EMPTY_CODE;

    var code_A = this.getInputCode(0) || this.onGetNullCode(0, scope);
    var code_B = this.getInputCode(1) || this.onGetNullCode(1 , scope);
    if(code_A && code_B){
        var vars = this.convertInputs([code_A.getOutputVar(), code_B.getOutputVar()]);
        // (out_var, a, b, c, scope, out_type)
        output_code = this.codes[0] = this.shader_piece.getCode(
            { out_var:this.getVarName(this.getCodeName()),
            a:vars[0],
            b:vars[1],
            scope:scope,
            out_type:this.getOutputType(),
            in_type:this.getConnectedType(0) == "float" ? this.getConnectedType(1) : this.getConnectedType(0),
            order:this.order
            }); // output var must be fragment
        // if the alpha is an input, otherwise hardcoded
        output_code.merge(code_A);
        output_code.merge(code_B);
    }

}

LGraph2ParamNode.prototype.getOutputTypes = function()
{
    return this.output_types ? this.output_types :  this.T_out_types;
}

LGraph2ParamNode.prototype.getInputTypesA = function()
{
    return this.intput_typesA ? this.intput_typesA :  this.T_in_types;
}

LGraph2ParamNode.prototype.getInputTypesB = function()
{
    return this.intput_typesB ? this.intput_typesB :  this.T_in_types;
}


LGraph2ParamNode.prototype.getOutputType = function()
{
    var obj = this.output_types ? this.output_types :  this.T_out_types;
    var string_type = LiteGraph.getOtputTypeFromMap(obj);
    return string_type;
}

LGraph2ParamNode.prototype.getScope = function()
{
    return CodePiece.FRAGMENT; // TODO need to really check the scope
}

LGraph2ParamNode.prototype.getCodeName = function()
{
    return this.code_name;
}

LGraph2ParamNode.prototype.getInputExtraInfoA = function()
{
    return this.in_extra_infoA;
}

LGraph2ParamNode.prototype.getInputExtraInfoB = function()
{
    return this.in_extra_infoB;
}


LGraph2ParamNode.prototype.getOutputExtraInfo = function()
{
    return this.out_extra_info;
}


//LiteGraph.registerNodeType("texture/reflect", LGraphReflect);
