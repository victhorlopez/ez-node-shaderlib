import { EZShaderLib, PVecToVec } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

//Constant
function LGraphVecToVec()
{
    this.addShaderInput("vec","", null, {types_list: {float:1, vec3:1, vec4:1, vec2:1},  use_t:1});
    this.addShaderOutput("number","float", {float:1});
    this.addShaderOutput("vec2","vec2", {vec2:1});
    this.addShaderOutput("vec3","vec3",  {vec3:1});
    this.addShaderOutput("vec4","vec4", {vec4:1});

    this.shader_piece = new PVecToVec();

}

LGraphVecToVec.title = "VecToVec";
LGraphVecToVec.desc = "Changes the size of a vector";


LGraphVecToVec.prototype.onExecute = function()
{
    //this.processNodePath();
}
//
//LGraphVecToVec.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//
//
//    this.insertIntoPath(input1);
//
//
//    this.node_path[0] = input1;
//    this.node_path[1] = input1;
//    this.node_path[2] = input1;
//    this.node_path[3] = input1;
//
//
//}

LGraphVecToVec.prototype.processInputCode = function(scope)
{

    var v = this.getInputCode(0) || EZShaderLib.EMPTY_CODE;

    var output_code = this.codes[0] = this.shader_piece.getCode(
        {   out_var:this.getVarName("float"),
            out_type:"float",
            in_type:this.getInputType(),
            a: v.getOutputVar() || "0.0",
            scope:scope,
            order:this.order
        });
    output_code.merge(v);

    output_code = this.codes[1] = this.shader_piece.getCode(
        {   out_var:this.getVarName("vec2"),
            out_type:"vec2",
            in_type:this.getInputType(),
            a: v.getOutputVar() || "0.0",
            scope:scope,
            order:this.order
        });
    output_code.merge(v);

    output_code = this.codes[2] = this.shader_piece.getCode(
        {   out_var:this.getVarName("vec3"),
            out_type:"vec3",
            in_type:this.getInputType(),
            a: v.getOutputVar() || "0.0",
            scope:scope,
            order:this.order
        });
    output_code.merge(v);

    output_code = this.codes[3] = this.shader_piece.getCode(
        {   out_var:this.getVarName("vec4"),
            out_type:"vec4",
            in_type:this.getInputType(),
            a: v.getOutputVar() || "0.0",
            scope:scope,
            order:this.order
        });
    output_code.merge(v);

}


LGraphVecToVec.prototype.getInputType = function()
{
    var obj = this.T_in_types;
    var string_type = LiteGraph.getOtputTypeFromMap(obj);
    return string_type;
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphVecToVec.title , LGraphVecToVec);
