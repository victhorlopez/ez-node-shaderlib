import { LGraphNode } from '../../litegraph.js';
import { EZShaderLib, PIf, ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

//Constant
function LGraphIf()
{
    this._ctor(LGraphIf.title);
    this.addShaderOutput("result","", null, {types_list: {float:1, vec3:1, vec4:1, vec2:1},  use_t:1});
    this.addShaderInput("A","float", {float:1}); // glsl can only compare floats
    this.addShaderInput("B","float", {float:1});
    this.addShaderInput("A>B","", null, {types_list: {float:1, vec3:1, vec4:1, vec2:1},  use_t:1});
    this.addShaderInput("A<B","", null, {types_list: {float:1, vec3:1, vec4:1, vec2:1},  use_t:1});
    this.addShaderInput("A==B","", null, {types_list: {float:1, vec3:1, vec4:1, vec2:1},  use_t:1});

    this.shader_piece = new PIf();
}

LGraphIf.title = "If";
LGraphIf.desc = "Chooses a value comparing A and B";


LGraphIf.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraphIf.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//    var input2 = this.getInputNodePath(1);
//    var input3 = this.getInputNodePath(2);
//    var input4 = this.getInputNodePath(3);
//    var input5 = this.getInputNodePath(4);
//
//    this.mergePaths(input1,input2);
//    this.mergePaths(input1,input3);
//    this.mergePaths(input1,input4);
//    this.mergePaths(input1,input5);
//    this.insertIntoPath(input1);
//
//
//    this.node_path[0] = input1;
//
//
//}

LGraphIf.prototype.processInputCode = function(scope)
{
    var A = this.getInputCode(0) || EZShaderLib.EMPTY_CODE;
    var B = this.getInputCode(1) || EZShaderLib.EMPTY_CODE;
    var gt = this.getInputCode(2) || EZShaderLib.EMPTY_CODE;
    var lt = this.getInputCode(3) || EZShaderLib.EMPTY_CODE;
    var eq = this.getInputCode(4) || EZShaderLib.EMPTY_CODE;


    // the code of every input is gathered in A, and nothing can be merged into the shared EMPTY_CODE
    if(A === EZShaderLib.EMPTY_CODE)
        A = new ShaderCode();

    A.merge(B);
    var gt_str = "", lt_str = "", eq_str = "";
    if(!EZShaderLib.target.has_branches){ // everything is written before
        A.merge(gt);
        A.merge(lt);
        A.merge(eq);
    } else {
        gt_str = A.partialMerge(gt);
        lt_str = A.partialMerge(lt);
        eq_str = A.partialMerge(eq);
    }



    var out_type = this.getOutputType();
    var zero = out_type+"(0.0)"; // for the results that are not connected
    var output_code = this.codes[0] = this.shader_piece.getCode(
        {
            out_var:this.getVarName("if"),
            out_type: out_type,
            a: A.getOutputVar() || "0.0",
            b: B.getOutputVar() || "0.0",
            gt_out: gt.getOutputVar() || zero,
            lt_out: lt.getOutputVar() || zero,
            eq_out: eq.getOutputVar() || zero,
            gt: gt_str[scope -1],
            lt: lt_str[scope -1],
            eq: eq_str[scope -1],
            scope:scope,
            order:this.order
        });

    output_code.merge(A);

}

LGraphIf.prototype.getOutputType = function()
{
    var obj = this.output_types ? this.output_types :  this.T_out_types;
    var string_type = LiteGraph.getOtputTypeFromMap(obj);
    return string_type;
}

// graphs saved before A and B were limited to floats still carry the vector types
LGraphIf.prototype.configure = function(info)
{
    LGraphNode.prototype.configure.call(this, info);
    this.inputs[0].types = {float:1};
    this.inputs[1].types = {float:1};
}

LiteGraph.registerShaderNodeType("math/"+LGraphIf.title , LGraphIf);
