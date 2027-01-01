import { CodePiece, PFormula, PInstanceID, PVertexPosLocal, ShaderCode } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// A floor without end, made with a few copies of a flat mesh around the camera. The copy of the middle is as it is, and the other
// ones are larger the further they are: a far triangle looks as small as a near one. It depends only on the place of each vertex
// in the grid, so the sides of two copies are always together.

var number = PFormula.number;

function getSettings(p)
{
    var copies = Math.max(1, Math.round(p.Copies) || 1);
    var size = Math.max(0.001, Number(p.Mesh_size) || 0);
    var side = copies * size / 2;
    var start = size / 2;
    var distance = Math.max(side, Number(p.Distance) || 0);
    return {copies: copies, size: size, start: start, growth: copies > 1 ? Math.log(distance / side) / (side - start) : 0};
}

// Only for the vertex shader
function writePosition(w, p)
{
    var s = getSettings(p);
    var middle = number((s.copies - 1) / 2);
    var copies = number(s.copies);
    // the half is for the cards that divide with errors, as in InstanceGrid
    var row = w.call("float", "floor", [w.op("float", "/", w.op("float", "+", "v_instance", "0.5"), copies)]);
    var column = w.op("float", "-", "v_instance", w.op("float", "*", row, copies));
    var cell = w.op("vec2", "-", w.set("vec2", "vec2(" + column + "," + row + ")"), middle);
    var place = w.op("vec2", "+", w.op("vec2", "*", cell, number(s.size)), "v_local_pos.xz");
    var away = w.call("vec2", "abs", [place]);
    var extra = w.call("float", "max", [w.op("float", "-", w.call("float", "max", [away + ".x", away + ".y"]), number(s.start)), "0.0"]);
    var scale = w.call("float", "exp", [w.op("float", "*", extra, number(s.growth))]);
    var floor = w.op("vec2", "*", place, scale);
    if(p.Follow_camera)
        floor = w.op("vec2", "+", floor, w.set("vec3", w.target.localEye()) + ".xz");
    return ["vec3", "vec3(" + floor + ".x,v_local_pos.y," + floor + ".y)"];
}

function LGraphInfiniteFloor()
{
    this.addShaderOutput("position","vec3", {vec3:1});
    this.addShaderOutput("offset","vec3", {vec3:1});
    this.properties = { Copies:5,
                        Mesh_size:3.0,
                        Distance:500.0,
                        Follow_camera:true };
    this.options = {    Copies:{min:1, step:2},
                        Mesh_size:{min:0.001, step:0.1},
                        Distance:{min:1, step:10}
    };
    this.position_piece = new PFormula("infinite_floor", writePosition, null, {v_instance:1, v_local_pos:1});
    this.offset_piece = new PFormula("infinite_floor_offset", function(w, position){
        return ["vec3", w.target.operation("-", position, "v_local_pos")];
    });
}

LGraphInfiniteFloor.title = "InfiniteFloor";
LGraphInfiniteFloor.desc = "Places the copies of a flat mesh so they reach the horizon, with more detail near the camera";

LGraphInfiniteFloor.prototype.processInputCode = function(scope)
{
    if(scope != CodePiece.VERTEX){ // here the position is already the one of the floor
        this.codes = [PVertexPosLocal.getCode({order:this.order}), new ShaderCode(new CodePiece(this.order), new CodePiece(this.order), "vec3(0.0)")];
        return;
    }
    var position = this.position_piece.getCode({out_var:this.getVarName("floor"), args:[this.properties], scope:scope, order:this.order - 0.5});
    position.merge(PInstanceID.getCode({order:this.order - 1}));
    var offset = this.offset_piece.getCode({out_var:this.getVarName("floor_offset"), args:[position.getOutputVar()], scope:scope, order:this.order});
    offset.merge(position);
    this.codes = [position, offset];
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphInfiniteFloor.title, LGraphInfiniteFloor);
