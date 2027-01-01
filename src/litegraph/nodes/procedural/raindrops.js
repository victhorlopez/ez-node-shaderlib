import { PFormula, PUVs } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// Drops on a window: some slide and leave a path, and the small ones stay until they dry

var number = PFormula.number;

function writeRain(w, uv, time, p)
{
    var place = w.op("vec2", "*", uv, number(p.Scale));
    return ["vec4", w.target.call("rain", [place, w.op("float", "*", time, number(p.Speed)), number(p.Small_drops)], "vec2")];
}

function LGraphRaindrops()
{
    this.addShaderOutput("offset", "vec2", {vec2:1});
    this.addShaderOutput("drop", "float", {float:1});
    this.addShaderOutput("path", "float", {float:1});
    this.addShaderInput("coordinate", "vec2", {vec2:1});
    this.addShaderInput("time", "float", {float:1});
    this.properties = { Scale:5.0,
                        Speed:1.0,
                        Small_drops:0.6 };
    this.options = {    Scale:{min:0.1, step:0.5},
                        Speed:{step:0.1},
                        Small_drops:{min:0, max:1, step:0.05}
    };
    this.shader_piece = new PFormula("raindrops", writeRain, "rain");
}

LGraphRaindrops.title = "Raindrops";
LGraphRaindrops.desc = "Rain on a window: drops that slide and leave a path, and small ones that stay. Time moves them";
LGraphRaindrops.prototype.uv_input = 0;

LGraphRaindrops.prototype.processInputCode = function(scope)
{
    var coordinate = this.getInputCode(0) || PUVs.getCode({order:this.order-1, scope:scope});
    var time = this.getInputCode(1);
    var code = this.shader_piece.getCode({out_var:this.getVarName("raindrops"), args:[coordinate.getOutputVar(), time ? time.getOutputVar() : "0.0", this.properties],
        scope:scope, order:this.order});
    code.merge(coordinate);
    if(time)
        code.merge(time);
    this.codes = ["xy", "z", "w"].map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar() + "." + channel;
        return output;
    });
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphRaindrops.title, LGraphRaindrops);
