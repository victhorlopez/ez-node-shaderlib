import { ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// What is connected to it is not a value of the surface: it is the code of a function, that is calculated in each step of a ray

function LGraphVolume()
{
    this.addShaderOutput("alpha", "float", {float:1});
    this.addShaderInput("density", "float", {float:1});
    this.properties = { Shape:"Sphere",
                        Steps:48,
                        Density:15.0 };
    this.options = {    Shape:{multichoice:["Sphere", "Box"]},
                        Steps:{min:4, max:128, step:4},
                        Density:{min:0, step:1}
    };
}

LGraphVolume.title = "Volume";
LGraphVolume.desc = "Clouds and smoke inside of a sphere or a box, from how dense they are in each point";

LGraphVolume.prototype.processInputCode = function(scope)
{
    this.codes = []; // without a density there is nothing to see
    var density = this.getInputCode(0);
    if(!density)
        return;
    this.codes[0] = ShaderCode.createVolume({
        name: this.getVarName("density"),
        density: density,
        volume: {
            shape: this.properties.Shape,
            steps: Math.round(Math.min(128, Math.max(4, Number(this.properties.Steps) || 0))),
            strength: Math.max(0, Number(this.properties.Density) || 0)
        },
        out_var: this.getVarName("volume"),
        scope: scope,
        order: this.order
    });
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphVolume.title, LGraphVolume);
