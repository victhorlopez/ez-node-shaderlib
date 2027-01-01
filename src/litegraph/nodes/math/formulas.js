import { PFormula } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { LGraph1ParamNode } from '../1param_node.js';

// Small calculations that many graphs need, with one input

var any_type = {types_list: {float:1, vec3:1, vec4:1, vec2:1}, use_t:1};
var number = PFormula.number;

/**
 * @param {String} type category and title of the node
 * @param {String} desc
 * @param {Object} properties
 * @param {Object} options of the properties
 * @param {Object} accepts null if it accepts a float or a vector, and gives the same. {float:1} if it is only for numbers
 * @param {Object} gives if the type of the result is not the one of the input
 * @param {Function} write see PFormula. After the writer it gets the input, the type of the result and the properties
 */
function addFormulaNode(type, desc, properties, options, accepts, write, gives)
{
    var title = type.split("/")[1];
    function LGraphFormula()
    {
        this._ctor(title);
        this.properties = Object.assign({}, properties);
        this.options = LiteGraph.cloneObject(options);
        this.output_types = gives || accepts;
        this.out_extra_info = accepts ? {} : any_type;
        this.intput_types = accepts;
        this.in_extra_info = accepts ? {} : any_type;
        LGraph1ParamNode.call(this);
        this.shader_piece = new PFormula(title.toLowerCase(), write);
    }
    LGraphFormula.title = title;
    LGraphFormula.desc = desc;
    LGraphFormula.prototype.processInputCode = function(scope)
    {
        this.codes = []; // without its input the node has no code
        var input = this.getInputCode(0);
        if(!input)
            return;
        this.codes[0] = this.shader_piece.getCode({
            out_var:this.getVarName(title.toLowerCase()),
            args:[input.getOutputVar(), this.getOutputType(), this.properties],
            scope:scope,
            order:this.order
        });
        this.codes[0].merge(input);
    };
    LiteGraph.extendClass(LGraphFormula, LGraph1ParamNode);
    LiteGraph.registerShaderNodeType(type, LGraphFormula);
}

addFormulaNode("math/OneMinus", "1 - A, to turn around a value from 0 to 1", {}, {}, null, function(w, a, type){
    return [type, w.target.operation("-", "1.0", a)];
});

// round() is not in WebGL 1, and what it does with the halves depends on the computer
addFormulaNode("math/Round", "The nearest integer. The halves go up", {}, {}, null, function(w, a, type){
    return [type, w.target.call("floor", [w.op(type, "+", a, "0.5")], type)];
});

addFormulaNode("math/Remap", "Changes the range of a value: from_min becomes to_min, and from_max becomes to_max",
    {from_min:0.0, from_max:1.0, to_min:0.0, to_max:1.0, limit:false},
    {from_min:{step:0.01}, from_max:{step:0.01}, to_min:{step:0.01}, to_max:{step:0.01}}, null, function(w, a, type, p){
    var size = p.from_max - p.from_min;
    var scaled = w.op(type, "*", w.op(type, "-", a, number(p.from_min)), number(size ? (p.to_max - p.to_min) / size : 0));
    if(!p.limit)
        return [type, w.target.operation("+", scaled, number(p.to_min))];
    var limits = [Number(p.to_min), Number(p.to_max)].sort(function(x, y){ return x - y; });
    return [type, w.target.call("clamp", [w.op(type, "+", scaled, number(p.to_min))].concat(limits.map(number)), type)];
});

addFormulaNode("math/PingPong", "Goes from 0 to `length` and back, again and again. With Time it is an animation without jumps",
    {length:1.0}, {length:{step:0.1}}, {float:1}, function(w, a, type, p){
    var length = Math.max(0.001, Number(p.length) || 0);
    var turn = w.op("float", "-", w.call("float", "mod", [a, number(length * 2)]), number(length));
    return ["float", w.target.operation("-", number(length), w.call("float", "abs", [turn]))];
});

// https://www.shadertoy.com/view/4djSRW
addFormulaNode("math/Random", "A random number from 0 to 1 for each number, like the one of InstanceID. Another seed gives other numbers",
    {seed:0}, {seed:{step:1}}, {float:1}, function(w, a, type, p){
    var x = w.call("float", "fract", [w.op("float", "*", w.op("float", "+", a, number(p.seed * 17.37 + 1)), "0.1031")]);
    x = w.op("float", "*", x, w.op("float", "+", x, "33.33"));
    return ["float", w.target.call("fract", [w.op("float", "*", x, w.op("float", "+", x, x))], "float")];
});

addFormulaNode("procedural/Lines", "1 where the value is an integer and 0 in the rest: thin lines with the same width, in pixels, at any distance",
    {width:1.5}, {width:{step:0.1}}, {float:1}, function(w, a, type, p, is_vertex){
    if(is_vertex) // it has no pixels
        return ["float", "0.0"];
    var turn = w.op("float", "-", w.call("float", "fract", [w.op("float", "-", a, "0.5")]), "0.5");
    var size = w.call("float", "max", [w.call("float", "fwidth", [a]), "0.00001"]);
    var distance = w.op("float", "/", w.call("float", "abs", [turn]), size);
    return ["float", w.target.call("clamp", [w.op("float", "-", number(p.width / 2 + 0.5), distance), "0.0", "1.0"], "float")];
});

addFormulaNode("math/ColorOverflow", "What a channel has over its limit goes to the other two, so the colors that are too bright become white, like something very hot",
    {limit_red:1.0, limit_green:1.0, limit_blue:1.0}, {limit_red:{step:0.01}, limit_green:{step:0.01}, limit_blue:{step:0.01}}, {vec3:1, vec4:1}, function(w, a, type, p){
    var getExtra = function(value, limit){ return w.call("float", "max", [w.op("float", "-", value, number(limit)), "0.0"]); };
    var extra = getExtra(a + ".x", p.limit_red);
    var green = w.op("float", "+", a + ".y", extra);
    var blue = w.op("float", "+", a + ".z", extra);
    extra = getExtra(green, p.limit_green);
    var red = w.op("float", "+", a + ".x", extra);
    blue = w.op("float", "+", blue, extra);
    extra = getExtra(blue, p.limit_blue);
    return ["vec3", "vec3(" + w.op("float", "+", red, extra) + "," + w.op("float", "+", green, extra) + "," + blue + ")"];
}, {vec3:1});
