import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { getSceneCode } from './scene_code.js';

var scene_color_piece = new PProcedural("scene_color", "sceneColor", null, {v_coord:1});

function LGraphSceneColor()
{
    this.addShaderOutput("color","vec4", {vec4:1});
    this.addShaderInput("UVs","vec2", {vec2:1});
}

LGraphSceneColor.title = "SceneColor";
LGraphSceneColor.desc = "The image before this effect: the scene, or what the effect before this one gives";

LGraphSceneColor.prototype.processInputCode = function(scope)
{
    this.codes[0] = getSceneCode(this, scene_color_piece, "scene_color", [], scope);
}

LiteGraph.registerShaderNodeType("postprocess/"+LGraphSceneColor.title, LGraphSceneColor);
