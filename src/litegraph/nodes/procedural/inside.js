import { CodePiece, EZShaderLib, PFormula } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

// What is seen behind the surface, from the direction in which the camera looks at it. All of it is in the space of the object, so
// it stays in its place when the object turns. The vertices do not have it: there is no ray in them.

var number = PFormula.number;
var PLACE = {v_local_pos:1, v_local_normal:1};

// From the camera to the surface, and where the surface looks
function writeRay(w)
{
    var eye = w.set("vec3", w.target.localEye());
    return w.call("vec3", "normalize", [w.op("vec3", "-", "v_local_pos", eye)]);
}

function writeNormal(w)
{
    return w.call("vec3", "normalize", ["v_local_normal"]);
}

function writeLeast(w, value)
{
    return w.call("float", "min", [w.call("float", "min", [value + ".x", value + ".y"]), value + ".z"]);
}

// What the fragment shader needs: the matrix of the object, that it does not always have, and the place that the vertices give
function addPlace(code, scope)
{
    code.vertex.setIncludesFromMap(PLACE);
    var header = EZShaderLib.target.worldNormalHeader();
    if(header && scope != CodePiece.VERTEX)
        code.fragment.addHeaderLine(header);
    return code;
}

function getChannels(code, channels)
{
    return channels.map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar() + "." + channel;
        return output;
    });
}

//*********************************************************************************
// InsidePosition

function writeInside(w, depth, p, is_vertex)
{
    if(is_vertex)
        return ["vec3", "v_local_pos"];
    var ray = writeRay(w), normal = writeNormal(w);
    var bent = w.call("vec3", "refract", [ray, normal, number(1 / Math.max(1, Number(p.Refraction) || 1))]);
    // it goes further the more it is seen from the side, up to a limit
    var slope = w.call("float", "max", [w.op("float", "-", "0.0", w.set("float", w.target.call("dot", [bent, normal], "vec3"))), "0.1"]);
    return ["vec3", w.target.operation("+", "v_local_pos", w.op("vec3", "*", bent, w.op("float", "/", depth, slope)))];
}

function LGraphInsidePosition()
{
    this.addShaderOutput("position", "vec3", {vec3:1});
    this.addShaderInput("depth", "float", {float:1});
    this.properties = { Depth:0.1,
                        Refraction:1.3 };
    this.options = {    Depth:{min:0, step:0.01},
                        Refraction:{min:1, max:3, step:0.01}
    };
    this.shader_piece = new PFormula("inside_position", writeInside, null, PLACE);
}

LGraphInsidePosition.title = "InsidePosition";
LGraphInsidePosition.desc = "The position of what is seen at some depth under the surface, as if the object was made of glass or ice";

LGraphInsidePosition.prototype.processInputCode = function(scope)
{
    var depth = this.getInputCode(0);
    var code = this.shader_piece.getCode({out_var:this.getVarName("inside"), args:[depth ? depth.getOutputVar() : number(this.properties.Depth), this.properties],
        scope:scope, order:this.order});
    if(depth)
        code.merge(depth);
    this.codes = [addPlace(code, scope)];
};

LiteGraph.registerShaderNodeType("coordinates/"+LGraphInsidePosition.title, LGraphInsidePosition);

//*********************************************************************************
// Interior: rooms behind the sides of a box. The ray is followed only until the first wall of its room, so there is nothing to step through.

function getRooms(p)
{
    return ["Rooms_x", "Rooms_y", "Rooms_z"].map(function(name){ return Math.max(0.01, Number(p[name]) || 1); });
}

// The place in the grid of the rooms, its walls are in the integers. The sides of the box are walls too, so a bit inside is its room
function writeRoom(w, p, normal)
{
    var place = w.op("vec3", "*", w.op("vec3", "+", "v_local_pos", "0.5"), "vec3(" + getRooms(p).map(number).join(",") + ")");
    return {place: place, cell: w.call("vec3", "floor", [w.op("vec3", "-", place, w.op("vec3", "*", normal, "0.01"))])};
}

// xyz: where the ray arrives in the room, w: how deep it is
function writeWall(w, p, is_vertex)
{
    if(is_vertex)
        return ["vec4", "vec4(0.5,0.5,0.5,0.0)"];
    var normal = writeNormal(w);
    var room = writeRoom(w, p, normal);
    var start = w.op("vec3", "-", room.place, room.cell);
    // nothing is divided by zero if it looks straight at a wall
    var ray = w.op("vec3", "*", w.op("vec3", "+", writeRay(w), "0.00001"), "vec3(" + getRooms(p).map(number).join(",") + ")");
    var ahead = w.call("vec3", "step", ["vec3(0.0,0.0,0.0)", ray]);
    var near = writeLeast(w, w.op("vec3", "/", w.op("vec3", "-", ahead, start), ray));
    var wall = w.call("vec3", "clamp", [w.op("vec3", "+", start, w.op("vec3", "*", ray, near)), "0.0", "1.0"]);
    var depth = w.target.call("dot", [w.call("vec3", "abs", [normal]), w.call("vec3", "abs", [w.op("vec3", "-", wall, start)])], "vec3");
    return ["vec4", "vec4(" + wall + "," + depth + ")"];
}

// x: a random number of the room, y: 1 in the window
function writeWindow(w, p, is_vertex)
{
    if(is_vertex)
        return ["vec2", "vec2(0.0,0.0)"];
    var normal = writeNormal(w);
    var room = writeRoom(w, p, normal);
    // the same hash as Voronoi
    var hash = w.call("vec3", "fract", [w.op("vec3", "*", room.cell, "vec3(0.1031,0.1030,0.0973)")]);
    hash = w.op("vec3", "+", hash, w.set("float", w.target.call("dot", [hash, w.op("vec3", "+", hash + ".yzx", "33.33")], "vec3")));
    var random = w.call("float", "fract", [w.op("float", "*", w.op("float", "+", hash + ".x", hash + ".y"), hash + ".z")]);
    // the distances are in heights of a room, so the frame is as wide in both directions. The one to the surface itself does not count
    var start = w.op("vec3", "-", room.place, room.cell);
    var rooms = getRooms(p);
    var sizes = "vec3(" + rooms.map(function(count){ return number(rooms[1] / count); }).join(",") + ")";
    var flat = w.call("vec3", "abs", [normal]);
    var sides = w.op("vec3", "*", w.call("vec3", "min", [start, w.op("vec3", "-", "1.0", start)]), sizes);
    var edge = writeLeast(w, w.op("vec3", "+", sides, w.op("vec3", "*", flat, "100.0")));
    var pixel = w.op("vec3", "*", w.call("vec3", "fwidth", [room.place]), sizes);
    var width = w.call("float", "max", [w.call("float", "max", [w.call("float", "max", [pixel + ".x", pixel + ".y"]), pixel + ".z"]), "0.0001"]);
    var mask = w.call("float", "clamp", [w.op("float", "+", w.op("float", "/", w.op("float", "-", edge, number(p.Frame / 2)), width), "0.5"), "0.0", "1.0"]);
    // the roof and the floor have no windows
    var is_wall = w.op("float", "-", "1.0", w.call("float", "step", ["0.5", flat + ".y"]));
    return ["vec2", "vec2(" + random + "," + w.op("float", "*", mask, is_wall) + ")"];
}

function LGraphInterior()
{
    this.addShaderOutput("position", "vec3", {vec3:1});
    this.addShaderOutput("depth", "float", {float:1});
    this.addShaderOutput("room", "float", {float:1});
    this.addShaderOutput("window", "float", {float:1});
    this.properties = { Rooms_x:4,
                        Rooms_y:6,
                        Rooms_z:4,
                        Frame:0.3 };
    this.options = {    Rooms_x:{min:1, step:1},
                        Rooms_y:{min:1, step:1},
                        Rooms_z:{min:1, step:1},
                        Frame:{min:0, max:1, step:0.01}
    };
    this.shader_piece = new PFormula("interior", writeWall, null, PLACE);
    this.window_piece = new PFormula("interior_window", writeWindow, null, PLACE);
}

LGraphInterior.title = "Interior";
LGraphInterior.desc = "Rooms behind the windows of a box, without more geometry: where each pixel looks at inside of its room";

LGraphInterior.prototype.processInputCode = function(scope)
{
    var that = this;
    var write = function(piece, name){
        return piece.getCode({out_var:that.getVarName(name), args:[that.properties], scope:scope, order:that.order});
    };
    var wall = addPlace(write(this.shader_piece, "interior"), scope);
    var window = addPlace(write(this.window_piece, "interior_window"), scope);
    this.codes = getChannels(wall, ["xyz", "w"]).concat(getChannels(window, ["x", "y"]));
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphInterior.title, LGraphInterior);

//*********************************************************************************
// Gem: the light inside of the mesh `gem`, whose sides are also in the function traceGem of the targets

function writeGem(w, index, p, is_vertex)
{
    if(is_vertex)
        return ["vec3", "vec3(0.0,1.0,0.0)"];
    var bounces = Math.round(Math.min(12, Math.max(1, Number(p.Bounces) || 1))).toFixed(1);
    var direction = w.set("vec3", w.target.call("traceGem", ["v_local_pos", writeRay(w), writeNormal(w), index, bounces], "vec3"));
    return ["vec3", w.target.worldNormal(direction, is_vertex)];
}

function LGraphGem()
{
    this.addShaderOutput("red", "vec3", {vec3:1});
    this.addShaderOutput("green", "vec3", {vec3:1});
    this.addShaderOutput("blue", "vec3", {vec3:1});
    this.properties = { Index:2.42,
                        Dispersion:0.044,
                        Bounces:6 };
    this.options = {    Index:{min:1, max:4, step:0.01},
                        Dispersion:{min:0, max:1, step:0.01},
                        Bounces:{min:1, max:12, step:1}
    };
    this.shader_piece = new PFormula("gem", writeGem, "traceGem", PLACE);
}

LGraphGem.title = "Gem";
LGraphGem.desc = "Where the light of a cut stone comes from, after it bounces inside: a direction for each color, to read a cubemap";

LGraphGem.prototype.processInputCode = function(scope)
{
    var that = this;
    var index = Number(this.properties.Index) || 1, spread = Number(this.properties.Dispersion) || 0;
    this.codes = ["red", "green", "blue"].map(function(name, i){ // blue bends more
        return addPlace(that.shader_piece.getCode({out_var:that.getVarName("gem_" + name), args:[number(Math.max(1, index + spread * (i - 1) / 2)), that.properties],
            scope:scope, order:that.order}), scope);
    });
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphGem.title, LGraphGem);

//*********************************************************************************
// GravityLens: what is seen around a black hole. Volume has the same gravity, for the gas that turns around it

function writeLens(w, p, is_vertex)
{
    if(is_vertex)
        return ["vec4", "vec4(0.0,0.0,1.0,1.0)"];
    var bent = w.set("vec4", w.target.call("bendRay", ["v_local_pos", writeRay(w), number(Math.min(0.3, Math.max(0.001, Number(p.Gravity) || 0)))], "vec3"));
    return ["vec4", "vec4(" + w.set("vec3", w.target.worldNormal(bent + ".xyz", is_vertex)) + "," + bent + ".w)"];
}

function LGraphGravityLens()
{
    this.addShaderOutput("direction", "vec3", {vec3:1});
    this.addShaderOutput("light", "float", {float:1});
    this.properties = { Gravity:0.06 };
    this.options = { Gravity:{min:0.001, max:0.3, step:0.01} };
    this.shader_piece = new PFormula("gravity_lens", writeLens, "bendRay", PLACE);
}

LGraphGravityLens.title = "GravityLens";
LGraphGravityLens.desc = "How a black hole bends what is behind it: the direction from which the light comes, and where there is no light";

LGraphGravityLens.prototype.processInputCode = function(scope)
{
    var code = this.shader_piece.getCode({out_var:this.getVarName("gravity_lens"), args:[this.properties], scope:scope, order:this.order});
    this.codes = getChannels(addPlace(code, scope), ["xyz", "w"]);
};

LiteGraph.registerShaderNodeType("procedural/"+LGraphGravityLens.title, LGraphGravityLens);
