import { PFormula } from '../../../core/index.js';
import { registerFormulaNode } from '../formula_node.js';

var number = PFormula.number;
var SMALL = "0.00001"; // to not divide by 0

registerFormulaNode("color/Desaturate", {
    desc: "Takes the color out: with amount 1 it is grey, with the same brightness",
    inputs: [{name:"color", type:"vec3"}, {name:"amount", type:"float", property:"amount"}],
    output: {name:"color", type:"vec3"},
    properties: {amount:1.0},
    options: {amount:{min:0, max:1, step:0.01}},
    write: function(w, color, amount){
        var grey = w.set("float", w.target.call("dot", [color, "vec3(0.2126,0.7152,0.0722)"], "vec3"));
        return ["vec3", w.target.call("mix", [color, "vec3(" + grey + "," + grey + "," + grey + ")", amount], "vec3")];
    }
});

registerFormulaNode("color/Posterize", {
    desc: "Leaves only some levels of each channel, from 0 to 1, like in a poster or a cartoon",
    inputs: [{name:"color", type:"vec3"}],
    output: {name:"color", type:"vec3"},
    properties: {steps:4},
    options: {steps:{min:2, max:32, step:1}},
    write: function(w, color, p){
        var steps = Math.max(2, Math.round(p.steps) || 2);
        var level = w.call("vec3", "floor", [w.op("vec3", "*", color, number(steps))]);
        level = w.call("vec3", "clamp", [level, "0.0", number(steps - 1)]);
        return ["vec3", w.target.operation("/", level, number(steps - 1))];
    }
});

// https://lolengine.net/blog/2013/07/27/rgb-to-hsv-in-glsl, with the lightness
registerFormulaNode("color/RGBToHSL", {
    desc: "The hue, saturation and lightness of a color, in x, y and z, from 0 to 1. HSLToRGB goes back",
    inputs: [{name:"rgb", type:"vec3"}],
    output: {name:"hsl", type:"vec3"},
    write: function(w, rgb){
        var c = w.set("vec3", rgb);
        var p = w.call("vec4", "mix", ["vec4(" + c + ".z," + c + ".y,-1.0,0.66667)", "vec4(" + c + ".y," + c + ".z,0.0,-0.33333)",
            w.call("float", "step", [c + ".z", c + ".y"])]);
        var q = w.call("vec4", "mix", ["vec4(" + p + ".x," + p + ".y," + p + ".w," + c + ".x)", "vec4(" + c + ".x," + p + ".y," + p + ".z," + p + ".x)",
            w.call("float", "step", [p + ".x", c + ".x"])]);
        var size = w.op("float", "-", q + ".x", w.call("float", "min", [q + ".w", q + ".y"]));
        var turn = w.op("float", "/", w.op("float", "-", q + ".w", q + ".y"), w.op("float", "+", w.op("float", "*", size, "6.0"), SMALL));
        var hue = w.call("float", "abs", [w.op("float", "+", q + ".z", turn)]);
        var lightness = w.op("float", "-", q + ".x", w.op("float", "*", size, "0.5"));
        var limit = w.op("float", "-", "1.0", w.call("float", "abs", [w.op("float", "-", w.op("float", "*", lightness, "2.0"), "1.0")]));
        var saturation = w.op("float", "/", size, w.call("float", "max", [limit, SMALL]));
        return ["vec3", "vec3(" + hue + "," + w.call("float", "min", [saturation, "1.0"]) + "," + lightness + ")"];
    }
});

registerFormulaNode("color/HSLToRGB", {
    desc: "The color with the hue, saturation and lightness of x, y and z, from 0 to 1. The hue goes around: 1 is red again, like 0",
    inputs: [{name:"hsl", type:"vec3"}],
    output: {name:"rgb", type:"vec3"},
    write: function(w, hsl){
        var c = w.set("vec3", hsl);
        var hue = w.op("float", "*", c + ".x", "6.0");
        var turn = w.call("vec3", "mod", [w.op("vec3", "+", "vec3(" + hue + "," + hue + "," + hue + ")", "vec3(0.0,4.0,2.0)"), "6.0"]);
        var color = w.call("vec3", "clamp", [w.op("vec3", "-", w.call("vec3", "abs", [w.op("vec3", "-", turn, "3.0")]), "1.0"), "0.0", "1.0"]);
        var limit = w.op("float", "-", "1.0", w.call("float", "abs", [w.op("float", "-", w.op("float", "*", c + ".z", "2.0"), "1.0")]));
        var amount = w.op("float", "*", limit, c + ".y");
        return ["vec3", w.target.operation("+", w.op("vec3", "*", w.op("vec3", "-", color, "0.5"), amount), c + ".z")];
    }
});
