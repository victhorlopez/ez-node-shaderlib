import { LGraphNode, LiteGraph } from './litegraph.js';

/**
 * Base of the nodes that generate code. Register them with LiteGraph.registerShaderNodeType.
 */
export function ShaderNode(title)
{
    this._ctor(title);
}

ShaderNode.prototype = Object.create(LGraphNode.prototype, {constructor: {value: ShaderNode}});

ShaderNode.prototype.is_shader_node = true;

//*********************************************************************************
// ShaderNode: shader state
//*********************************************************************************

ShaderNode.prototype.initShaderState = function()
{
    this.options = this.options || {};
    this.shader_piece = this.shader_piece || null;
    this.codes = this.codes || []; //output codes in each output link channel
    this.node_path = this.node_path || []; //the functions that have to be executed in one graph path
    this.T_in_types = this.T_in_types || {}; // template types
    this.T_out_types = this.T_out_types || {}; // template types
    this.in_conected_using_T = this.in_conected_using_T || 0; // number of connected inputs using T types
};

ShaderNode.prototype._ctor = function(title)
{
    LGraphNode.prototype._ctor.call(this, title);
    this.initShaderState();
    this.addBasicProperties();
};

// called by LiteGraph.createNode, many nodes do not call _ctor
ShaderNode.prototype.onNodeCreated = function()
{
    this.initShaderState();
    for(var i in this.extraproperties)
        this.properties[i] = this.extraproperties[i];
    this.addBasicProperties();
};

ShaderNode.prototype.addBasicProperties = function()
{
    this.properties.is_global = false;
    this.properties.global_name = this.title;
    this.options = this.options || {};
    var is_global = this.options.is_global = this.options.is_global || {};
    is_global.reloadonchange = 1;
    is_global.callback = "callbackIsGlobal";
    is_global.hidden = is_global.hasOwnProperty("hidden") ? is_global.hidden : true;
    this.options.global_name = {hidden:!this.properties.is_global};
};

ShaderNode.prototype.callbackIsGlobal = function()
{
    this.setGlobalColor();
    this.options.global_name.hidden = !this.properties.is_global; // also when it is called again, like after loading it
};

ShaderNode.prototype.setGlobalColor = function()
{
    if(this.properties.is_global)
        this.color = "#AFA";
    else
        delete this.color;
};

ShaderNode.prototype.onSerialize = function(o)
{
    // these are the containers of the node, not copies
    if(o.inputs)
        o.inputs = LiteGraph.cloneObject(o.inputs);
    if(o.outputs)
        o.outputs = LiteGraph.cloneObject(o.outputs);
    // typed arrays are not saved as arrays
    o.pos = [o.pos[0], o.pos[1]];
    o.size = [o.size[0], o.size[1] - (this.preview_height || 0)];

    o.shader_piece = this.shader_piece;
    o.T_out_types = this.T_out_types;
    o.T_in_types = this.T_in_types;
    o.in_conected_using_T = this.in_conected_using_T;
    o.options = LiteGraph.cloneObject(this.options);
};

// The code is always generated again. Older graphs have it saved, but only as plain objects that cannot be used.
ShaderNode.prototype.onConfigure = function()
{
    this.codes = [];
};

// a clone starts without connections, so without types, and it is not global
ShaderNode.prototype.clone = function()
{
    var node = LGraphNode.prototype.clone.call(this);
    if(!node)
        return node;
    node.updateTypes();
    if(node.properties.is_global){
        node.properties.is_global = false;
        node.options.global_name.hidden = true;
        node.setGlobalColor();
    }
    return node;
};

/**
 * addInput for shader nodes
 * @method addShaderInput
 * @param {string} name
 * @param {string} type glsl type, empty if it accepts several
 * @param {Object} types glsl types that it accepts, like {vec3:1, vec4:1}
 * @param {Object} extra_info use_t:1 if the type depends on what is connected to the node, and types_list with the ones it can take
 */
ShaderNode.prototype.addShaderInput = function(name, type, types, extra_info)
{
    return this.addInput(name, type, Object.assign({types: types || {}}, extra_info));
};

/**
 * addOutput for shader nodes, with the same parameters as addShaderInput
 * @method addShaderOutput
 */
ShaderNode.prototype.addShaderOutput = function(name, type, types, extra_info)
{
    return this.addOutput(name, type, Object.assign({types: types || {}}, extra_info));
};

//*********************************************************************************
// ShaderNode: types
//*********************************************************************************

/**
 * computes the template types from the nodes connected to the inputs
 * @method updateTypes
 * @param {Number} skip_slot ignores what is connected to this input [optional]
 **/
ShaderNode.prototype.updateTypes = function(skip_slot)
{
    if(this.in_conected_using_T > 0){
        this.in_conected_using_T = 0;
        this.resetTypes();
    }
    if(!this.inputs || !this.graph)
        return;
    for(var i = 0; i < this.inputs.length; i++){
        var input = this.inputs[i];
        var link = input.use_t && i !== skip_slot && input.link != null && this.graph.links[input.link];
        var node = link && this.graph.getNodeById(link.origin_id);
        if(node && node.is_shader_node && node.outputs && node.outputs[link.origin_slot])
            this.infereTypes(node.outputs[link.origin_slot], i, node);
    }
};

/**
 * increments the counter of the inputs using template vars
 * and then updates the inputs type with the output given
 * @method infereTypes
 **/
ShaderNode.prototype.infereTypes = function(output, target_slot, node)
{
    this.connectTemplateSlot();
    if(this.inputs[target_slot].use_t && this.in_conected_using_T == 1){
        var out_types = node.getTypesFromOutputSlot(output);
        for(var k in out_types){
            this.T_in_types[k] = out_types[k];
            this.T_out_types[k] = out_types[k];
        }
    }
};

ShaderNode.prototype.connectTemplateSlot = function()
{
    this.in_conected_using_T++;
};

// the objects are shared with the slots, so they have to be emptied instead of replaced
ShaderNode.prototype.resetTypes = function()
{
    for(var k in this.T_in_types)
        delete this.T_in_types[k];
    for(var k in this.T_out_types)
        delete this.T_out_types[k];
};

function isEmpty(types)
{
    return !types || Object.keys(types).length === 0;
}

ShaderNode.prototype.getTypesFromOutputSlot = function(output)
{
    if(output.use_t && !isEmpty(this.T_out_types))
        return this.T_out_types;
    return isEmpty(output.types) ? output.types_list : output.types;
};

/**
 * checks if an input accepts any of the types of an output
 * @method compareNodeTypes
 * @param {LGraphNode} origin_node the node of the output
 * @param {Object} output the output slot
 * @param {Number} slot the position of the input in this node
 **/
ShaderNode.prototype.compareNodeTypes = function(origin_node, output, slot)
{
    var input = this.inputs[slot];
    if(origin_node.is_reroute && !origin_node.getOrigin()) // it has no value yet, and it will only take one that is accepted here
        return true;
    if(output.type && output.type == input.type)
        return true;
    if(output.type == "Material" || input.type == "Material") // it is not a value
        return false;
    if(!origin_node.is_shader_node) // there is no code to take from it
        return false;

    var out_types = origin_node.getTypesFromOutputSlot(output);
    var in_types = null;
    if(input.use_t)
        in_types = isEmpty(this.T_in_types) ? null : this.T_in_types;
    else
        in_types = isEmpty(input.types) ? input.types_list : input.types;

    if(!out_types || !in_types)
        return !!input.use_t;
    for(var key in out_types)
        if(in_types.hasOwnProperty(key))
            return true;
    return false;
};

/**
 * checks if an output can be connected to an input, that may be already connected to something else
 * @method acceptsConnection
 **/
ShaderNode.prototype.acceptsConnection = function(origin_node, output, slot)
{
    var input = this.inputs[slot];
    var replaces = input.use_t && input.link != null;
    if(replaces) // the current connection is going to be removed, so its type does not count
        this.updateTypes(slot);
    var accepted = this.compareNodeTypes(origin_node, output, slot);
    if(replaces)
        this.updateTypes();
    return accepted;
};

// The names of the types are not enough to know if two slots are compatible: many accept several types, or take the
// one of the other inputs. So while a method of litegraph runs here, any two glsl types are valid for it, and
// onConnectInput has the last word.
var glsl_types = {"float":1, vec2:1, vec3:1, vec4:1};
ShaderNode.INCOMPATIBLE = "incompatible"; // type of a slot that can't be connected to any other
ShaderNode.withGlslTypes = function(callback)
{
    var original = LiteGraph.isValidConnection;
    LiteGraph.isValidConnection = function(type_a, type_b){
        if(type_a === ShaderNode.INCOMPATIBLE || type_b === ShaderNode.INCOMPATIBLE)
            return false;
        return !!(glsl_types[type_a] && glsl_types[type_b]) || original.call(LiteGraph, type_a, type_b);
    };
    try {
        return callback();
    } finally {
        LiteGraph.isValidConnection = original;
    }
};

ShaderNode.prototype.connect = function(slot, target_node, target_slot)
{
    var that = this;
    return ShaderNode.withGlslTypes(function(){
        return LGraphNode.prototype.connect.call(that, slot, target_node, target_slot);
    });
};

ShaderNode.prototype.onConnectInput = function(target_slot, output_type, output, origin_node)
{
    return this.acceptsConnection(origin_node, output, target_slot);
};

ShaderNode.prototype.onConnectionsChange = function(type, slot, connected, link)
{
    // it is also called for every slot when a node is loaded
    if(type != LiteGraph.INPUT || !link)
        return;
    if(connected && this.onInputConnect)
        this.onInputConnect(slot);
    else if(!connected && this.onInputDisconnect)
        this.onInputDisconnect(slot);
};

// used when a link is dropped on a node but not on a slot: takes the first free input that accepts it
ShaderNode.prototype.connectByType = function(slot, target_node)
{
    var output = this.outputs[slot];
    if(!target_node.is_shader_node)
        return LGraphNode.prototype.connectByType.apply(this, arguments);
    for(var i = 0; target_node.inputs && i < target_node.inputs.length; ++i)
        if(target_node.inputs[i].link == null && (!target_node.isInputVisible || target_node.isInputVisible(i)) && target_node.acceptsConnection(this, output, i))
            return this.connect(slot, target_node, i);
    return null;
};

// the same for a link dragged from an input
ShaderNode.prototype.connectByTypeOutput = function(slot, source_node)
{
    for(var i = 0; source_node.outputs && i < source_node.outputs.length; ++i)
        if(this.acceptsConnection(source_node, source_node.outputs[i], slot))
            return source_node.connect(i, this, slot);
    return null;
};

//*********************************************************************************
// ShaderNode: shader code
//*********************************************************************************

/**
 * the title that a person gave to the node, as a part of the name of a variable. Empty if it has none, or nothing of it can be used
 * @method getTitleName
 **/
ShaderNode.prototype.getTitleName = function()
{
    var type = LiteGraph.registered_node_types[this.type] || this.constructor;
    if(!this.title || this.title == type.title)
        return "";
    return String(this.title).normalize("NFD").replace(/[\u0300-\u036f]/g, "") // the letters without their accents
        .replace(/[^A-Za-z0-9]+/g, "_") // glsl does not accept two _ together
        .slice(0, 40).replace(/^_|_$/g, "");
};

/**
 * the name of the variable of the node, like mul_12, or mul_speed if its title is Speed
 * @method getVarName
 * @param {String} prefix
 **/
ShaderNode.prototype.getVarName = function(prefix)
{
    return prefix + "_" + (this.var_name || this.id); // ShaderGraph.updateVarNames sets var_name
};

/**
 * the name of the variable with the value of an input that is not connected
 * @method getInputVarName
 * @param {Number|String} input its position or its letter
 **/
ShaderNode.prototype.getInputVarName = function(input)
{
    if(this.var_name)
        return "float_" + this.var_name + "_in" + input;
    return typeof input == "number" ? "float_" + this.id + input : "float_" + input + this.id;
};

/**
 * changes the title, that is also in the code. Without a title it takes the one of its type
 * @method setTitle
 * @param {String} title
 **/
ShaderNode.prototype.setTitle = function(title)
{
    this.title = title.trim() || LiteGraph.registered_node_types[this.type].title;
    this.size[0] = Math.max(this.size[0], this.computeSize()[0]);
    this.setDirtyCanvas(true, true);
    LiteGraph.dispatchEvent("contentChange", null, null);
};

ShaderNode.prototype.processInputCode = function(scope)
{

};

ShaderNode.prototype.onGetNullCode = function(slot)
{

};

ShaderNode.prototype.getInputCode = function(slot)
{
    var link = this.graph.links[this.inputs[slot].link];
    var node = link && this.graph.getNodeById( link.origin_id );
    // a node of a type that is not registered can have its code in the file, but only as a plain object
    var code = node && node.is_shader_node && node.codes && node.codes[link.origin_slot];
    // a node without code to give is the same as not being connected
    return code && code.getOutputVar() ? code : null;
};

/**
 * returns the glsl type of the value connected to an input, "float" if there is nothing connected
 * @method getConnectedType
 **/
ShaderNode.prototype.getConnectedType = function(slot)
{
    var link = this.graph.links[this.inputs[slot].link];
    if(!link)
        return "float";
    var node = this.graph.getNodeById( link.origin_id );
    var output = node.outputs[link.origin_slot];
    return LiteGraph.getOtputTypeFromMap(output.use_t ? node.T_out_types : output.types) || "float";
};

/**
 * converts the variables of the inputs before using them, some glsl functions need it
 * @method convertInputs
 * @param {Array} vars the name of the variable of each input
 **/
ShaderNode.prototype.convertInputs = function(vars)
{
    return vars;
};

/**
 * if there is a vector among the inputs, turns the floats into vectors of the same type
 * @method matchInputTypes
 * @param {Array} vars the name of the variable of each input
 **/
ShaderNode.prototype.matchInputTypes = function(vars)
{
    var types = [];
    var vector = null;
    for(var i = 0; i < vars.length; i++){
        types[i] = this.getConnectedType(i);
        if(!vector && types[i] != "float")
            vector = types[i];
    }
    return vars.map(function(name, i){
        return vector && name && types[i] == "float" ? vector+"("+name+")" : name;
    });
};

ShaderNode.prototype.getInputNodePath = function(slot)
{
    var link = this.graph.links[this.inputs[slot].link];
    var node = link && this.graph.getNodeById( link.origin_id );
    return node && node.node_path && node.node_path[link.origin_slot] || {};
};

ShaderNode.prototype.processNodePath = function()
{
    // every node that is needed to get the value of this one, by id
    var path = {};
    for(var i = 0; this.inputs && i < this.inputs.length; ++i)
        Object.assign(path, this.getInputNodePath(i));
    path[this.id] = this;

    this.node_path = (this.outputs || []).map(function(){ return path; });
};
