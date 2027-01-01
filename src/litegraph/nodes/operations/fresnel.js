import { EZShaderLib, PFresnel } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

//UVS
function LGraphFresnel()
{
    this.addShaderOutput("result","float", {float:1});
    this.addShaderInput("normal","vec3", {vec3:1,vec4:1});
    this.addShaderInput("exp","float", {float:1});

    this.shader_piece = new PFresnel(); // hardcoded for testing

}

LGraphFresnel.title = "Fresnel";
LGraphFresnel.desc = "How much the surface is seen from its side: 0 in front and 1 at the edges";


LGraphFresnel.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraphFresnel.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//    var input2 = this.getInputNodePath(1);
//    this.mergePaths(input1,input2);
//    this.insertIntoPath(input1);
//    this.node_path[0] = input1;
//}


LGraphFresnel.prototype.processInputCode = function(scope)
{

    var code_normal = this.getInputCode(0) || EZShaderLib.EMPTY_CODE;
    var code_exp = this.getInputCode(1) || EZShaderLib.EMPTY_CODE;

    //(out_var, input, dx, dy, scope, out_type)

    var normal = code_normal.getOutputVar();
    if(normal && this.getConnectedType(0) == "vec4")
        normal += ".xyz";

    var output_code = this.codes[0] = this.shader_piece.getCode(
        {
            out_var:this.getVarName("fresnel"),
            normal:normal,
            exp:code_exp.getOutputVar(),
            scope:scope,
            order:this.order
        });

    if(code_normal != EZShaderLib.EMPTY_CODE)
        output_code.merge(code_normal);
    output_code.merge(code_exp);


}

//LGraphFresnel.prototype.onGetNullCode = function(slot, scope)
//{
//
//
//}

LiteGraph.registerShaderNodeType("math/"+LGraphFresnel.title, LGraphFresnel);
