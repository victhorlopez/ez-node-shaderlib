import { LiteGraph } from './litegraph.js';
import './node_previews.js'; // it adds methods to ShaderNode, and registerShaderNodeType copies them
import { ShaderNode } from './shader_node.js';

/**
 * This library does not change litegraph: it has its own classes, ShaderNode, ShaderGraph and ShaderGraphCanvas, that
 * inherit from the ones of litegraph. So other graphs and nodes of the page are not affected.
 * Here are the functions that it adds to LiteGraph.
 */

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

/**
 * Like registerNodeType, for the nodes that generate code: they also get the methods of ShaderNode
 * @method registerShaderNodeType
 * @param {String} type name of the node and path
 * @param {Class} base_class class containing the structure of a node
 */
LiteGraph.registerShaderNodeType = function(type, base_class)
{
    for(var i in ShaderNode.prototype)
        if(!base_class.prototype[i])
            base_class.prototype[i] = ShaderNode.prototype[i];
    LiteGraph.registerNodeType(type, base_class);
};

export { LiteGraph };
