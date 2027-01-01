import { LGraph, LiteGraph } from './litegraph.js';
import { EZShaderLib } from '../core/index.js';

/**
 * A graph that generates shaders. It dispatches the event contentChange in the document when it changes.
 */
export function ShaderGraph(o)
{
    LGraph.call(this, o);
}

ShaderGraph.prototype = Object.create(LGraph.prototype, {constructor: {value: ShaderGraph}});

ShaderGraph.prototype.clear = function()
{
    this.globals = {}; // for the global vars in shaders
    this.materials = {}; // other graphs that are used in this one, see material_expansion.js
    this.shader_output = null;
    this.kind = "material"; // see graph_kinds.js. configure replaces it too
    this.material = EZShaderLib.targets["three-nodes"].default_material; // configure replaces it if it is saved
    LGraph.prototype.clear.call(this);
};

ShaderGraph.prototype.onSerialize = function(data)
{
    if(this.kind == "postprocess")
        data.kind = this.kind;
    else
        data.material = this.material;
    var materials = this.getUsedMaterials();
    if(Object.keys(materials).length)
        data.materials = materials;
};

ShaderGraph.prototype.updateExecutionOrder = function()
{
    if(this.removing) // several nodes are being removed, it is called again at the end
        return;
    LGraph.prototype.updateExecutionOrder.call(this);
    this.getShaderNodes().forEach(function(node){ node.processNodePath(); });
    this.checkLinksIntegrity();
    if(!this.is_temporary)
        LiteGraph.dispatchEvent("contentChange", null, null);
};

// in execution order. A graph can also have other nodes, like the ones of a type that is not registered.
ShaderGraph.prototype.getShaderNodes = function()
{
    return this._nodes_in_order.filter(function(node){ return node.is_shader_node; });
};

// What the code already has after the prefix of a node: reflect_dir and fresnel_dot
var used_names = ["dir", "dot"];

// The code adds something to the name of some nodes to make more variables. Only nodes of the same type can be mistaken
// by a number: some have steps, like pingpong_speed_1, and that is also a usual title.
function isMadeFrom(name, other, same_type)
{
    if(name == other || name == "fresnel_" + other || name == "value_" + other)
        return true;
    var added = name.indexOf(other) == 0 ? name.slice(other.length) : "";
    return /^(_(x|y|det|slope|nx|ny|in\w))+$/.test(added) || same_type && /^(_(\d+|nx|ny))+$/.test(added);
}

/**
 * Chooses the names of the variables of the nodes that have a title. If it is repeated, the next ones also have their id.
 * @method updateVarNames
 */
ShaderGraph.prototype.updateVarNames = function()
{
    var used = used_names.map(function(name){ return {name: name}; });
    var titled = [];
    this._nodes.forEach(function(node){
        if(!node.is_shader_node)
            return;
        node.var_name = node.getTitleName();
        if(node.var_name)
            titled.push(node);
        else
            [String(node.id), "A" + node.id, "B" + node.id].forEach(function(name){ used.push({name: name, type: node.type}); });
    });
    titled.forEach(function(node){
        var title = node.var_name;
        var isFree = function(name){
            return !used.some(function(other){
                var same_type = other.type == node.type;
                return isMadeFrom(name, other.name, same_type) || isMadeFrom(other.name, name, same_type);
            });
        };
        if(/^\d+$/.test(title) || !isFree(title)) // only a number would be like the id of another node
            node.var_name = title + "_id" + node.id;
        for(var i = 2; !isFree(node.var_name); ++i)
            node.var_name = title + "_id" + node.id + "_n" + i;
        used.push({name: node.var_name, type: node.type});
    });

    // the uniforms have the name of the variable. The editor can add others that are not of a node
    for(var id in this.globals){
        var node = this.getNodeById(id);
        if(node)
            this.globals[id].name = node.getVarName(node.outputs[0].type);
    }
};

/**
 * Updates the types of all the nodes and marks in red the links between types that do not match
 * @method checkLinksIntegrity
 */
ShaderGraph.prototype.checkLinksIntegrity = function()
{
    this.getShaderNodes().forEach(function(node){ node.updateTypes(); });

    for(var id in this.links){
        var link = this.links[id];
        var origin_node = this.getNodeById( link.origin_id );
        var target_node = this.getNodeById( link.target_id );
        var output = origin_node && origin_node.outputs && origin_node.outputs[link.origin_slot];
        var valid = !output || !target_node || !target_node.is_shader_node || !target_node.inputs || !target_node.inputs[link.target_slot]
            || target_node.compareNodeTypes(origin_node, output, link.target_slot);
        link.color = valid ? null : "#FF0000";
    }
};

// Graphs saved before the update of litegraph have the links in an object, now it is an array
ShaderGraph.prototype.configure = function(data, keep_old)
{
    if(data && data.links && data.links.constructor !== Array){
        var links = data.links;
        data = Object.assign({}, data, { links: Object.keys(links).map(function(id){
            var link = links[id];
            return [link.id, link.origin_id, link.origin_slot, link.target_id, link.target_slot, link.type];
        })});
    }
    return LGraph.prototype.configure.call(this, data, keep_old);
};

/**
 * Loads a graph from a url and calls configure
 * @method loadFromURL
 * @param {String} url configure a graph from a JSON string
 * @param {Function} on_pre_configure callback
 * @param {Function} on_complete callback
 */
ShaderGraph.prototype.loadFromURL = function(url, on_pre_configure, on_complete)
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
 * @return {Object} the shader, null if there is no output node
 */
ShaderGraph.prototype.generateShader = function(target)
{
    var output = this.getOutputNode();
    return output ? output.generateShader(target) : null;
};
