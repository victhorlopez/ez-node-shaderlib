import { LiteGraph } from '../../helpers.js';
import { ShaderGraph } from '../../shader_graph.js';
import { ShaderNode } from '../../shader_node.js';

/**
 * Another graph, used as a node. Its copy is in graph.materials, see material_expansion.js. Its global nodes are properties here.
 */
export function LGraphMaterial()
{
    this.addShaderInput("UVs","vec2", {vec2:1});
    this.addShaderOutput("material","Material", {Material:1}); // everything that it has, for Output and MaterialMix
    this.properties = { material:"", images:{} };
    this.options = { material:{is_graph:1}, images:{hidden:1} };
    this.parameters = [];
}

LGraphMaterial.title = "Material";
LGraphMaterial.desc = "Another graph, with its globals as properties. Choose which one in its properties";

LGraphMaterial.prototype.uv_input = 0;

// What the page does for the nodes:
//   pickImage(kind, image)   asks for an image, "texture" or "cubemap", and writes its name and its texture_url
//   chooseGraph(node)        asks for another graph, and calls graph.addMaterial and node.setMaterial
//   update(node)             reads the material again, and calls graph.updateMaterial
//   turnIntoNodes(node)
LGraphMaterial.actions = {
    pickImage: function(kind, image){},
    chooseGraph: null,
    update: null,
    turnIntoNodes: function(node){ node.graph.turnIntoNodes(node); }
};

LGraphMaterial.prototype.onConfigure = function()
{
    ShaderNode.prototype.onConfigure.call(this);
    this.readMaterial();
};

LGraphMaterial.prototype.onAdded = function()
{
    this.readMaterial(); // a clone
};

// Changes the graph. The links of the outputs that both have are kept, and the title if a person wrote it
LGraphMaterial.prototype.setMaterial = function(name)
{
    var previous = this.properties.material;
    if(name != previous){
        this.removeParameters(this.parameters);
        this.parameters = [];
        this.properties.images = {};
    }
    this.properties.material = name;
    if(this.title == LGraphMaterial.title || this.title == previous)
        this.title = name;
    this.readMaterial();
    if(name != previous)
        this.size = this.computeSize();
};

LGraphMaterial.prototype.removeParameters = function(parameters)
{
    parameters.forEach(function(parameter){
        delete this.properties[parameter.key];
        delete this.options[parameter.key];
    }, this);
};

// Takes the outputs and the properties of its material
LGraphMaterial.prototype.readMaterial = function()
{
    this.options.material = {is_graph:1}; // it was hidden in the first version
    var material = this.graph && this.graph.getMaterial(this.properties.material);
    if(!material)
        return;
    var that = this;
    var description = ShaderGraph.describeMaterial(material.graph);

    for(var i = this.outputs.length - 1; i > 0; --i)
        if(!description.channels[this.outputs[i].name])
            this.removeOutput(i);
    Object.keys(description.channels).forEach(function(name){
        var type = description.channels[name].type;
        var types = {};
        types[type] = 1;
        var output = that.outputs[that.findOutputSlot(name)];
        if(!output)
            that.addShaderOutput(name, type, types);
        else if(output.type != type)
            Object.assign(output, {type: type, types: types});
    });

    this.removeParameters(this.parameters.filter(function(parameter){ // of the previous version
        return !description.parameters.some(function(other){ return other.key == parameter.key; });
    }));
    this.parameters = description.parameters;
    var images = this.properties.images = this.properties.images || {};
    this.parameters.forEach(function(parameter){
        var key = parameter.key;
        if(parameter.image){
            images[key] = images[key] || Object.assign({}, parameter.value);
            that.properties[key] = function(){ LGraphMaterial.actions.pickImage(parameter.image, images[key]); };
        } else if(typeof that.properties[key] != typeof parameter.value){
            that.properties[key] = parameter.value;
        }
        that.options[key] = Object.assign({}, parameter.options);
    });
    var size = this.computeSize();
    this.size = [Math.max(this.size[0], size[0]), Math.max(this.size[1], size[1])];
};

// The ones that are uniforms can change without writing the shader again
LGraphMaterial.prototype.isLiveProperty = function(name)
{
    return this.parameters.some(function(parameter){ return parameter.key == name && !parameter.image; });
};

LGraphMaterial.prototype.getChannels = function()
{
    var material = this.graph && this.graph.getMaterial(this.properties.material);
    var channels = material ? ShaderGraph.describeMaterial(material.graph).channels : {};
    var result = {};
    for(var name in channels)
        result[name] = {type: channels[name].type, actual: channels[name].type};
    return result;
};

LGraphMaterial.prototype.getExtraMenuOptions = function()
{
    var that = this;
    var actions = LGraphMaterial.actions;
    var is_empty = !this.properties.material;
    return [
        {content:"Choose graph", disabled:!actions.chooseGraph, callback:function(){ actions.chooseGraph(that); }},
        {content:"Update", disabled:is_empty || !actions.update, callback:function(){ actions.update(that); }},
        {content:"Turn into nodes", disabled:is_empty, callback:function(){ actions.turnIntoNodes(that); }}
    ];
};

LGraphMaterial.prototype.onDblClick = function()
{
    if(LGraphMaterial.actions.chooseGraph)
        LGraphMaterial.actions.chooseGraph(this);
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMaterial.title, LGraphMaterial);
