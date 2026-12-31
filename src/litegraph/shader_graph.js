/**
 * Everything the shader editor needs from litegraph that upstream does not have.
 *
 * It is loaded after litegraph.js, that is not modified, and before any node is registered: registerNodeType copies
 * the methods of LGraphNode into each node class.
 */
(function(){

// Calls `after` with the same arguments when the original method finishes
function extend(object, name, after)
{
    var original = object[name];
    object[name] = function(){
        var result = original.apply(this, arguments);
        after.apply(this, arguments);
        return result;
    };
}

//*********************************************************************************
// LiteGraph
//*********************************************************************************

// Sizes and colors of the graphs saved until now, with others their nodes would overlap
LiteGraph.NODE_TITLE_HEIGHT = 16;
LiteGraph.NODE_TITLE_TEXT_Y = 13;
LiteGraph.NODE_SLOT_HEIGHT = 15;
LiteGraph.NODE_TITLE_COLOR = "#222";
LiteGraph.NODE_SELECTED_TITLE_COLOR = "#000";
LiteGraph.NODE_DEFAULT_COLOR = "#6E6E6E";
LiteGraph.NODE_DEFAULT_BGCOLOR = "#444";
LiteGraph.NODE_DEFAULT_BOXCOLOR = "#AEF";
LiteGraph.LINK_COLOR = "#CAA";

LiteGraph.showcode = true;

LiteGraph.extendNodeTypeProperties = function(base_class, method_name, proto_method)
{
    if(!base_class.prototype)
        throw("Cannot register a simple object, it must be a class with a prototype");

    //extend class
    base_class.prototype.extraproperties = base_class.prototype.extraproperties || {};
    base_class.prototype.extraproperties[method_name] = proto_method;
};

LiteGraph.dispatchEvent = function(name, obj, element)
{
    var event = new Event(name, {bubbles:true, cancelable:true});
    event.eventName = name;
    event.data = obj;
    (element || document).dispatchEvent(event);
};

// to improve a lot
LiteGraph.removeExtension = function(name)
{
    return name.split('.')[0];
};

LiteGraph.hexToColor = function(color_hex, array)
{
    var hex = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(color_hex);
    var color = [1,2,3].map(function(i){ return (parseInt(hex[i], 16)/255).toFixed(3); });
    return array ? color.concat(1.0) : "vec4("+color.join(",")+", 1.0)";
};

LiteGraph.getOtputTypeFromMap = function(map)
{
    for(var key in map){
        if(key != "float")
            return key;
    }
    return "float";
};

// The name of the type is not enough to know if two slots are compatible: many accept several types, or take
// the one of the other inputs. So here every glsl type is valid and LGraphNode.onConnectInput has the last word.
var INCOMPATIBLE = "incompatible";
var glsl_types = {"float":1, vec2:1, vec3:1, vec4:1};
var isValidConnection = LiteGraph.isValidConnection;
LiteGraph.isValidConnection = function(type_a, type_b)
{
    if(type_a === INCOMPATIBLE || type_b === INCOMPATIBLE)
        return false;
    return !!(glsl_types[type_a] && glsl_types[type_b]) || isValidConnection.call(this, type_a, type_b);
};

//*********************************************************************************
// LGraph
//*********************************************************************************

var clear = LGraph.prototype.clear;
LGraph.prototype.clear = function()
{
    this.globals = {}; // for the global vars in shaders
    this.shader_output = null;
    clear.call(this);
};

LGraph.prototype.updateExecutionOrder = (function(updateExecutionOrder){
    return function(){
        if(this.removing) // several nodes are being removed, it is called again at the end
            return;
        updateExecutionOrder.call(this);
        for(var i = 0; i < this._nodes_in_order.length; ++i)
            this._nodes_in_order[i].processNodePath();
        this.checkLinksIntegrity();
        LiteGraph.dispatchEvent("contentChange", null, null);
    };
})(LGraph.prototype.updateExecutionOrder);

/**
 * Updates the types of all the nodes and marks in red the links between types that do not match
 * @method checkLinksIntegrity
 */
LGraph.prototype.checkLinksIntegrity = function()
{
    for(var i = 0; i < this._nodes_in_order.length; ++i)
        this._nodes_in_order[i].updateTypes();

    for(var id in this.links){
        var link = this.links[id];
        var origin_node = this.getNodeById( link.origin_id );
        var target_node = this.getNodeById( link.target_id );
        var output = origin_node && origin_node.outputs && origin_node.outputs[link.origin_slot];
        var valid = !output || !target_node || !target_node.inputs || !target_node.inputs[link.target_slot]
            || target_node.compareNodeTypes(origin_node, output, link.target_slot);
        link.color = valid ? null : "#FF0000";
    }
};

// Graphs saved before the update of litegraph have the links in an object, now it is an array
var configure = LGraph.prototype.configure;
LGraph.prototype.configure = function(data, keep_old)
{
    if(data && data.links && data.links.constructor !== Array){
        var links = data.links;
        data = Object.assign({}, data, { links: Object.keys(links).map(function(id){
            var link = links[id];
            return [link.id, link.origin_id, link.origin_slot, link.target_id, link.target_slot, link.type];
        })});
    }
    return configure.call(this, data, keep_old);
};

/**
 * Loads a graph from a url and calls configure
 * @method loadFromURL
 * @param {String} url configure a graph from a JSON string
 * @param {Function} on_pre_configure callback
 * @param {Function} on_complete callback
 */
LGraph.prototype.loadFromURL = function(url, on_pre_configure, on_complete)
{
    var that = this;
    fetch(url).then(function(response){
        if(!response.ok)
            throw new Error(response.status + ": " + url);
        return response.json();
    }).then(function(obj){
        if(on_pre_configure)
            on_pre_configure(obj);
        that.configure(obj);
        if(on_complete)
            on_complete(obj);
    }, function(error){ // the errors of the graph itself are not hidden
        console.error("The graph could not be opened", error);
    });
};

/**
 * Writes the shader of the graph for a target, without changing the one in graph.shader_output
 * @method generateShader
 * @param {Object} target one of EZShaderLib.targets
 * @return {Object} the shader, null if there is no Output node
 */
LGraph.prototype.generateShader = function(target)
{
    var output = this.findNodesByType("core/Output")[0];
    return output ? output.generateShader(target) : null;
};

//*********************************************************************************
// LGraphNode: shader state
//*********************************************************************************

LGraphNode.prototype.initShaderState = function()
{
    this.options = this.options || {};
    this.shader_piece = this.shader_piece || null;
    this.codes = this.codes || []; //output codes in each output link channel
    this.node_path = this.node_path || []; //the functions that have to be executed in one graph path
    this.T_in_types = this.T_in_types || {}; // template types
    this.T_out_types = this.T_out_types || {}; // template types
    this.in_conected_using_T = this.in_conected_using_T || 0; // number of connected inputs using T types
};

extend(LGraphNode.prototype, "_ctor", function(){
    this.initShaderState();
    this.addBasicProperties();
});

// called by LiteGraph.createNode, many nodes do not call _ctor
LGraphNode.prototype.onNodeCreated = function()
{
    this.initShaderState();
    for(var i in this.extraproperties)
        this.properties[i] = this.extraproperties[i];
    this.addBasicProperties();
};

LGraphNode.prototype.addBasicProperties = function()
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

LGraphNode.prototype.callbackIsGlobal = function()
{
    this.setGlobalColor();
    this.options.global_name.hidden = !this.options.global_name.hidden;
};

LGraphNode.prototype.setGlobalColor = function()
{
    if(this.properties.is_global)
        this.color = "#AFA";
    else
        delete this.color;
};

LGraphNode.prototype.onSerialize = function(o)
{
    // these are the containers of the node, not copies
    if(o.inputs)
        o.inputs = LiteGraph.cloneObject(o.inputs);
    if(o.outputs)
        o.outputs = LiteGraph.cloneObject(o.outputs);
    // typed arrays are not saved as arrays
    o.pos = [o.pos[0], o.pos[1]];
    o.size = [o.size[0], o.size[1]];

    o.shader_piece = this.shader_piece;
    o.T_out_types = this.T_out_types;
    o.T_in_types = this.T_in_types;
    o.in_conected_using_T = this.in_conected_using_T;
    o.options = LiteGraph.cloneObject(this.options);
};

// The code is always generated again. Older graphs have it saved, but only as plain objects that cannot be used.
LGraphNode.prototype.onConfigure = function()
{
    this.codes = [];
};

// a clone starts without connections, so without types, and it is not global
var clone = LGraphNode.prototype.clone;
LGraphNode.prototype.clone = function()
{
    var node = clone.call(this);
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
LGraphNode.prototype.addShaderInput = function(name, type, types, extra_info)
{
    return this.addInput(name, type, Object.assign({types: types || {}}, extra_info));
};

/**
 * addOutput for shader nodes, with the same parameters as addShaderInput
 * @method addShaderOutput
 */
LGraphNode.prototype.addShaderOutput = function(name, type, types, extra_info)
{
    return this.addOutput(name, type, Object.assign({types: types || {}}, extra_info));
};

//*********************************************************************************
// LGraphNode: types
//*********************************************************************************

/**
 * computes the template types from the nodes connected to the inputs
 * @method updateTypes
 * @param {Number} skip_slot ignores what is connected to this input [optional]
 **/
LGraphNode.prototype.updateTypes = function(skip_slot)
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
        if(node && node.outputs && node.outputs[link.origin_slot])
            this.infereTypes(node.outputs[link.origin_slot], i, node);
    }
};

/**
 * increments the counter of the inputs using template vars
 * and then updates the inputs type with the output given
 * @method infereTypes
 **/
LGraphNode.prototype.infereTypes = function(output, target_slot, node)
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

LGraphNode.prototype.connectTemplateSlot = function()
{
    this.in_conected_using_T++;
};

// the objects are shared with the slots, so they have to be emptied instead of replaced
LGraphNode.prototype.resetTypes = function()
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

LGraphNode.prototype.getTypesFromOutputSlot = function(output)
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
LGraphNode.prototype.compareNodeTypes = function(origin_node, output, slot)
{
    var input = this.inputs[slot];
    if(output.type && output.type == input.type)
        return true;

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
LGraphNode.prototype.acceptsConnection = function(origin_node, output, slot)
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

LGraphNode.prototype.onConnectInput = function(target_slot, output_type, output, origin_node)
{
    return this.acceptsConnection(origin_node, output, target_slot);
};

LGraphNode.prototype.onConnectionsChange = function(type, slot, connected, link)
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
LGraphNode.prototype.connectByType = function(slot, target_node)
{
    var output = this.outputs[slot];
    for(var i = 0; target_node.inputs && i < target_node.inputs.length; ++i)
        if(target_node.inputs[i].link == null && target_node.acceptsConnection(this, output, i))
            return this.connect(slot, target_node, i);
    return null;
};

// the same for a link dragged from an input
LGraphNode.prototype.connectByTypeOutput = function(slot, source_node)
{
    for(var i = 0; source_node.outputs && i < source_node.outputs.length; ++i)
        if(this.acceptsConnection(source_node, source_node.outputs[i], slot))
            return source_node.connect(i, this, slot);
    return null;
};

//*********************************************************************************
// LGraphNode: shader code
//*********************************************************************************

LGraphNode.prototype.processInputCode = function(scope)
{

};

LGraphNode.prototype.onGetNullCode = function(slot)
{

};

LGraphNode.prototype.getInputCode = function(slot)
{
    var link = this.graph.links[this.inputs[slot].link];
    var node = link && this.graph.getNodeById( link.origin_id );
    var code = node && node.codes[link.origin_slot];
    // a node without code to give is the same as not being connected
    return code && code.getOutputVar() ? code : null;
};

/**
 * returns the glsl type of the value connected to an input, "float" if there is nothing connected
 * @method getConnectedType
 **/
LGraphNode.prototype.getConnectedType = function(slot)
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
LGraphNode.prototype.convertInputs = function(vars)
{
    return vars;
};

/**
 * if there is a vector among the inputs, turns the floats into vectors of the same type
 * @method matchInputTypes
 * @param {Array} vars the name of the variable of each input
 **/
LGraphNode.prototype.matchInputTypes = function(vars)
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

LGraphNode.prototype.getInputNodePath = function(slot)
{
    var link = this.graph.links[this.inputs[slot].link];
    var node = link && this.graph.getNodeById( link.origin_id );
    return node && node.node_path[link.origin_slot] || {};
};

LGraphNode.prototype.processNodePath = function()
{
    // every node that is needed to get the value of this one, by id
    var path = {};
    for(var i = 0; this.inputs && i < this.inputs.length; ++i)
        Object.assign(path, this.getInputNodePath(i));
    path[this.id] = this;

    this.node_path = (this.outputs || []).map(function(){ return path; });
};

//*********************************************************************************
// LGraphCanvas
//*********************************************************************************

// a graph just opened is shown from its origin
extend(LGraphCanvas.prototype, "clear", function(){
    this.ds.reset();
    this.title_text_font = "bold 14px Arial";
});

// The size is in css pixels. Upstream draws the background for the pixel ratio of the screen,
// but leaves to the page to do the same with the canvas.
LGraphCanvas.prototype.resize = function(width, height)
{
    if(!width && !height){
        var parent = this.canvas.parentNode;
        width = parent.offsetWidth;
        height = parent.offsetHeight;
    }
    var ratio = window.devicePixelRatio;
    var canvas_width = Math.floor(width * ratio);
    var canvas_height = Math.floor(height * ratio);
    if(this.canvas.width == canvas_width && this.canvas.height == canvas_height && this.pixel_ratio == ratio)
        return;

    this.pixel_ratio = ratio;
    this.canvas.style.width = width + "px";
    this.canvas.style.height = height + "px";
    this.canvas.width = this.bgcanvas.width = canvas_width;
    this.canvas.height = this.bgcanvas.height = canvas_height;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.setDirty(true, true);
};

// While a link is dragged the slots that do not accept it are drawn dimmed. Only the type is
// given to isValidConnection, so the ones that are not compatible are drawn with a type that is never valid.
var drawNode = LGraphCanvas.prototype.drawNode;
LGraphCanvas.prototype.drawNode = function(node, ctx)
{
    var other = this.connecting_node;
    if(!other || (!this.connecting_output && !this.connecting_input))
        return drawNode.call(this, node, ctx);

    var that = this;
    var key = this.connecting_output ? "inputs" : "outputs";
    var slots = node[key];
    if(slots)
        node[key] = slots.map(function(slot, i){
            var accepted = node != other && (that.connecting_output
                ? node.acceptsConnection(other, that.connecting_output, i)
                : other.acceptsConnection(node, slot, that.connecting_slot));
            return accepted ? slot : Object.assign({}, slot, {type: INCOMPATIBLE});
        });
    try {
        return drawNode.call(this, node, ctx);
    } finally {
        node[key] = slots;
    }
};

// for the same reason, do not highlight a slot that is not going to accept the link
extend(LGraphCanvas.prototype, "processMouseMove", function(e){
    var node = this.connecting_node && this.node_over;
    if(!node)
        return;
    if(this.connecting_output && this._highlight_input){
        var slot = this.isOverNodeInput(node, e.canvasX, e.canvasY);
        if(slot != -1 && !node.acceptsConnection(this.connecting_node, this.connecting_output, slot))
            this._highlight_input = this._highlight_input_slot = null;
    } else if(this.connecting_input && this._highlight_output){
        var slot = this.isOverNodeOutput(node, e.canvasX, e.canvasY);
        if(slot != -1 && !this.connecting_node.acceptsConnection(node, node.outputs[slot], this.connecting_slot))
            this._highlight_output = null;
    }
});

// Nodes can be dragged from outside of the canvas, giving their type as text, and graphs as json files
var processDrop = LGraphCanvas.prototype.processDrop;
LGraphCanvas.prototype.processDrop = function(e)
{
    var that = this;
    LGraphCanvas.active_canvas = this;
    this.canvas.focus();

    var type = e.dataTransfer.getData("text");
    if(LiteGraph.registered_node_types[type]){
        e.preventDefault();
        this.adjustMouseEvent(e);
        var node = LiteGraph.createNode(type);
        node.pos = [e.canvasX, e.canvasY];
        this.graph.add(node);
        return false;
    }

    var file = e.dataTransfer.files[0];
    if(file && this.onDropFile && LGraphCanvas.getFileExtension(file.name) == "json"){
        e.preventDefault();
        var reader = new FileReader();
        reader.onload = function(){
            that.onDropFile(reader.result, file.name, file);
        };
        reader.readAsText(file);
        return false;
    }
    return processDrop.call(this, e);
};

// the order is updated only once, when all of them are removed
var deleteSelectedNodes = LGraphCanvas.prototype.deleteSelectedNodes;
LGraphCanvas.prototype.deleteSelectedNodes = function()
{
    this.graph.removing = true;
    try {
        deleteSelectedNodes.call(this);
    } finally {
        this.graph.removing = false;
    }
    this.graph.updateExecutionOrder();
};

// The clones keep the inputs connected, to the other clones if their origin is also cloned
LGraphCanvas.onMenuNodeClone = function(value, options, e, menu, node)
{
    var canvas = LGraphCanvas.active_canvas;
    var graph = node.graph;
    var selected = Object.keys(canvas.selected_nodes).length ? canvas.selected_nodes : [node];
    var clones = {};

    graph.beforeChange();
    for(var i in selected){
        var original = selected[i];
        var cloned = original.clonable === false ? null : original.clone();
        if(!cloned)
            continue;
        cloned.pos = [original.pos[0] + 15, original.pos[1] + 15];
        graph.add(cloned);
        clones[original.id] = cloned;
    }
    for(var id in clones){
        var inputs = graph.getNodeById(id).inputs || [];
        for(var j = 0; j < inputs.length; ++j){
            var link = graph.links[inputs[j].link];
            if(link)
                (clones[link.origin_id] || graph.getNodeById(link.origin_id)).connect(link.origin_slot, clones[id], j);
        }
    }
    if(Object.keys(clones).length)
        canvas.selectNodes(clones);
    graph.afterChange();
};

// The properties are edited in the panel of the page, that also updates the shader
LGraphCanvas.prototype.onShowNodePanel = function(node)
{

};

var getNodeMenuOptions = LGraphCanvas.prototype.getNodeMenuOptions;
LGraphCanvas.prototype.getNodeMenuOptions = function(node)
{
    var hidden = {Properties:1, Mode:1};
    return getNodeMenuOptions.call(this, node).filter(function(option, i, options){
        // nor the separator after them
        return !(option ? hidden[option.content] : options[i-1] && hidden[options[i-1].content]);
    });
};

})();
