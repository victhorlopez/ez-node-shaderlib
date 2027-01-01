import { LiteGraph } from './litegraph.js';
import { EZShaderLib } from '../core/index.js';
import { ShaderGraph } from './shader_graph.js';
import { ShaderNode } from './shader_node.js';

/**
 * Materials inside other graphs. The graph has a copy of each one in `materials`, as {name: {source, graph}}, and its Material
 * nodes say which one they use. Before writing the shader, a temporary graph is made with the nodes of the materials in the
 * place of the Material nodes. What they give goes through a MaterialCall node, that puts their code in a function.
 *
 * What a material gives is a bundle of channels: the connected inputs of its Output node, by name. In the temporary graph each
 * channel is {from: [node id, slot], type, actual}. `actual` is the type of the slot, that may have to be converted to `type`.
 */

var MATERIAL = "materials/Material", MIX = "materials/MaterialMix", OUTPUT = "core/Output", REROUTE = "tools/Reroute", UVS = "coordinates/TextureCoords";
var MAX_NODES = 5000; // a small file can have materials inside of materials that are millions of nodes

function has(object, name)
{
    return !!object && Object.prototype.hasOwnProperty.call(object, name);
}

// The links of saved graphs are arrays, or objects in the older ones. Those can also have links of nodes that were removed, so
// the inputs say which ones are used.
function readLinks(data)
{
    var links = {};
    Object.keys(data.links || {}).forEach(function(key){
        var link = data.links[key];
        if(link)
            links[Array.isArray(link) ? link[0] : link.id] = Array.isArray(link) ? [link[1], link[2]] : [link.origin_id, link.origin_slot];
    });
    var result = [];
    data.nodes.forEach(function(info){
        (info.inputs || []).forEach(function(input, slot){
            if(input.link != null && has(links, input.link))
                result.push({from: links[input.link], to: [info.id, slot]});
        });
    });
    return result;
}

/**
 * A copy of a saved graph without its Reroute nodes: what was connected to them is connected to their origin
 * @method bypassReroutes
 * @param {Object} data
 * @param {Function} isBypassed gets where the value comes from, [id, slot], to keep some of them [optional]
 */
ShaderGraph.bypassReroutes = function(data, isBypassed)
{
    var reroutes = {}, origins = {};
    data.nodes.forEach(function(info){ if(info.type == REROUTE) reroutes[info.id] = true; });
    if(!Object.keys(reroutes).length)
        return data;
    var links = readLinks(data);
    links.forEach(function(link){ if(reroutes[link.to[0]]) origins[link.to[0]] = link.from; });

    // null if there is nothing connected at the start, or it is a loop
    function getOrigin(from)
    {
        var visited = {};
        while(from && reroutes[from[0]]){
            if(visited[from[0]])
                return null;
            visited[from[0]] = true;
            from = origins[from[0]];
        }
        return from || null;
    }

    data = LiteGraph.cloneObject(data);
    data.nodes = data.nodes.filter(function(info){
        return !reroutes[info.id] || isBypassed && !isBypassed(getOrigin([info.id, 0]));
    });
    var nodes = {};
    data.nodes.forEach(function(info){
        nodes[info.id] = info;
        (info.inputs || []).forEach(function(input){ input.link = null; });
        (info.outputs || []).forEach(function(output){ output.links = []; });
    });
    data.links = [];
    links.forEach(function(link){
        var from = nodes[link.from[0]] ? link.from : getOrigin(link.from);
        if(!from || !nodes[from[0]] || !nodes[link.to[0]])
            return;
        var id = data.links.length + 1;
        var output = (nodes[from[0]].outputs || [])[from[1]];
        if(!output)
            return;
        output.links.push(id);
        nodes[link.to[0]].inputs[link.to[1]].link = id;
        data.links.push([id, from[0], from[1], link.to[0], link.to[1], output.type]);
    });
    data.last_link_id = data.links.length;
    return data;
};

//*********************************************************************************
// What can be seen of a material from outside
//*********************************************************************************

// The properties of the global nodes that can be changed, by type of node
var VALUES = {
    "constants/Number": ["value"],
    "constants/Color": ["color"],
    "constants/ConstVec2": ["v1", "v2"],
    "constants/ConstVec3": ["v1", "v2", "v3"],
    "constants/ConstVec4": ["v1", "v2", "v3", "v4"]
};
var AXES = {v1:" x", v2:" y", v3:" z", v4:" w"};
var descriptions = new WeakMap(); // by the data of the graph, that is never changed

/**
 * @method describeMaterial
 * @param {Object} data a saved graph
 * @return {Object} channels: {name: {type, actual}}, and parameters: [{key, node, property, value, options, image}]. key is the name
 *                  for the person, and image is "texture" or "cubemap" if it is one
 */
ShaderGraph.describeMaterial = function(data)
{
    if(descriptions.has(data))
        return descriptions.get(data);
    var graph = ShaderGraph.createTemporary(LiteGraph.cloneObject(ShaderGraph.bypassReroutes(data)));
    var output = graph.findNodesByType(OUTPUT)[0];
    var description = {channels: output ? output.getChannels() : {}, parameters: getParameters(graph)};
    descriptions.set(data, description);
    return description;
};

function getParameters(graph)
{
    var parameters = [];
    var used = {material:1, images:1, is_global:1, global_name:1};
    function add(name, parameter)
    {
        var key = name;
        for(var i = 2; key in used; ++i) // also the names that every object has
            key = name + " " + i;
        used[key] = 1;
        parameters.push(Object.assign({key: key}, parameter));
    }
    graph.getShaderNodes().forEach(function(node){
        if(!node.properties.is_global)
            return;
        var named = node.properties.global_name && node.properties.global_name != node.constructor.title;
        var name = String(named ? node.properties.global_name : node.title + " " + node.id);
        if(node.getTextureUniform){
            add(name, {node: node.id, image: node.is_cube ? "cubemap" : "texture",
                value: {name: node.properties.name, texture_url: node.properties.texture_url}});
            return;
        }
        (VALUES[node.type] || []).forEach(function(property){
            var options = Object.assign({}, node.options[property], property == "color" ? {is_color:1} : null);
            add(name + (AXES[property] || ""), {node: node.id, property: property, value: node.properties[property], options: options});
        });
    });
    return parameters;
}

// The value of a parameter in a Material node, or the one of the material if it is not valid: it can come from a file
function getParameterValue(parameter, properties)
{
    if(parameter.image){
        var image = has(properties.images, parameter.key) && properties.images[parameter.key];
        return image && typeof image.name == "string" ? image : parameter.value;
    }
    var value = has(properties, parameter.key) ? properties[parameter.key] : parameter.value;
    if(typeof parameter.value == "number")
        return typeof value == "number" && isFinite(value) ? value : parameter.value;
    return /^#[a-f\d]{6}$/i.test(value) ? value : parameter.value;
}

function setParameter(parameter, properties, target)
{
    var value = getParameterValue(parameter, properties);
    if(parameter.image){
        target.name = value.name;
        target.texture_url = value.texture_url || "";
    } else {
        target[parameter.property] = value;
    }
}

//*********************************************************************************
// Expansion
//*********************************************************************************

/**
 * @param {ShaderGraph} graph
 * @param {Object} target one of EZShaderLib.targets, it knows the value of the inputs that are not connected
 * @param {Number} only the id of the only Material node to expand [optional]
 */
function Expansion(graph, target, only)
{
    this.graph = graph;
    this.target = target;
    this.only = only;
    this.nodes = [];
    this.links = [];
    this.groups = [];
    this.call_names = [];
    this.parameters = []; // the ones that have to be read from a Material node each time
    this.bottom = graph._nodes.reduce(function(bottom, node){ return Math.max(bottom, node.pos[1] + node.size[1]); }, 0);

    // The names of some variables are an id and the position of an input, like float_120. With ids that are longer than the
    // ones of the graph, and with the same length, they are never the same.
    // The reroutes do not count, so the names are the same without them.
    var last = graph._nodes.reduce(function(last, node){
        return node.type == REROUTE && only === undefined ? last : Math.max(last, Number(node.id) || 0);
    }, 0);
    this.next_id = Math.pow(10, String(last).length + 1);
}

Expansion.prototype.add = function(info)
{
    if(this.nodes.length >= MAX_NODES)
        throw new Error("The materials of this graph have too many nodes");
    this.nodes.push(info);
    return info;
};

Expansion.prototype.create = function(type, properties, pos)
{
    var info = LiteGraph.cloneObject(LiteGraph.createNode(type).serialize());
    info.id = this.next_id++;
    info.pos = [pos[0], pos[1]];
    Object.assign(info.properties, properties);
    return this.add(info);
};

Expansion.prototype.link = function(from, id, slot)
{
    if(from)
        this.links.push({from: from, to: [id, slot]});
};

// The slot with the value of a channel in its type
Expansion.prototype.convert = function(channel)
{
    if(channel.actual == channel.type)
        return channel.from;
    if(!channel.converted){
        var source = this.nodes.filter(function(info){ return info.id == channel.from[0]; })[0];
        var info = this.create("materials/Convert", {type: channel.type}, source ? [source.pos[0] + source.size[0] + 30, source.pos[1]] : [0, 0]);
        info.outputs[0].type = channel.type;
        info.outputs[0].types = {};
        info.outputs[0].types[channel.type] = 1;
        this.link(channel.from, info.id, 0);
        channel.converted = [info.id, 0];
    }
    return channel.converted;
};

// The name of the function of a material. The codes add some endings to it
Expansion.prototype.getCallName = function(title)
{
    var that = this;
    var name = ShaderNode.prototype.getTitleName.call({title: title, type: "materials/MaterialCall"}) || "graph";
    function isFree(name)
    {
        return !that.call_names.some(function(other){
            return name == other || [[name, other], [other, name]].some(function(pair){
                return pair[0].indexOf(pair[1]) == 0 && /^(_(normal|nx|ny))+$/.test(pair[0].slice(pair[1].length));
            });
        });
    }
    var result = name;
    for(var i = 2; !isFree(result); ++i)
        result = name.replace(/_/g, "") + i;
    this.call_names.push(result);
    return result;
};

// Returns the channels of a material as the results of its function
Expansion.prototype.addCall = function(channels, title, uv, pos)
{
    var names = Object.keys(channels);
    if(!names.length)
        return channels;
    var that = this;
    var info = this.create("materials/MaterialCall", {name: this.getCallName(title),
        channels: names.map(function(name){ return {name: name, type: channels[name].type}; })}, pos);
    info.outputs = [];
    this.link(uv, info.id, 0);
    var result = {};
    names.forEach(function(name, i){
        var type = channels[name].type;
        var types = {};
        types[type] = 1;
        info.inputs.push({name: name, type: "", types: {float:1, vec2:1, vec3:1, vec4:1}, link: null});
        info.outputs.push({name: name, type: type, types: types, links: []});
        that.link(channels[name].from, info.id, i + 1);
        result[name] = {from: [info.id, i], type: type, actual: type};
    });
    return result;
};

// What a material has in a channel that it does not use
Expansion.prototype.getDefault = function(name, type, pos)
{
    if(name == "normal")
        return [this.create("materials/MeshNormal", {}, pos).id, 0];
    var value = this.target.getInputDefault(name, this.graph.material);
    return [(type == "vec3" ? this.create("constants/ConstVec3", {v1: value, v2: value, v3: value}, pos)
        : this.create("constants/Number", {value: value}, pos)).id, 0];
};

Expansion.prototype.mix = function(info, a, b, alpha)
{
    var that = this;
    var channels = {};
    Object.keys(Object.assign({}, a, b)).forEach(function(name, i){
        var type = has(a, name) && a[name].type == "vec3" || has(b, name) && b[name].type == "vec3" ? "vec3" : "float";
        var x = info.pos[0], y = info.pos[1] + i * 100;
        var sides = [a, b].map(function(side, j){
            var pos = [x - 200, y + j * 45];
            if(!has(side, name))
                return that.getDefault(name, type, pos);
            var from = that.convert(side[name]);
            if(type == "float" || side[name].type == "vec3")
                return from;
            // only the vertex offset can be of both types: a number moves the vertices along their normal
            var mul = that.create("math/Mul", {}, pos);
            that.link([that.create("coordinates/NormalLocal", {}, [x - 400, pos[1]]).id, 0], mul.id, 0);
            that.link(from, mul.id, 1);
            return [mul.id, 0];
        });
        var mix = that.create("math/Mix", {alpha: info.properties.alpha}, [x, y]);
        that.link(sides[0], mix.id, 0);
        that.link(sides[1], mix.id, 1);
        that.link(alpha, mix.id, 2);
        channels[name] = {from: [mix.id, 0], type: type, actual: type};
    });
    return channels;
};

// The links if Output only had the material of the node `shown`
Expansion.prototype.showOnly = function(data, links)
{
    var output = data.nodes.filter(function(info){ return info.type == OUTPUT; })[0];
    if(!output)
        return links;
    var slot = output.inputs.findIndex(function(input){ return input.name == "material"; });
    return links.filter(function(link){ return link.to[0] != output.id; }).concat({from: [this.shown, 0], to: [output.id, slot]});
};

/**
 * Adds the nodes of a graph, and the ones of its materials
 * @param {Object} data a saved graph
 * @param {Object} inside how it is used, if it is a material: {uv, properties, title, pos}
 * @return {Object} its channels, if it is a material
 */
Expansion.prototype.addGraph = function(data, inside)
{
    var that = this;
    var ids = {}, infos = {}, incoming = {}, bundles = {};
    var described = inside && ShaderGraph.describeMaterial(data);
    if(inside || this.only === undefined)
        data = ShaderGraph.bypassReroutes(data);
    else // the other ones are still useful for the person
        data = ShaderGraph.bypassReroutes(data, function(from){
            return !!from && data.nodes.some(function(info){ return info.id == from[0] && from[1] == 0 && (info.type == MATERIAL || info.type == MIX); });
        });
    var links = readLinks(data);
    if(!inside && this.shown !== undefined)
        links = this.showOnly(data, links);
    links.forEach(function(link){ (incoming[link.to[0]] = incoming[link.to[0]] || {})[link.to[1]] = link; });
    data.nodes.forEach(function(info){ infos[info.id] = info; });

    var expands_mixes = inside || this.only === undefined
        || links.some(function(link){ return link.from[0] == that.only && link.from[1] == 0; });
    function isExpanded(info)
    {
        if(info.type == MIX)
            return expands_mixes;
        return info.type == MATERIAL && (inside || that.only === undefined || info.id == that.only);
    }

    function getLink(id, slot)
    {
        return incoming[id] && incoming[id][slot];
    }

    // where a link comes from, in the new graph. null if there is nothing there
    function getOrigin(link)
    {
        var info = link && infos[link.from[0]];
        if(!info)
            return null;
        if(!isExpanded(info))
            return ids[info.id] || null;
        var output = info.outputs && info.outputs[link.from[1]];
        var bundle = output ? getBundle(info) : null;
        return has(bundle, output && output.name) ? that.convert(bundle[output.name]) : null;
    }

    function getSlot(link)
    {
        var origin = getOrigin(link);
        return typeof origin == "number" ? [origin, link.from[1]] : origin;
    }

    function getBundle(info)
    {
        if(!info || info.type != MATERIAL && info.type != MIX)
            return {};
        if(!has(bundles, info.id)){
            bundles[info.id] = {}; // if the links are a loop there is nothing at the end
            bundles[info.id] = readBundle(info);
        }
        return bundles[info.id];
    }

    function getLinkedBundle(link)
    {
        return link ? getBundle(infos[link.from[0]]) : {};
    }

    function readBundle(info)
    {
        if(info.type == MIX)
            return that.mix(info, getLinkedBundle(getLink(info.id, 0)), getLinkedBundle(getLink(info.id, 1)), getSlot(getLink(info.id, 2)));

        var materials = inside ? data.materials : that.graph.materials;
        var name = info.properties.material;
        if(!name) // no graph was chosen yet
            return {};
        if(!has(materials, name))
            throw new Error("The graph does not have the material " + name + ". Use Update in the menu of its node");
        if(!isExpanded(info)){ // it stays as it is
            var channels = {};
            info.outputs.forEach(function(output, slot){
                if(slot > 0)
                    channels[output.name] = {from: [info.id, slot], type: output.type, actual: output.type};
            });
            return channels;
        }
        // the properties of the real node, to see the changes
        var node = !inside && that.graph.getNodeById(info.id);
        return that.addGraph(materials[name].graph, {
            uv: getSlot(getLink(info.id, 0)) || inside && inside.uv,
            properties: node ? node.properties : info.properties,
            is_live: !!node,
            title: info.title || name,
            pos: info.pos
        });
    }

    // inside of its function, the texture coordinates are a parameter
    var outer_uv = inside && inside.uv;
    var is_function = inside && this.only === undefined;
    if(is_function && outer_uv)
        inside = Object.assign({}, inside, {uv: [this.create("materials/MaterialUVs", {}, inside.pos).id, 0]});

    // nodes
    var offset = inside ? this.placeGraph(data.nodes, inside) : [0, 0];
    var added = [];
    data.nodes.forEach(function(info){
        if(isExpanded(info) || inside && info.type == OUTPUT)
            return;
        var pos = [Number(info.pos[0]) + offset[0], Number(info.pos[1]) + offset[1]];
        if(inside && inside.uv && info.type == UVS){
            ids[info.id] = that.addTiling(info, inside.uv, pos);
            return;
        }
        var copy = LiteGraph.cloneObject(info);
        copy.pos = pos;
        if(inside)
            copy.id = that.next_id++;
        ids[info.id] = copy.id;
        that.add(copy);
        added.push({info: info, copy: copy});
    });

    if(inside)
        described.parameters.forEach(function(parameter){
            var found = added.filter(function(item){ return item.info.id == parameter.node; })[0];
            if(!found)
                return;
            setParameter(parameter, inside.properties, found.copy.properties);
            if(!parameter.image){
                // the names of the uniforms say which material they are of
                var is_titled = found.copy.title && found.copy.title != LiteGraph.registered_node_types[found.copy.type].title;
                found.copy.title = inside.title + " " + (is_titled ? found.copy.title : found.copy.properties.global_name || "");
                if(inside.is_live)
                    that.parameters.push({id: found.copy.id, parameter: parameter, properties: inside.properties});
            }
        });

    // links
    added.forEach(function(item){
        var info = item.info, id = item.copy.id;
        var type = LiteGraph.registered_node_types[info.type];
        var uv_input = type && type.prototype.uv_input;
        (info.inputs || []).forEach(function(input, slot){
            var link = getLink(info.id, slot);
            if(info.type == OUTPUT && input.name == "material" && link && infos[link.from[0]] && isExpanded(infos[link.from[0]])){
                // it gives everything that is not connected by itself
                var bundle = getLinkedBundle(link);
                info.inputs.forEach(function(other, i){
                    if(has(bundle, other.name) && !getLink(info.id, i))
                        that.link(bundle[other.name].from, id, i);
                });
                return;
            }
            that.link(getSlot(link) || (inside && inside.uv && uv_input === slot ? inside.uv : null), id, slot);
        });
    });
    if(!inside)
        return null;

    // channels
    var output = data.nodes.filter(function(info){ return info.type == OUTPUT; })[0];
    described = described.channels;
    var channels = {};
    (output && output.inputs || []).forEach(function(input, slot){
        var link = getLink(output.id, slot);
        if(input.name == "material"){
            var bundle = getLinkedBundle(link);
            for(var name in bundle)
                if(!has(channels, name))
                    channels[name] = bundle[name];
            return;
        }
        var from = getSlot(link);
        if(from && has(described, input.name))
            channels[input.name] = {from: from, type: described[input.name].type, actual: described[input.name].actual};
    });
    return is_function ? this.addCall(channels, inside.title, outer_uv, inside.pos) : channels;
};

// The texture coordinates of a material, when something is connected to its UVs. Returns the slot that replaces them
Expansion.prototype.addTiling = function(info, uv, pos)
{
    var u = Number(info.properties.UTiling), v = Number(info.properties.VTiling);
    if(u == 1 && v == 1)
        return uv;
    var mul = this.create("math/Mul", {}, pos);
    if(info.title)
        mul.title = info.title;
    this.link(uv, mul.id, 0);
    this.link([this.create("constants/ConstVec2", {v1: u, v2: v}, [pos[0] - 170, pos[1] + 30]).id, 0], mul.id, 1);
    return mul.id;
};

// Each material goes under everything else, in a group. Returns how much its nodes have to move.
Expansion.prototype.placeGraph = function(nodes, inside)
{
    var left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    nodes.forEach(function(info){
        if(info.type == OUTPUT)
            return;
        left = Math.min(left, info.pos[0]);
        top = Math.min(top, info.pos[1]);
        right = Math.max(right, info.pos[0] + info.size[0]);
        bottom = Math.max(bottom, info.pos[1] + info.size[1]);
    });
    if(!isFinite(left + top + right + bottom))
        return [0, 0];
    var x = inside.pos[0] - (right - left), y = this.bottom + 120;
    this.bottom = y + bottom - top;
    this.groups.push({title: inside.title, bounding: [x - 30, y - 60, right - left + 60, bottom - top + 90], color: "#555", font_size: 24});
    return [x - left, y - top];
};

// The data to configure a graph
Expansion.prototype.run = function()
{
    var data = this.graph.serialize();
    this.addGraph(data, null);

    var nodes = {};
    this.nodes.forEach(function(info){
        nodes[info.id] = info;
        (info.inputs || []).forEach(function(input){ input.link = null; });
        (info.outputs || []).forEach(function(output){ output.links = []; });
    });
    data.nodes = this.nodes;
    data.links = [];
    this.links.forEach(function(link, i){
        var origin = nodes[link.from[0]], target = nodes[link.to[0]];
        var output = origin && origin.outputs && origin.outputs[link.from[1]];
        var input = target && target.inputs && target.inputs[link.to[1]];
        if(!output || !input)
            return;
        input.link = i + 1;
        output.links.push(i + 1);
        data.links.push([i + 1, link.from[0], link.from[1], link.to[0], link.to[1], output.type]);
    });
    data.last_link_id = this.links.length;
    data.last_node_id = this.nodes.reduce(function(last, info){ return Math.max(last, Number(info.id) || 0); }, 0);
    data.groups = data.groups.concat(this.groups);
    return data;
};

//*********************************************************************************
// ShaderGraph
//*********************************************************************************

// A graph that is not shown to anyone, so it does not say that it changes
ShaderGraph.createTemporary = function(data)
{
    var graph = new ShaderGraph();
    graph.is_temporary = true;
    graph.configure(data);
    return graph;
};

/**
 * The same graph with the nodes of its materials, to write the shader
 * @method expandMaterials
 * @param {Object} target one of EZShaderLib.targets
 * @param {Number} shown the id of a Material or MaterialMix node, to have only its material in Output [optional]
 * @return {ShaderGraph} null if there is nothing to expand
 */
ShaderGraph.prototype.expandMaterials = function(target, shown)
{
    if(!this._nodes.some(function(node){ return node.type == MATERIAL || node.type == MIX || node.type == REROUTE; }))
        return null;
    var expansion = new Expansion(this, target);
    expansion.shown = shown;
    var graph = ShaderGraph.createTemporary(expansion.run());
    graph.shader_target = this.shader_target;
    graph.scene_properties = this.scene_properties;

    // the globals of this graph are the same objects, and the ones of the materials are new
    var that = this;
    graph._nodes.forEach(function(node){
        if(has(that.globals, node.id))
            graph.globals[node.id] = that.globals[node.id];
        else if(node.properties && node.properties.is_global && !that.getNodeById(node.id) && node.callbackIsGlobal)
            node.callbackIsGlobal();
        if(node.getTextureUniform)
            node.onExecute(); // asks for its image
    });
    expansion.parameters.forEach(function(item){
        var node = graph.getNodeById(item.id);
        var global = graph.globals[item.id];
        if(!node || !global)
            return;
        var getValue = global.getValue;
        global.getValue = function(){
            setParameter(item.parameter, item.properties, node.properties);
            return getValue.call(this);
        };
    });
    return graph;
};

/**
 * Replaces a Material node by the nodes of the material. What it mixes with other materials is also turned into nodes.
 * @method turnIntoNodes
 * @param {LGraphNode} node
 */
ShaderGraph.prototype.turnIntoNodes = function(node)
{
    var data = new Expansion(this, this.shader_target || EZShaderLib.targets.webgl, node.id).run();
    var views = (this.list_of_graphcanvas || []).map(function(canvas){
        return {canvas: canvas, scale: canvas.ds.scale, offset: [canvas.ds.offset[0], canvas.ds.offset[1]]};
    });
    this.configure(data);
    views.forEach(function(view){ // it goes to the origin when a graph is opened
        view.canvas.ds.scale = view.scale;
        view.canvas.ds.offset[0] = view.offset[0];
        view.canvas.ds.offset[1] = view.offset[1];
        view.canvas.setDirty(true, true);
    });
};

// Only what is needed of a saved graph
function cleanMaterial(data)
{
    if(!data || !Array.isArray(data.nodes) || !data.nodes.some(function(info){ return info && info.type == OUTPUT; }))
        throw new Error("It is not a graph with an Output node");
    data = LiteGraph.cloneObject(data);
    data.nodes.forEach(function(info){
        delete info.codes;
        delete info.node_path;
        delete info.shader_piece;
    });
    var result = {nodes: data.nodes, links: readLinks(data).map(function(link, i){ return [i + 1].concat(link.from, link.to, ""); })};
    // the links have new ids
    var nodes = {};
    result.nodes.forEach(function(info){
        nodes[info.id] = info;
        (info.inputs || []).forEach(function(input){ input.link = null; });
        (info.outputs || []).forEach(function(output){ output.links = []; });
    });
    result.links = result.links.filter(function(link){
        var output = nodes[link[1]] && nodes[link[1]].outputs && nodes[link[1]].outputs[link[2]];
        var input = nodes[link[3]] && nodes[link[3]].inputs && nodes[link[3]].inputs[link[4]];
        if(!output || !input)
            return false;
        input.link = link[0];
        output.links.push(link[0]);
        return true;
    });
    if(data.materials)
        result.materials = data.materials;
    return result;
}

/**
 * Saves a copy of another graph, to use it in Material nodes
 * @method addMaterial
 * @param {String} name
 * @param {Object} data the saved graph
 * @param {String} source where it comes from, to update it [optional]
 * @return {String} the name that it has here, it is another one if there is a different material with the same
 */
ShaderGraph.prototype.addMaterial = function(name, data, source)
{
    var graph = cleanMaterial(data);
    var content = JSON.stringify(graph);
    var key = name;
    for(var i = 2; key in this.materials && !(has(this.materials, key) && JSON.stringify(this.materials[key].graph) == content); ++i)
        key = name + " " + i;
    if(!has(this.materials, key))
        this.materials[key] = {source: source || "", graph: graph};
    return key;
};

/**
 * Changes a material for a new version. The nodes keep their links and the values that were changed in them.
 * @method updateMaterial
 */
ShaderGraph.prototype.updateMaterial = function(name, data)
{
    var graph = cleanMaterial(data);
    var nodes = this.findNodesByType(MATERIAL).filter(function(node){ return node.properties.material == name; });
    var previous = has(this.materials, name) ? ShaderGraph.describeMaterial(this.materials[name].graph).parameters : [];
    nodes.forEach(function(node){
        previous.forEach(function(parameter){
            if(JSON.stringify(getParameterValue(parameter, node.properties)) != JSON.stringify(parameter.value))
                return;
            if(parameter.image)
                delete node.properties.images[parameter.key];
            else
                delete node.properties[parameter.key];
        });
    });
    this.materials[name] = {source: has(this.materials, name) ? this.materials[name].source : "", graph: graph};
    nodes.forEach(function(node){ node.readMaterial(); });
    this.updateExecutionOrder();
};

ShaderGraph.prototype.getMaterial = function(name)
{
    return has(this.materials, name) ? this.materials[name] : null;
};

// The ones that are used, to save them
ShaderGraph.prototype.getUsedMaterials = function()
{
    var that = this;
    var materials = {};
    this.findNodesByType(MATERIAL).forEach(function(node){
        if(has(that.materials, node.properties.material))
            materials[node.properties.material] = that.materials[node.properties.material];
    });
    return materials;
};
