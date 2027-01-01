import { EZShaderLib, ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// The inputs of Output accept several types, but what a material gives has always the same one. It adds no lines to the code.
function LGraphConvert()
{
    this.addShaderInput("value","", {float:1, vec2:1, vec3:1, vec4:1});
    this.addShaderOutput("value","vec3", {vec3:1});
    this.properties = { type:"vec3" };
    this.options = { type:{hidden:1} };
}

LGraphConvert.title = "Convert";
LGraphConvert.desc = "To the type of an input of Output";
LGraphConvert.skip_list = true;

LGraphConvert.prototype.processInputCode = function()
{
    var code = this.getInputCode(0);
    if(!code){
        this.codes[0] = EZShaderLib.EMPTY_CODE;
        return;
    }
    this.codes[0] = code.clone();
    this.codes[0].output_var = EZShaderLib.convertType(code.getOutputVar(), this.getConnectedType(0), this.properties.type);
};

LiteGraph.registerShaderNodeType("materials/"+LGraphConvert.title, LGraphConvert);

// The normal before Output changes it. PixelNormalWS would be calculated only once, so after this it would never have the new one.
function LGraphMeshNormal()
{
    this.addShaderOutput("normal","vec3", {vec3:1});
}

LGraphMeshNormal.title = "MeshNormal";
LGraphMeshNormal.desc = "For the materials without a normal";
LGraphMeshNormal.skip_list = true;

LGraphMeshNormal.prototype.processInputCode = function()
{
    this.codes[0] = new ShaderCode(null, null, "normal");
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMeshNormal.title, LGraphMeshNormal);
