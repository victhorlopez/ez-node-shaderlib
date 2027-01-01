import { PFormula, PUVs } from '../../../core/index.js';
import { registerFormulaNode } from '../formula_node.js';

// Nodes that move the texture coordinates around a point

// Turns what is seen counterclockwise, `angle` is in degrees
function rotate(w, delta, angle, p)
{
    var radians = w.op("float", "*", angle, PFormula.number(Math.PI / 180));
    var sin = w.call("float", "sin", [radians]);
    var cos = w.call("float", "cos", [radians]);
    var x = w.op("float", "+", w.op("float", "*", cos, delta + ".x"), w.op("float", "*", sin, delta + ".y"));
    var y = w.op("float", "-", w.op("float", "*", cos, delta + ".y"), w.op("float", "*", sin, delta + ".x"));
    return "vec2(" + w.op("float", "+", x, PFormula.number(p.center_x)) + "," + w.op("float", "+", y, PFormula.number(p.center_y)) + ")";
}

function getDelta(w, uv, p)
{
    return w.op("vec2", "-", uv, "vec2(" + PFormula.number(p.center_x) + "," + PFormula.number(p.center_y) + ")");
}

var center_options = {center_x:{step:0.01}, center_y:{step:0.01}};

registerFormulaNode("coordinates/RotateUV", {
    desc: "Turns the texture coordinates around a center. The angle is in degrees",
    inputs: [{name:"coordinate", type:"vec2", piece:PUVs}, {name:"angle", type:"float", property:"angle"}],
    output: {name:"coordinate", type:"vec2"},
    properties: {angle:45.0, center_x:0.5, center_y:0.5},
    options: Object.assign({angle:{step:1}}, center_options),
    uv_input: 0,
    write: function(w, uv, angle, p){ return ["vec2", rotate(w, getDelta(w, uv, p), angle, p)]; }
});

registerFormulaNode("coordinates/Twirl", {
    desc: "Turns the texture coordinates more when they are farther from the center, like a whirlpool. The angle is how many degrees at a distance of 1",
    inputs: [{name:"coordinate", type:"vec2", piece:PUVs}, {name:"angle", type:"float", property:"angle"}],
    output: {name:"coordinate", type:"vec2"},
    properties: {angle:360.0, center_x:0.5, center_y:0.5},
    options: Object.assign({angle:{step:1}}, center_options),
    uv_input: 0,
    write: function(w, uv, angle, p){
        var delta = getDelta(w, uv, p);
        var distance = w.set("float", w.target.call("length", [delta], "vec2"));
        return ["vec2", rotate(w, delta, w.op("float", "*", distance, angle), p)];
    }
});
