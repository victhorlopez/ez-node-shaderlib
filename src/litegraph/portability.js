import { ShaderGraph } from './shader_graph.js';

/**
 * Where the effects of a post-process can be, to be able to take it to other engines. In three.js they can be anywhere. In Unity, Unreal
 * or Godot they are settings of a volume, and the engine draws them always in this order. The rest of the nodes are a shader, that
 * those engines can draw before all of them or after all of them, but not in the middle.
 */
var EFFECT_MOMENTS = ["AmbientOcclusion", "DepthOfField", "Bloom", "ToneMapping", "Antialiasing"];

// {node, slot} of what is connected to an input, without the reroutes. null if there is nothing
function getOrigin(node, slot)
{
    var link = node.graph.links[node.inputs[slot].link];
    var origin = link && node.graph.getNodeById(link.origin_id);
    if(!origin)
        return null;
    return origin.is_reroute ? origin.getOrigin() : {node: origin, slot: link.origin_slot};
}

// The first effects that are found going back from an input, and the nodes that read the image of the scene
function findImages(node, slot, found, visited)
{
    var origin = getOrigin(node, slot);
    if(!origin || visited[origin.node.id])
        return found;
    var other = origin.node;
    if(other.effect_moment){
        if(!found.effects.some(function(effect){ return effect.node == other && effect.slot == origin.slot; }))
            found.effects.push(origin);
        return found;
    }
    visited[other.id] = true;
    if(other.type == "postprocess/SceneColor" || other.screen_effect && !getOrigin(other, 0))
        found.scenes.push(other);
    (other.inputs || []).forEach(function(input, i){ findImages(other, i, found, visited); });
    return found;
}

/**
 * The effects of a post-process that are in a place that other engines do not have
 * @method getPortabilityWarnings
 * @return {Array} [{node, reason}], empty if all of it can be written for them
 */
ShaderGraph.prototype.getPortabilityWarnings = function()
{
    var output = this.kind == "postprocess" && this.getOutputNode();
    var warnings = [], visited = {};
    var add = function(node, reason){ warnings.push({node: node, reason: reason}); };
    var getName = function(node){ return node.type.split("/").pop(); };

    // `next` is the effect that reads it, and without it, it is the end of the graph
    var check = function(node, slot, next){
        var found = findImages(node, slot, {effects: [], scenes: []}, {});
        var direct = next && getOrigin(node, slot);
        found.effects.forEach(function(effect, i){
            var name = getName(effect.node);
            if(effect.slot > 0)
                add(effect.node, "only its color can be used, not \"" + effect.node.outputs[effect.slot].name + "\"");
            if(i > 0)
                add(effect.node, "it has to be in the same line as " + getName(found.effects[0].node) + ", one after the other");
            if(next && direct.node != effect.node)
                add(next, "there can not be other nodes between " + name + " and " + getName(next));
            else if(next && EFFECT_MOMENTS.indexOf(next.effect_moment) <= EFFECT_MOMENTS.indexOf(effect.node.effect_moment))
                add(next, next.type == effect.node.type ? "there can be only one " + name : "it has to be before " + name);
            if(visited[effect.node.id])
                return;
            visited[effect.node.id] = true;
            check(effect.node, 0, effect.node);
        });
        if(found.effects.length)
            found.scenes.forEach(function(scene){ add(scene, "the image before " + getName(found.effects[0].node) + " can not be read after it"); });
    };
    if(output)
        check(output, 0, null);
    return warnings;
};
