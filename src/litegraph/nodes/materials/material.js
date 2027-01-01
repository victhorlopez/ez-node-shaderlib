/**
 * Another graph, used as a node. Its copy is in graph.materials, see material_expansion.js. Its global nodes are properties here.
 */
function LGraphMaterial()
{
    this.addShaderInput("UVs","vec2", {vec2:1});
    this.addShaderOutput("material","Material", {Material:1}); // everything that it has, for Output and MaterialMix
    this.properties = { material:"", images:{} };
    this.options = { material:{hidden:1}, images:{hidden:1} };
    this.parameters = [];
}

LGraphMaterial.title = "Material";
LGraphMaterial.desc = "Another graph, with its globals as properties";
LGraphMaterial.skip_list = true; // it is nothing without a graph, see ShaderGraph.addMaterial

LGraphMaterial.prototype.uv_input = 0;

// What the page does for the nodes:
//   pickImage(kind, image)   asks for an image, "texture" or "cubemap", and writes its name and its texture_url
//   update(node)             reads the material again, and calls graph.updateMaterial
//   turnIntoNodes(node)
LGraphMaterial.actions = {
    pickImage: function(kind, image){},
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

LGraphMaterial.prototype.setMaterial = function(name)
{
    this.properties.material = name;
    if(this.title == LGraphMaterial.title)
        this.title = name;
    this.readMaterial();
};

// Takes the outputs and the properties of its material
LGraphMaterial.prototype.readMaterial = function()
{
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

    this.parameters.forEach(function(parameter){ // of the previous version
        if(description.parameters.some(function(other){ return other.key == parameter.key; }))
            return;
        delete that.properties[parameter.key];
        delete that.options[parameter.key];
    });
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
    return [
        {content:"Update", disabled:!actions.update, callback:function(){ actions.update(that); }},
        {content:"Turn into nodes", callback:function(){ actions.turnIntoNodes(that); }}
    ];
};

LiteGraph.registerShaderNodeType("materials/"+LGraphMaterial.title, LGraphMaterial);
window.LGraphMaterial = LGraphMaterial;
