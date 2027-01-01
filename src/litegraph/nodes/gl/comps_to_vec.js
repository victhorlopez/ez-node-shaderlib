import { EZShaderLib, PConstant } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

//Constant
function LGraphCompsToVec()
{
    this.output_array_types = [ "" , "float","vec2", "vec3" , "vec4"];
    this.addShaderOutput("result","");
    this.addShaderInput("x","", {float:1});
    this.addShaderInput("y","", {float:1});
    this.addShaderInput("z","", {float:1});
    this.addShaderInput("v","", {float:1});

    this.shader_piece = new PConstant("vec4");

}

LGraphCompsToVec.title = "CompsToVec";
LGraphCompsToVec.desc = "Joins numbers in a vector";


LGraphCompsToVec.prototype.onExecute = function()
{
    //this.processNodePath();
}

//LGraphCompsToVec.prototype.processNodePath = function()
//{
//    var input1 = this.getInputNodePath(0);
//    var input2 = this.getInputNodePath(1);
//    var input3 = this.getInputNodePath(2);
//    var input4 = this.getInputNodePath(3);
//
//    this.mergePaths(input1,input2);
//    this.mergePaths(input1,input3);
//    this.mergePaths(input1,input4);
//    this.insertIntoPath(input1);
//
//
//    this.node_path[0] = input1;
//
//
//}

// size of the vector, up to the last connected input
LGraphCompsToVec.prototype.getSize = function()
{
    for(var i = this.inputs.length - 1; i >= 0; i--)
        if(this.inputs[i].link != null)
            return i + 1;
    return 0;
}

LGraphCompsToVec.prototype.processInputCode = function(scope)
{
    var size = this.getSize();
    var type = size < 2 ? "float" : "vec"+size;
    var codes = [];
    var vars = [];
    for(var i = 0; i < Math.max(size, 1); i++){
        codes[i] = this.getInputCode(i) || EZShaderLib.EMPTY_CODE;
        vars[i] = codes[i].getOutputVar() || "0.0"; // the gaps are filled with 0
    }

    this.shader_piece.setType(type);
    var output_code = this.codes[0] = this.shader_piece.getCode(
        { out_var:this.getVarName(type),
            a:type+"("+vars.join(",")+")",
            scope:scope,
            order:this.order
        });
    for(var i = 0; i < codes.length; i++)
        output_code.merge(codes[i]);
}

// the output type depends on the connected inputs
LGraphCompsToVec.prototype.updateOutputType = function()
{
    this.outputs[0].types = {};
    this.outputs[0].types[this.output_array_types[this.getSize()]] = 1;
}

LGraphCompsToVec.prototype.onInputDisconnect = LGraphCompsToVec.prototype.updateOutputType;
LGraphCompsToVec.prototype.onInputConnect = LGraphCompsToVec.prototype.updateOutputType;



LiteGraph.registerShaderNodeType("coordinates/"+LGraphCompsToVec.title , LGraphCompsToVec);
