import { ShaderGraph } from './shader_graph.js';

/**
 * What a graph makes: the material of a mesh, or a post-process, that changes the image of the whole scene. It is saved in
 * graph.kind, and without it a graph is a material. Each kind has its own output node, and some nodes only work in one of them.
 */
var KINDS = {
    material: {output: "core/Output"},
    postprocess: {output: "postprocess/ScreenOutput"}
};

// They read the mesh, and the image of the scene has none
var ONLY_MATERIAL = {};
["core/Output", "constants/InstanceID", "coordinates/CameraToPixelWS", "coordinates/Depth", "coordinates/FrontFacing", "coordinates/InfiniteFloor", "coordinates/InstanceGrid",
    "coordinates/NormalLocal", "coordinates/PixelNormalWS", "coordinates/SceneDepth", "coordinates/VertexPositionLocal", "coordinates/VertexPositionWS",
    "math/Fresnel", "math/NormalBlend", "procedural/HeightToNormal", "procedural/Waves", "procedural/Volume", "coordinates/InsidePosition", "procedural/Interior", "procedural/GravityLens", "procedural/Gem",
    "texture/Triplanar"].forEach(function(type){ ONLY_MATERIAL[type] = true; });

ShaderGraph.kinds = Object.keys(KINDS);

/**
 * If a type of node can be used in a kind of graph
 * @method acceptsNode
 * @param {String} kind one of ShaderGraph.kinds
 * @param {String} type
 */
ShaderGraph.acceptsNode = function(kind, type)
{
    if(kind == "postprocess")
        return !ONLY_MATERIAL[type] && type.indexOf("materials/") != 0;
    return type.indexOf("postprocess/") != 0;
};

// The type of the output node of a kind
ShaderGraph.getOutputType = function(kind)
{
    return (KINDS[kind] || KINDS.material).output;
};

// null if the graph does not have it
ShaderGraph.prototype.getOutputNode = function()
{
    return this.findNodesByType(ShaderGraph.getOutputType(this.kind))[0] || null;
};

// If it is a post-process that gives the image as it is: its output has the one of the scene, and nothing else
ShaderGraph.prototype.isPassThrough = function()
{
    var output = this.kind == "postprocess" && this.getOutputNode();
    var node = output && output.getInputNode(0);
    return !!node && node.type == "postprocess/SceneColor" && !node.getInputNode(0);
};

// A file or a paste can have nodes that are not for this kind. It is better to say it than to give another image
ShaderGraph.prototype.checkKind = function()
{
    var kind = this.kind;
    var node = this.getShaderNodes().filter(function(node){ return !ShaderGraph.acceptsNode(kind, node.type); })[0];
    if(node)
        throw new Error(node.type.split("/").pop() + " only works in a " + (kind == "postprocess" ? "material" : "post-process"));
};

/**
 * Each target has its own effects. What it can not write is an error, an image without it would seem to be right
 * @method checkEffects
 * @param {Object} target one of EZShaderLib.targets
 */
ShaderGraph.prototype.checkEffects = function(target)
{
    var effects = target.screen_effects || [];
    var node = this.getShaderNodes().filter(function(node){ return node.screen_effect && effects.indexOf(node.screen_effect) == -1; })[0];
    if(node)
        throw new Error(node.type.split("/").pop() + " does not work in " + target.label);
};
