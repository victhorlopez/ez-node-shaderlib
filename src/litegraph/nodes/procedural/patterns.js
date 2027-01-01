import { PFormula, PUVs } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { ShaderNode } from '../../shader_node.js';

// Patterns that repeat in the texture coordinates, and shapes. They are made with the operations of the target, see PFormula.

var number = PFormula.number;

/**
 * @param {String} type category and title of the node
 * @param {Object} settings
 *    desc, properties, options
 *    outputs   [[name, type, channels]], the channels of the vec4 that `write` returns
 *    write     gets the writer, the texture coordinates, the properties, and true in the vertex shader
 *    update    optional, called with the node when its properties change
 */
function registerPatternNode(type, settings)
{
    var title = type.split("/")[1];
    var name = title.toLowerCase();

    function LGraphPattern()
    {
        var that = this;
        settings.outputs.forEach(function(output){
            var types = {};
            types[output[1]] = 1;
            that.addShaderOutput(output[0], output[1], types);
        });
        this.addShaderInput("coordinate", "vec2", {vec2:1});
        this.properties = Object.assign({}, settings.properties);
        this.options = LiteGraph.cloneObject(settings.options);
        this.shader_piece = new PFormula(name, settings.write);
        this.updateOptions();
    }

    LGraphPattern.title = title;
    LGraphPattern.desc = settings.desc;
    LGraphPattern.prototype.uv_input = 0;

    LGraphPattern.prototype.updateOptions = function()
    {
        if(settings.update)
            settings.update(this);
    };

    LGraphPattern.prototype.onConfigure = function()
    {
        ShaderNode.prototype.onConfigure.call(this);
        this.updateOptions();
    };

    LGraphPattern.prototype.processInputCode = function(scope)
    {
        var coordinate = this.getInputCode(0) || PUVs.getCode({order:this.order-1, scope:scope});
        var code = this.shader_piece.getCode({
            out_var:this.getVarName(name),
            args:[coordinate.getOutputVar(), this.properties],
            scope:scope,
            order:this.order
        });
        code.merge(coordinate);
        this.codes = settings.outputs.map(function(output){
            var result = code.clone();
            result.output_var = code.getOutputVar() + "." + output[2];
            return result;
        });
    };

    LiteGraph.registerShaderNodeType(type, LGraphPattern);
}

// How much a value changes in a pixel, or `softness` if it is more. There are no pixels in the vertex shader
function getWidth(w, value, type, softness, is_vertex)
{
    var least = number(Math.max(0.0001, Number(softness) || 0));
    if(is_vertex)
        return type == "vec2" ? "vec2(" + least + "," + least + ")" : least;
    return w.call(type, "max", [w.call(type, "fwidth", [value]), type == "vec2" ? "vec2(" + least + "," + least + ")" : least]);
}

// From 0 to 1 where `distance` goes from negative to positive
function getMask(w, distance, width)
{
    return w.call("float", "clamp", [w.op("float", "+", w.op("float", "/", distance, width), "0.5"), "0.0", "1.0"]);
}

// A random number for each cell, `cell` is a vec2 of integers. The same hash as Voronoi
function getRandom(w, cell)
{
    var p = w.call("vec3", "fract", [w.op("vec3", "*", cell + ".xyx", "vec3(0.1031,0.1030,0.0973)")]);
    var sum = w.set("float", w.target.call("dot", [p, w.op("vec3", "+", p + ".yzx", "33.33")], "vec3"));
    p = w.op("vec3", "+", p, sum);
    return w.call("float", "fract", [w.op("float", "*", w.op("float", "+", p + ".x", p + ".y"), p + ".z")]);
}

// Distance to the nearest side of a cell that goes from 0 to 1
function getSide(w, value)
{
    return w.call("float", "min", [value, w.op("float", "-", "1.0", value)]);
}

var atLeast = function(value, least){ return Math.max(least, Number(value) || 0); };
var percent = {min:0, max:1, step:0.01};

registerPatternNode("procedural/Bricks", {
    desc: "Rows of bricks: a mask without the joints, a random number for each brick, and the texture coordinates inside of each one",
    outputs: [["mask", "float", "x"], ["cell", "float", "y"], ["coordinate", "vec2", "zw"]],
    properties: {Columns:4, Rows:8, Joint:0.1, Offset:0.5, Softness:0.0},
    options: {Columns:{min:1, step:1}, Rows:{min:1, step:1}, Joint:percent, Offset:percent, Softness:percent},
    write: function(w, uv, p, is_vertex){
        var columns = atLeast(p.Columns, 0.01), rows = atLeast(p.Rows, 0.01);
        var place = w.op("vec2", "*", uv, "vec2(" + number(columns) + "," + number(rows) + ")");
        var row = w.call("float", "floor", [place + ".y"]);
        var x = w.op("float", "+", place + ".x", w.op("float", "*", w.call("float", "mod", [row, "2.0"]), number(p.Offset)));
        var column = w.call("float", "floor", [x]);
        var inside = w.set("vec2", "vec2(" + w.op("float", "-", x, column) + "," + w.op("float", "-", place + ".y", row) + ")");
        // the distances are in heights of a brick, so the joints have the same width in both directions
        var ratio = number(rows / columns);
        var distance = w.call("float", "min", [w.op("float", "*", getSide(w, inside + ".x"), ratio), getSide(w, inside + ".y")]);
        var size = getWidth(w, place, "vec2", 0, is_vertex);
        var width = w.call("float", "max", [w.call("float", "max", [w.op("float", "*", size + ".x", ratio), size + ".y"]), number(p.Softness)]);
        var mask = getMask(w, w.op("float", "-", distance, number(p.Joint / 2 + p.Softness / 2)), width);
        return ["vec4", "vec4(" + [mask, getRandom(w, w.set("vec2", "vec2(" + column + "," + row + ")")), inside + ".x", inside + ".y"].join(",") + ")"];
    }
});

registerPatternNode("procedural/Checker", {
    desc: "Squares of two colors: 1 and 0, and a random number for each square",
    outputs: [["mask", "float", "x"], ["cell", "float", "y"]],
    properties: {Scale:8.0},
    options: {Scale:{step:0.5}},
    write: function(w, uv, p, is_vertex){
        var place = w.op("vec2", "*", uv, number(p.Scale));
        var half = w.op("vec2", "*", place, "0.5");
        // each direction goes up and down, and it is 0 in the sides of the squares
        var turn = w.op("vec2", "-", w.call("vec2", "abs", [w.op("vec2", "-", w.call("vec2", "fract", [w.op("vec2", "+", half, "0.25")]), "0.5")]), "0.25");
        var sides = w.call("vec2", "clamp", [w.op("vec2", "/", turn, getWidth(w, half, "vec2", 0, is_vertex)), "-0.5", "0.5"]);
        var mask = w.op("float", "+", w.op("float", "*", w.op("float", "*", sides + ".x", sides + ".y"), "2.0"), "0.5");
        return ["vec4", "vec4(" + [mask, getRandom(w, w.call("vec2", "floor", [place])), "0.0", "0.0"].join(",") + ")"];
    }
});

registerPatternNode("procedural/Dots", {
    desc: "Circles in rows: 1 inside of them and 0 in the rest, and a random number for each one",
    outputs: [["mask", "float", "x"], ["cell", "float", "y"]],
    properties: {Scale:8.0, Radius:0.3, Offset:0.0, Softness:0.0},
    options: {Scale:{step:0.5}, Radius:{min:0, max:0.5, step:0.01}, Offset:percent, Softness:percent},
    write: function(w, uv, p, is_vertex){
        var place = w.op("vec2", "*", uv, number(p.Scale));
        var row = w.call("float", "floor", [place + ".y"]);
        var x = w.op("float", "+", place + ".x", w.op("float", "*", w.call("float", "mod", [row, "2.0"]), number(p.Offset)));
        var column = w.call("float", "floor", [x]);
        var delta = w.op("vec2", "-", w.set("vec2", "vec2(" + w.op("float", "-", x, column) + "," + w.op("float", "-", place + ".y", row) + ")"), "0.5");
        var size = getWidth(w, place, "vec2", p.Softness, is_vertex);
        var distance = w.op("float", "-", number(p.Radius), w.call("float", "length", [delta]));
        var mask = getMask(w, distance, w.call("float", "max", [size + ".x", size + ".y"]));
        return ["vec4", "vec4(" + [mask, getRandom(w, w.set("vec2", "vec2(" + column + "," + row + ")")), "0.0", "0.0"].join(",") + ")"];
    }
});

var HEIGHT = Math.sqrt(3); // of two rows of hexagons with a width of 1

registerPatternNode("procedural/Hexagons", {
    desc: "Honeycomb: a mask without the joints, a random number for each hexagon, and the distance to its edge",
    outputs: [["mask", "float", "x"], ["cell", "float", "y"], ["edge", "float", "z"]],
    properties: {Scale:8.0, Joint:0.1, Softness:0.0},
    options: {Scale:{step:0.5}, Joint:percent, Softness:percent},
    write: function(w, uv, p, is_vertex){
        var place = w.op("vec2", "*", uv, number(p.Scale));
        var sizes = "vec2(1.0," + number(HEIGHT) + ")", halves = "vec2(0.5," + number(HEIGHT / 2) + ")";
        // the centers are in two grids, and the nearest one of both is the one of the hexagon
        var fromCenter = function(point){
            return w.op("vec2", "-", w.op("vec2", "*", w.call("vec2", "fract", [w.op("vec2", "/", point, sizes)]), sizes), halves);
        };
        var a = fromCenter(place), b = fromCenter(w.op("vec2", "-", place, halves));
        var is_b = w.call("float", "step", [w.call("float", "length", [b]), w.call("float", "length", [a])]);
        var delta = w.call("vec2", "mix", [a, b, is_b]);
        var far = w.call("vec2", "abs", [delta]);
        var slope = w.op("float", "+", w.op("float", "*", far + ".x", "0.5"), w.op("float", "*", far + ".y", number(HEIGHT / 2)));
        var edge = w.op("float", "-", "0.5", w.call("float", "max", [far + ".x", slope]));
        var size = getWidth(w, place, "vec2", p.Softness, is_vertex);
        var mask = getMask(w, w.op("float", "-", edge, number(p.Joint / 2 + p.Softness / 2)), w.call("float", "max", [size + ".x", size + ".y"]));
        // the centers as integers
        var cell = w.call("vec2", "floor", [w.op("vec2", "+", w.op("vec2", "/", w.op("vec2", "-", place, delta), halves), "0.5")]);
        return ["vec4", "vec4(" + [mask, getRandom(w, cell), edge, "0.0"].join(",") + ")"];
    }
});

// The distance to each shape, negative inside. `q` is the position from its center
var shapes = {
    Circle: {uses: ["size"], write: function(w, q, p){
        return w.op("float", "-", w.call("float", "length", [q]), number(p.size));
    }},
    Box: {uses: ["width", "height", "roundness"], write: function(w, q, p){
        var width = Math.max(0, p.width / 2), height = Math.max(0, p.height / 2);
        var round = Math.min(Math.max(0, p.roundness), width, height);
        var d = w.op("vec2", "-", w.call("vec2", "abs", [q]), "vec2(" + number(width - round) + "," + number(height - round) + ")");
        var outside = w.call("float", "length", [w.call("vec2", "max", [d, "vec2(0.0,0.0)"])]);
        var inside = w.call("float", "min", [w.call("float", "max", [d + ".x", d + ".y"]), "0.0"]);
        return w.op("float", "-", w.op("float", "+", outside, inside), number(round));
    }},
    Ring: {uses: ["size", "thickness"], write: function(w, q, p){
        return w.op("float", "-", w.call("float", "abs", [w.op("float", "-", w.call("float", "length", [q]), number(p.size))]), number(p.thickness / 2));
    }},
    Polygon: {uses: ["size", "sides"], write: function(w, q, p){
        var sides = Math.max(3, Math.round(p.sides) || 3);
        var part = 2 * Math.PI / sides;
        var angle = w.call("float", "atan", [q + ".x", q + ".y"]); // one of its corners is up
        var turn = w.op("float", "-", w.call("float", "fract", [w.op("float", "/", angle, number(part))]), "0.5");
        var distance = w.op("float", "*", w.call("float", "cos", [w.op("float", "*", turn, number(part))]), w.call("float", "length", [q]));
        return w.op("float", "-", distance, number(p.size * Math.cos(part / 2)));
    }}
};
var shape_properties = ["size", "width", "height", "roundness", "thickness", "sides"];

registerPatternNode("procedural/Shape", {
    desc: "A circle, a box, a ring or a polygon: 1 inside of it and 0 in the rest, and the distance to its edge",
    outputs: [["mask", "float", "x"], ["distance", "float", "y"]],
    properties: {shape:"Circle", size:0.35, width:0.6, height:0.4, roundness:0.05, thickness:0.05, sides:6, center_x:0.5, center_y:0.5, softness:0.0},
    options: {shape:{multichoice:Object.keys(shapes), reloadonchange:1, callback:"updateOptions"}, size:{min:0, step:0.01}, width:{min:0, step:0.01},
        height:{min:0, step:0.01}, roundness:{min:0, step:0.01}, thickness:{min:0, step:0.01}, sides:{min:3, step:1}, center_x:{step:0.01},
        center_y:{step:0.01}, softness:percent},
    update: function(node){ // only what the shape uses is shown
        var uses = (shapes[node.properties.shape] || shapes.Circle).uses;
        shape_properties.forEach(function(name){ node.options[name].hidden = uses.indexOf(name) == -1; });
    },
    write: function(w, uv, p, is_vertex){
        var q = w.op("vec2", "-", uv, "vec2(" + number(p.center_x) + "," + number(p.center_y) + ")");
        var distance = w.set("float", (shapes[p.shape] || shapes.Circle).write(w, q, p));
        var size = getWidth(w, uv, "vec2", p.softness, is_vertex);
        var mask = getMask(w, w.op("float", "-", "0.0", distance), w.call("float", "max", [size + ".x", size + ".y"]));
        return ["vec4", "vec4(" + [mask, distance, "0.0", "0.0"].join(",") + ")"];
    }
});
