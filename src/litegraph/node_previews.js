import { LGraphNode, LiteGraph } from './litegraph.js';
import { CodePiece, EZShaderLib, PFormula } from '../core/index.js';
import { ShaderGraph } from './shader_graph.js';
import { ShaderNode } from './shader_node.js';

/**
 * Images of the value of each node, drawn inside of it. This file has the code of the shaders and the space in the nodes. The
 * page makes the images: it has to set graph.show_previews, and canvas.getPreviewImage(node) has to return the image, or null.
 *
 * All the nodes have one by default. node.flags.hide_preview, that is saved with the graph, says that a node does not want it.
 */

// They have the same value everywhere, or show it already
var WITHOUT_PREVIEW = {};
["core/Output", "postprocess/ScreenOutput", "postprocess/ScreenSize", "constants/Color", "constants/Number", "constants/FrameTime", "constants/Time", "constants/InstanceID",
    "constants/ConstVec2", "constants/ConstVec3", "constants/ConstVec4", "coordinates/InfiniteFloor", "coordinates/InstanceGrid",
    "coordinates/Depth", "coordinates/FrontFacing", "texture/TextureSample", "texture/TextureSampleCube",
    "materials/Convert", "materials/MeshNormal", "tools/Reroute"].forEach(function(type){ WITHOUT_PREVIEW[type] = true; });

var MATERIALS = {"materials/Material": true, "materials/MaterialMix": true}; // they show the material with its light

// Most distances are more than 1, that is white. So they are seen from black, near, to white, far: 3 is in the middle
var DISTANCES = {"postprocess/SceneDistance": true, "coordinates/SceneDepth": true};
var distance_piece = new PFormula("seen_distance", function(w, distance){
    var cube = w.op("float", "*", w.op("float", "*", distance, distance), distance);
    return ["float", w.op("float", "/", cube, w.op("float", "+", cube, "27.0"))];
});

var SPACE = 130; // that the image adds to the height of the node
var MARGIN = 6;
var ICON = 12;

var NEEDS_MESH = /\b(v_pos|v_local_pos|v_local_normal|view_dir|half_dir|normal|pixel_normal_ws|reflected_vector|TBN|depth)\b/;
var NEEDS_SURFACE = /\bsceneDistance\b/;
var NEEDS_SCENE = /\b(sceneDistance|sceneCameraDistance|sceneLinearDepth)\b/;
var NEEDS_IMAGE = /\b(screenColor|screenPixels|screenDistance|screenLinearDepth|screenBlur|screenGlow|screenOcclusion|screenFocus|screenFXAA|screenSMAA|input)\b/;
var NEEDS_TIME = /\b(u_time|u_frame_time)\b/;

//*********************************************************************************
// Nodes
//*********************************************************************************

// if the node can have a preview
ShaderNode.prototype.hasPreview = function()
{
    if(this.type == "coordinates/SceneDepth") // without the scene it is only a number
        return !!this.graph && !!this.graph.shader_target && !!this.graph.shader_target.reads_scene;
    if(MATERIALS[this.type]) // not until it has a graph, or something to mix
        return Object.keys(this.getChannels()).length > 0;
    return !WITHOUT_PREVIEW[this.type];
};

ShaderNode.prototype.isPreviewVisible = function()
{
    return !!this.graph && !!this.graph.show_previews && this.hasPreview() && !this.flags.hide_preview;
};

ShaderNode.prototype.togglePreview = function()
{
    if(this.flags.hide_preview)
        delete this.flags.hide_preview;
    else
        this.flags.hide_preview = true;
    this.updatePreviewSize();
    this.setDirtyCanvas(true, true);
    if(this.graph && this.graph.onPreviewToggled)
        this.graph.onPreviewToggled(this);
};

// preview_height is the part of the height that is for the image. It is not saved, so the files do not depend on it.
ShaderNode.prototype.updatePreviewSize = function()
{
    var height = this.isPreviewVisible() ? SPACE : 0;
    var previous = this.preview_height || 0;
    if(height == previous)
        return;
    this.preview_height = height;
    this.size[1] += height - previous;
    if(height) // older graphs have nodes that are smaller than their slots
        this.size[1] = Math.max(this.size[1], this.computeSize()[1]);
};

ShaderNode.prototype.computeSize = function()
{
    var size = LGraphNode.prototype.computeSize.apply(this, arguments);
    size[1] += this.preview_height || 0;
    return size;
};

ShaderNode.prototype.configure = function(info)
{
    this.preview_height = 0; // the saved size does not have it
    LGraphNode.prototype.configure.call(this, info);
};

// The place of the image, [x, y, side]. It is a square under the slots, that grows with the node.
ShaderNode.prototype.getPreviewArea = function()
{
    var top = this.computeSize()[1] - this.preview_height;
    var side = Math.min(this.size[0] - 2 * MARGIN, this.size[1] - top - MARGIN);
    return [(this.size[0] - side) / 2, this.size[1] - side - MARGIN, side];
};

// The icon is at the right of the title
ShaderNode.prototype.onMouseDown = function(e, pos)
{
    var is_icon = this.graph && this.graph.show_previews && this.hasPreview() && !this.flags.collapsed
        && pos[1] < 0 && pos[0] > this.size[0] - ICON - 2 * MARGIN;
    if(!is_icon)
        return false;
    this.togglePreview();
    return true; // the node is not dragged
};

ShaderNode.prototype.drawPreview = function(ctx, canvas)
{
    if(!this.graph || !this.graph.show_previews || !this.hasPreview() || this.flags.collapsed)
        return;
    ctx.save();
    ctx.globalAlpha = canvas.editor_alpha;
    ctx.shadowColor = "transparent";
    if(canvas.ds.scale >= 0.6){ // an eye, closed without the preview
        var x = this.size[0] - MARGIN - ICON / 2, y = -LiteGraph.NODE_TITLE_HEIGHT / 2;
        ctx.fillStyle = this.color || this.constructor.color || LiteGraph.NODE_DEFAULT_COLOR; // over a long title
        ctx.fillRect(x - ICON / 2 - 3, y - ICON / 2, ICON + 4, ICON);
        ctx.strokeStyle = ctx.fillStyle = this.color ? "#333" : this.preview_height ? "#DDD" : "#888";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - ICON / 2, y);
        ctx.quadraticCurveTo(x, y + ICON * 0.6, x + ICON / 2, y);
        if(this.preview_height)
            ctx.quadraticCurveTo(x, y - ICON * 0.6, x - ICON / 2, y);
        ctx.stroke();
        if(this.preview_height){
            ctx.beginPath();
            ctx.arc(x, y, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    if(this.preview_height){
        var area = this.getPreviewArea();
        ctx.fillStyle = "#222";
        ctx.fillRect(area[0], area[1], area[2], area[2]);
        var image = canvas.getPreviewImage && canvas.getPreviewImage(this);
        if(image)
            ctx.drawImage(image, area[0], area[1], area[2], area[2]);
    }
    ctx.restore();
};

//*********************************************************************************
// Shaders
//*********************************************************************************

// the output that is shown: the first one that is used
function getPreviewSlot(node)
{
    var outputs = node.outputs || [];
    for(var i = 0; i < outputs.length; ++i)
        if(outputs[i].links && outputs[i].links.length)
            return i;
    return outputs.length && outputs[0].type == "Texture" ? 1 : 0; // the image itself is not a value
}

// with the code of the functions of the materials
function getPieceText(piece)
{
    return piece.getItems().map(function(item){
        var call = item.call;
        return call ? [call.uvs || "", getPieceText(call.body)].concat(Object.keys(call.outputs).map(function(channel){ return call.outputs[channel].value; })).join("\n")
            : item.str;
    }).join("\n");
}

function getText(code)
{
    return getPieceText(code.fragment) + "\n" + code.getOutputVar();
}

// The shader of the whole material that a node gives, as if it was the only thing in Output
function generateMaterialPreview(graph, node, target)
{
    var expanded = graph.expandMaterials(target, node.id);
    var output = expanded && expanded.findNodesByType("core/Output")[0];
    if(!output)
        return null;
    var shader = output.generateShader(target);
    shader.instances = 1;
    shader.shape = "material";
    shader.is_animated = [shader.material_code, shader.vertex_code, shader.fragment_code].some(function(code){ return !!code && NEEDS_TIME.test(code); });
    return shader;
}

function generatePreview(graph, node, colors, slot)
{
    var is_image_of_node = slot === undefined; // and not someone that asks for the exact value
    if(is_image_of_node)
        slot = getPreviewSlot(node);
    var path = node.node_path && node.node_path[slot];
    if(!path)
        return null;
    CodePiece.ORDER_MODIFIER = 0;
    Object.keys(path).map(function(id){ return path[id]; })
        .sort(function(a, b){ return a.order - b.order; })
        .forEach(function(other){ other.processInputCode(CodePiece.FRAGMENT); });
    var code = node.codes[slot];
    if(!code || !code.getOutputVar())
        return null;

    var output = node.outputs[slot];
    var type = LiteGraph.getOtputTypeFromMap(output.use_t ? node.T_out_types : output.types) || "float";
    var text = getText(code);
    if(is_image_of_node && DISTANCES[node.type] && node.properties.mode == "From camera"){
        var distance = code;
        code = distance_piece.getCode({out_var:node.getVarName("seen_distance"), args:[distance.getOutputVar()], scope:CodePiece.FRAGMENT, order:node.order + 0.5});
        code.merge(distance);
    }
    code = code.clone();
    code.output_var = EZShaderLib.convertType(code.getOutputVar(), type, "vec3");

    var is_image = NEEDS_IMAGE.test(text); // it reads the scene, like the post-process where it is
    var shader = is_image ? EZShaderLib.target.createPostProcess(code) : EZShaderLib.target.createPreview(code);
    shader.globals = graph.globals;
    shader.instances = 1;
    var needs_mesh = NEEDS_MESH.test(text);
    if(is_image)
        shader.shape = "image";
    else if(NEEDS_SCENE.test(text))
        shader.shape = needs_mesh || NEEDS_SURFACE.test(text) ? "scene" : "screen";
    else
        shader.shape = needs_mesh ? "sphere" : "plane";
    shader.is_animated = NEEDS_TIME.test(text);

    // an image is a color or data as in the material, or if it is not there, as what this node gives
    var tools = Object.create(LiteGraph.registered_node_types["core/Output"].prototype);
    tools.graph = graph;
    shader.samplers = tools.getSamplers(shader.uniforms || EZShaderLib.getUniforms(shader));
    var found = {};
    if(type == "vec3" || type == "vec4")
        (node.inputs || []).forEach(function(input, i){ tools.findColorTextures(node, i, found, {}); });
    shader.samplers.forEach(function(sampler){
        var uniform = sampler.uniform;
        sampler.color = colors.hasOwnProperty(uniform) ? colors[uniform] : tools.isColorTexture(uniform, !!found[uniform]);
    });
    return shader;
}

/**
 * Writes a shader for the preview of each node, that only shows its value, without light. Numbers are grey, and a vec2 is red and green.
 * The nodes that give a material show it with light.
 * Call it after the one of the material: it uses what that says about the images.
 * @method generatePreviews
 * @param {Object} target one of EZShaderLib.targets
 * @return {Object} by id of the node, the same as generateShader, with `shape` and `is_animated`. The nodes that do not have a value
 *                  are not there. The shape is "plane" or "sphere", and for what reads the depth of the scene, "scene", the mesh of
 *                  the material in its place, or "screen", everything that the camera sees.
 *                  "material" is a whole material, that needs the light of the scene.
 *                  "image" is not a material, it is a post-process, for what reads the image of the scene
 */
ShaderGraph.prototype.generatePreviews = function(target)
{
    var graph = this;
    var nodes = this.getShaderNodes().filter(function(node){ return node.isPreviewVisible(); });
    var shaders = {};
    nodes = nodes.filter(function(node){
        if(!MATERIALS[node.type])
            return true;
        try {
            var shader = generateMaterialPreview(graph, node, target);
            if(shader)
                shaders[node.id] = shader;
        } catch(error) {} // the shader of the graph has the same error
        return false;
    });
    this.generateOutputPreviews(target, nodes.map(function(node){ return {node: node}; })).forEach(function(shader, i){
        if(shader)
            shaders[nodes[i].id] = shader;
    });
    return shaders;
};

/**
 * The same for the value of some outputs, also of the nodes that do not show a preview. A whole material has none
 * @method generateOutputPreviews
 * @param {Object} target one of EZShaderLib.targets
 * @param {Array} requests [{node, slot}]. Without slot it is the output that the preview of the node shows
 * @return {Array} the shader of each one, null if it does not have a value
 */
ShaderGraph.prototype.generateOutputPreviews = function(target, requests)
{
    var shaders = requests.map(function(){ return null; });
    if(!requests.length)
        return shaders;
    var colors = {};
    (this.shader_output && this.shader_output.samplers || []).forEach(function(sampler){ colors[sampler.uniform] = !!sampler.color; });
    var graph = this;
    try {
        graph = this.expandMaterials(target) || this; // the nodes of this graph have the same id there
    } catch(error) { // a material is missing, and the shader of the graph already says it
        return shaders;
    }
    graph.updateVarNames();
    EZShaderLib.withTarget(target, function(){
        requests.forEach(function(request, i){
            var copy = graph.getNodeById(request.node.id);
            try {
                shaders[i] = copy && generatePreview(graph, copy, colors, request.slot) || null;
            } catch(error) { // it is not finished, or it has something that the target refuses
                return;
            }
        });
    });
    return shaders;
};
