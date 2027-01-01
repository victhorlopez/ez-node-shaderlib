import { LiteGraph } from '../../helpers.js';

// From one material to another. It has no code: it is a Mix for each channel, see material_expansion.js
function LGraphMaterialMix()
{
    this.addShaderOutput("material","Material", {Material:1});
    this.addShaderInput("A","Material", {Material:1});
    this.addShaderInput("B","Material", {Material:1});
    this.addShaderInput("alpha","float", {float:1});
    this.properties = { alpha:0.5 };
    this.options = { alpha:{min:0, max:1, step:0.01} };
}

LGraphMaterialMix.title = "MaterialMix";
LGraphMaterialMix.desc = "Mix of two materials: only A if alpha is 0, and only B if it is 1";

LGraphMaterialMix.prototype.getChannels = function()
{
    var channels = {};
    for(var i = 0; i < 2; ++i){
        var node = this.getInputNode(i);
        var others = node && node.getChannels ? node.getChannels() : {};
        for(var name in others)
            if(!channels[name] || others[name].type == "vec3")
                channels[name] = others[name];
    }
    return channels;
};

LGraphMaterialMix.prototype.onDrawBackground = function()
{
    this.inputs[2].label = "alpha" + (this.isInputConnected(2) ? "" : "="+this.properties.alpha.toFixed(3));
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMaterialMix.title, LGraphMaterialMix);
