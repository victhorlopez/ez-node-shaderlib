import { CodePiece, EZShaderLib } from '../../core/index.js';
import { LiteGraph } from '../helpers.js';

export function LGraph1ParamNode()
{
    this.addShaderOutput("result","", this.getOutputTypes(), this.getOutputExtraInfo() );
    this.addShaderInput("A","", this.getInputTypes(), this.getInputExtraInfo());
    this.shader_piece = EZShaderLib.CodeLib[this.getCodeName()]; // hardcoded for testing

}

LGraph1ParamNode.prototype.constructor = LGraph1ParamNode;


LGraph1ParamNode.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraph1ParamNode.prototype.processNodePath = function()
//{
//    var input = this.getInputNodePath(0);
//    this.insertIntoPath(input);
//    this.node_path[0] = input;
//}


LGraph1ParamNode.prototype.processInputCode = function(scope, priority_modifier)
{
    this.codes = []; // without its inputs the node has no code

    var code_A = this.getInputCode(0); // normal

    if(code_A){
        // (output, incident, normal)
        var output_code = this.codes[0] = this.shader_piece.getCode(
            { out_var:this.getVarName(this.getCodeName()),
                a:code_A.getOutputVar(),
                scope:scope,
                out_type:this.getOutputType(),
                in_type:this.getConnectedType(0),
                order:this.order
            }
        ); // output var must be fragment
        output_code.merge(code_A);
    }

}

LGraph1ParamNode.prototype.getOutputType = function()
{
    var obj = this.output_types ? this.output_types :  this.T_out_types;
    var string_type = LiteGraph.getOtputTypeFromMap(obj);
    return string_type;
}


LGraph1ParamNode.prototype.getOutputTypes = function()
{
    return this.output_types ? this.output_types :  this.T_out_types;
}

LGraph1ParamNode.prototype.getInputTypes = function()
{
    return this.intput_types ? this.intput_types :  this.T_in_types;
}

LGraph1ParamNode.prototype.getScope = function()
{
    return CodePiece.FRAGMENT; // TODO need to really check the scope
}

LGraph1ParamNode.prototype.getCodeName = function()
{
    return this.code_name;
}

LGraph1ParamNode.prototype.getInputExtraInfo = function()
{
    return this.in_extra_info;
}

LGraph1ParamNode.prototype.getOutputExtraInfo = function()
{
    return this.out_extra_info;
}

//LiteGraph.registerNodeType("texture/reflect", LGraphReflect);
