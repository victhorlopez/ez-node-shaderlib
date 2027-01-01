import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { getSceneCode } from './scene_code.js';

var scene_distance_piece = new PProcedural("scene_distance", "sceneDistanceAt", null, {v_coord:1});

// SceneDepth is for a surface, and it only reads what is behind it. This one can look at other places, to find the edges
function LGraphSceneDistance()
{
    this.addShaderOutput("distance","float", {float:1});
    this.addShaderInput("UVs","vec2", {vec2:1});
    this.properties = { mode:"From camera" };
    this.options = { mode:{multichoice:Object.keys(LGraphSceneDistance.modes)} };
}

// What the targets call them
LGraphSceneDistance.modes = {"From camera": "camera", "Camera 0-1": "linear"};

LGraphSceneDistance.title = "SceneDistance";
LGraphSceneDistance.desc = "How far is what is seen. From camera: the distance to the camera, straight ahead. Camera 0-1: the same, from the nearest to the farthest that the camera sees";

LGraphSceneDistance.prototype.processInputCode = function(scope)
{
    this.codes[0] = getSceneCode(this, scene_distance_piece, "scene_distance", [LGraphSceneDistance.modes[this.properties.mode] || "camera"], scope);
}

LiteGraph.registerShaderNodeType("postprocess/"+LGraphSceneDistance.title, LGraphSceneDistance);
