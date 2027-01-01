import { PPixelNormalWS } from '../../../core/index.js';
import { registerFormulaNode } from '../formula_node.js';

registerFormulaNode("math/Cross", {
    desc: "A vector that is perpendicular to the other two",
    inputs: [{name:"A", type:"vec3"}, {name:"B", type:"vec3"}],
    output: {name:"result", type:"vec3"},
    write: function(w, a, b){ return ["vec3", w.target.call("cross", [a, b], "vec3")]; }
});

registerFormulaNode("math/Atan2", {
    desc: "Angle of the direction x, y, in radians: from -3.1416 to 3.1416. It is 0 to the right and grows counterclockwise",
    inputs: [{name:"y", type:"float", property:"y"}, {name:"x", type:"float", property:"x"}],
    output: {name:"angle", type:"float"},
    properties: {y:0.0, x:1.0},
    options: {y:{step:0.01}, x:{step:0.01}},
    write: function(w, y, x){ return ["float", w.target.call("atan", [y, x], "float")]; }
});

// How much each normal tilts the surface is added, so none of them hides the other, and a flat one changes nothing
registerFormulaNode("math/NormalBlend", {
    desc: "Joins two normals, like the ones of two normal maps: the details of both are kept. For the normal of Output",
    inputs: [{name:"A", type:"vec3", piece:PPixelNormalWS}, {name:"B", type:"vec3", piece:PPixelNormalWS}, {name:"surface", type:"vec3", piece:PPixelNormalWS}],
    output: {name:"normal", type:"vec3"},
    write: function(w, a, b, surface){
        var getTilt = function(normal){ // the limit is for the ones that look to the other side
            var front = w.set("float", w.target.call("dot", [normal, surface], "vec3"));
            return w.op("vec3", "/", normal, w.call("float", "max", [front, "0.05"]));
        };
        var sum = w.op("vec3", "-", w.op("vec3", "+", getTilt(a), getTilt(b)), surface);
        return ["vec3", w.target.call("normalize", [sum], "vec3")];
    }
});
