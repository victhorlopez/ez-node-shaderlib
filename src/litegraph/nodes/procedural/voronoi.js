import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { getPatternInputs, pattern_coordinates, updatePatternInput } from './noise.js';

function LGraphVoronoi()
{
    this.addShaderOutput("distance","float", {float:1});
    this.addShaderOutput("edge","float", {float:1});
    this.addShaderOutput("cell","float", {float:1});
    this.addShaderInput("coordinate","vec2", pattern_coordinates);
    this.addShaderInput("time","float", {float:1});
    this.properties = { Scale:5.0,
                        Jitter:1.0 };
    this.options = {    Scale:{step:0.1},
                        Jitter:{min:0, max:1, step:0.01}
    };
    this.shader_piece = new PProcedural("voronoi", "voronoi", "voronoi");
    this.solid_piece = new PProcedural("voronoi3", "voronoi", "voronoi3");
}

LGraphVoronoi.title = "Voronoi";
LGraphVoronoi.desc = "Cells: distance to their point, distance to their edge, and a random number for each one. Time moves them";

LGraphVoronoi.prototype.uv_input = 0;
LGraphVoronoi.prototype.onConfigure = updatePatternInput;

LGraphVoronoi.prototype.processInputCode = function(scope)
{
    var inputs = getPatternInputs(this, scope);
    var code = (inputs.type == "vec3" ? this.solid_piece : this.shader_piece).getCode({
        out_var:this.getVarName("voronoi"),
        args:[inputs.coordinate, Number(this.properties.Scale).toFixed(3), inputs.time, Number(this.properties.Jitter).toFixed(3), inputs.type],
        scope:scope,
        order:this.order
    });
    inputs.mergeIn(code);
    this.codes = ["x", "y", "z"].map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar()+"."+channel;
        return output;
    });
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphVoronoi.title, LGraphVoronoi);
