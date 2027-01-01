import { CodePiece, EZShaderLib, PFormula, PVertexPosLocal } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// The surface of the sea. It only goes up and down: so the fragment shader, that gets the position after it is moved, still has the
// x and z that the vertices had, and both of them calculate the same waves.

var number = PFormula.number;

function clamp(value, min, max)
{
    return Math.min(max, Math.max(min, Number(value) || 0));
}

// The function of the target works in radians of the largest wave
function getFrequency(p)
{
    return 2 * Math.PI / Math.max(0.001, Number(p.Size) || 0);
}

function writeWaves(w, position, time, p)
{
    var place = w.op("vec2", "*", position + ".xz", number(getFrequency(p)));
    var moment = w.op("float", "*", time, number(p.Speed));
    return ["vec4", w.target.call("waves", [place, moment, Math.round(clamp(p.Waves, 1, 32)).toFixed(1), number(p.Direction * Math.PI / 180),
        number(clamp(p.Spread, 0, 1) * Math.PI), number(Math.max(0.01, Number(p.Sharpness) || 0)), number(p.Pull), number(clamp(p.Detail, 0.01, 1)), number(clamp(p.Variation, 0, 1))], "vec2")];
}

function writeOffset(w, waves, p)
{
    return ["vec3", "vec3(0.0," + w.op("float", "*", w.op("float", "-", waves + ".x", "0.5"), number(p.Height)) + ",0.0)"];
}

function writeNormal(w, waves, p, is_vertex)
{
    var slope = w.op("vec2", "*", waves + ".yz", number(-p.Height * getFrequency(p)));
    var normal = w.call("vec3", "normalize", ["vec3(" + slope + ".x,1.0," + slope + ".y)"]);
    return ["vec3", w.target.worldNormal(normal, is_vertex)];
}

function LGraphWaves()
{
    this.addShaderOutput("offset", "vec3", {vec3:1});
    this.addShaderOutput("normal", "vec3", {vec3:1});
    this.addShaderOutput("height", "float", {float:1});
    this.addShaderOutput("crest", "float", {float:1});
    this.addShaderInput("position", "vec3", {vec3:1});
    this.addShaderInput("time", "float", {float:1});
    this.properties = { Size:1.5,
                        Height:0.15,
                        Speed:1.0,
                        Waves:16,
                        Direction:30.0,
                        Spread:0.4,
                        Sharpness:1.0,
                        Pull:0.4,
                        Detail:0.82,
                        Variation:0.0 }; // the graphs that do not have it are as they were
    this.options = {    Size:{min:0.001, step:0.1},
                        Height:{step:0.01},
                        Speed:{step:0.1},
                        Waves:{min:1, max:32, step:1},
                        Direction:{step:5},
                        Spread:{min:0, max:1, step:0.01},
                        Sharpness:{min:0.01, step:0.1},
                        Pull:{min:0, max:1, step:0.01},
                        Detail:{min:0.01, max:1, step:0.01},
                        Variation:{min:0, max:1, step:0.05}
    };
    this.shader_piece = new PFormula("waves", writeWaves, "waves");
    this.offset_piece = new PFormula("waves_offset", writeOffset);
    this.normal_piece = new PFormula("waves_normal", writeNormal);
}

LGraphWaves.title = "Waves";
LGraphWaves.desc = "Waves of the sea: how they move the vertices, their normal, their height and where their crests are. Time moves them";

LGraphWaves.prototype.processInputCode = function(scope)
{
    var that = this;
    var position = this.getInputCode(0) || PVertexPosLocal.getCode({order:this.order-1});
    var time = this.getInputCode(1); // it does not move without it
    var write = function(piece, name, args, order){
        return piece.getCode({out_var:that.getVarName(name), args:args.concat(that.properties), scope:scope, order:order});
    };
    // before the ones that read it: the lines with the same order can be written in any order
    var waves = write(this.shader_piece, "waves", [position.getOutputVar(), time ? time.getOutputVar() : "0.0"], this.order - 0.5);
    waves.merge(position);
    if(time)
        waves.merge(time);

    var getChannel = function(channel){
        var output = waves.clone();
        output.output_var = waves.getOutputVar() + "." + channel;
        return output;
    };
    var offset = write(this.offset_piece, "waves_offset", [waves.getOutputVar()], this.order);
    var normal = write(this.normal_piece, "waves_normal", [waves.getOutputVar()], this.order);
    var header = EZShaderLib.target.worldNormalHeader();
    if(header && scope != CodePiece.VERTEX)
        normal.fragment.addHeaderLine(header);
    offset.merge(waves);
    normal.merge(waves);
    this.codes = [offset, normal, getChannel("x"), getChannel("w")];
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphWaves.title, LGraphWaves);
