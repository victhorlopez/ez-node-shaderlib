import { CodePiece, EZShaderLib, ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// These two are only in the temporary graphs of material_expansion.js

// The channels of a material, calculated in a function. What is connected to its inputs, except UVs, is the code of the function.
function LGraphMaterialCall()
{
    this.addShaderInput("UVs","vec2", {vec2:1});
    this.properties = { name:"", channels:[] }; // channels: [{name, type}], each one has an input and an output
}

LGraphMaterialCall.title = "MaterialCall";
LGraphMaterialCall.desc = "The function of a material";
LGraphMaterialCall.skip_list = true;

LGraphMaterialCall.prototype.getChannelInput = function(output)
{
    return output + 1;
};

LGraphMaterialCall.prototype.processInputCode = function(scope)
{
    var that = this;
    var uvs = this.getInputCode(0);
    this.codes = this.properties.channels.map(function(channel, i){
        var slot = that.getChannelInput(i);
        var code = that.getInputCode(slot);
        return code ? ShaderCode.createCall({
            name: that.properties.name,
            channel: channel.name,
            type: channel.type,
            code: code,
            value: EZShaderLib.convertType(code.getOutputVar(), that.getConnectedType(slot), channel.type),
            uvs: uvs,
            scope: scope,
            order: that.order
        }) : EZShaderLib.EMPTY_CODE;
    });
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMaterialCall.title, LGraphMaterialCall);

// The parameter of the function with the texture coordinates
function LGraphMaterialUVs()
{
    this.addShaderOutput("UVs","vec2", {vec2:1});
}

LGraphMaterialUVs.title = "MaterialUVs";
LGraphMaterialUVs.desc = "The texture coordinates that a material gets";
LGraphMaterialUVs.skip_list = true;

LGraphMaterialUVs.prototype.processInputCode = function()
{
    this.codes[0] = new ShaderCode(null, null, CodePiece.UVS);
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMaterialUVs.title, LGraphMaterialUVs);
