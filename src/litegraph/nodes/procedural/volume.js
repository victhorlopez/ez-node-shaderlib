import { EZShaderLib, PFormula, ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// What is connected to density and color is not a value of the surface: it is the code of a function, that is calculated in each step of a ray

function LGraphVolume()
{
    this.addShaderOutput("alpha", "float", {float:1});
    this.addShaderOutput("color", "vec3", {vec3:1});
    this.addShaderInput("density", "float", {float:1});
    this.addShaderInput("color", "vec3", {vec3:1, vec4:1});
    this.addShaderInput("light", "vec3", {vec3:1});
    this.properties = { Shape:"Sphere",
                        Steps:48,
                        Density:15.0,
                        Light_steps:3,
                        Light_color:"#ffffff",
                        Shadow_color:"#5a6a80",
                        Light_x:-0.5,
                        Light_y:0.75,
                        Light_z:0.4,
                        Refraction:1.0,
                        Gravity:0.0 }; // the graphs that do not have it are as they were
    this.options = {    Shape:{multichoice:["Sphere", "Box"]},
                        Steps:{min:4, max:128, step:4},
                        Density:{min:0, step:1},
                        Light_steps:{min:0, max:8, step:1},
                        Light_color:{is_color:true},
                        Shadow_color:{is_color:true},
                        Light_x:{step:0.05},
                        Light_y:{step:0.05},
                        Light_z:{step:0.05},
                        Refraction:{min:1, max:3, step:0.01},
                        Gravity:{min:0, max:0.3, step:0.01}
    };
}

LGraphVolume.title = "Volume";
LGraphVolume.desc = "Clouds, smoke and nebulae inside of a sphere or a box, from how dense they are in each point";

function getWhole(value, min, max)
{
    return Math.round(Math.min(max, Math.max(min, Number(value) || 0)));
}

LGraphVolume.prototype.processInputCode = function(scope)
{
    this.codes = []; // without a density there is nothing to see
    var density = this.getInputCode(0);
    if(!density)
        return;
    var p = this.properties;
    var color = this.getInputCode(1);
    var light = this.getInputCode(2);
    var getColor = function(hex){ return EZShaderLib.target.color(LiteGraph.hexToColor(hex, true).map(Number)) + ".xyz"; };
    var code = ShaderCode.createVolume({
        name: this.getVarName("density"),
        density: density,
        color: color,
        color_value: color ? color.getOutputVar() + (this.getConnectedType(1) == "vec4" ? ".xyz" : "") : "vec3(1.0,1.0,1.0)",
        volume: {
            shape: p.Shape,
            steps: getWhole(p.Steps, 4, 128),
            strength: Math.max(0, Number(p.Density) || 0),
            shadow_steps: getWhole(p.Light_steps, 0, 8),
            refraction: Math.max(1, Number(p.Refraction) || 1),
            gravity: Math.min(0.3, Math.max(0, Number(p.Gravity) || 0)),
            direction: light ? light.getOutputVar() : "vec3(" + [p.Light_x, p.Light_y, p.Light_z].map(PFormula.number).join(",") + ")",
            bright: getColor(p.Light_color),
            dark: getColor(p.Shadow_color)
        },
        out_var: this.getVarName("volume"),
        scope: scope,
        order: this.order
    });
    if(light)
        code.merge(light);
    this.codes = ["w", "xyz"].map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar() + "." + channel;
        return output;
    });
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphVolume.title, LGraphVolume);
