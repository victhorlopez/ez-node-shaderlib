import { PProcedural, PUVs } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { ShaderNode } from '../../shader_node.js';

// The coordinates of the patterns, the ones of the mesh if there is nothing connected
export function getPatternInputs(node, scope)
{
    var coordinate = node.getInputCode(0) || PUVs.getCode({order:node.order-1, scope:scope});
    var time = node.getInputCode(1); // it does not move without it
    return {
        coordinate: coordinate.getOutputVar(),
        time: time ? time.getOutputVar() : "0.0",
        type: node.getInputCode(0) ? node.getConnectedType(0) : "vec2",
        mergeIn: function(code){
            code.merge(coordinate);
            if(time)
                code.merge(time);
        }
    };
}

// With a vec3, like a position, they are solid: they do not need texture coordinates
export var pattern_coordinates = {vec2:1, vec3:1};

// graphs saved before only accepted a vec2
export function updatePatternInput()
{
    ShaderNode.prototype.onConfigure.call(this);
    this.inputs[0].types = pattern_coordinates;
}

// What each kind calls in the shader. All of them are sums of the noise of fractalNoise
var noise_kinds = {
    Smooth: new PProcedural("noise", "noise", "fractalNoise"),
    Ridged: new PProcedural("ridged", "noise", ["fractalNoise", "ridgedNoise"]),
    Turbulence: new PProcedural("turbulence", "noise", ["fractalNoise", "turbulentNoise"])
};
var noise_functions = {Smooth: "fractalNoise", Ridged: "ridgedNoise", Turbulence: "turbulentNoise"};

function LGraphNoise()
{
    this.addShaderOutput("result","float", {float:1});
    this.addShaderInput("coordinate","vec2", pattern_coordinates);
    this.addShaderInput("time","float", {float:1});
    this.properties = { Scale:5.0,
                        Octaves:3,
                        Type:"Smooth" };
    this.options = {    Scale:{step:0.1},
                        Octaves:{min:1, max:6, step:1},
                        Type:{multichoice:Object.keys(noise_kinds)}
    };
    this.shader_piece = noise_kinds.Smooth;
}

LGraphNoise.title = "Noise";
LGraphNoise.desc = "Smooth random pattern, from 0 to 1. Time changes its shape";

LGraphNoise.prototype.uv_input = 0;
LGraphNoise.prototype.onConfigure = updatePatternInput;

LGraphNoise.prototype.processInputCode = function(scope)
{
    var inputs = getPatternInputs(this, scope);
    var octaves = Math.min(6, Math.max(1, Math.round(this.properties.Octaves)));
    var type = noise_kinds.hasOwnProperty(this.properties.Type) ? this.properties.Type : "Smooth";
    var code = this.codes[0] = noise_kinds[type].getCode({
        out_var:this.getVarName("noise"),
        args:[inputs.coordinate, Number(this.properties.Scale).toFixed(3), octaves.toFixed(1), inputs.time, inputs.type, noise_functions[type]],
        scope:scope,
        order:this.order
    });
    inputs.mergeIn(code);
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphNoise.title, LGraphNoise);
