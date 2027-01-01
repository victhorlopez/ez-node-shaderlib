import { LGraphNode } from '../../litegraph.js';
import { EZShaderLib, PFormula } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { ShaderNode } from '../../shader_node.js';

// Colors in some positions, mixed between them
function LGraphGradient()
{
    this.addShaderOutput("color","vec4", {vec4:1});
    this.addShaderOutput("value","float", {float:1});
    this.addShaderInput("position","float", {float:1});
    this.properties = { stops:2 };
    this.options = { stops:{min:2, max:LGraphGradient.MAX_STOPS, step:1, callback:"updateStops", reloadonchange:1} };
    for(var i = 1; i <= LGraphGradient.MAX_STOPS; ++i){
        this.properties["color_"+i] = i == 1 ? "#000000" : "#ffffff";
        this.properties["position_"+i] = i == 1 ? 0 : 1;
        this.options["color_"+i] = {is_color:true};
        this.options["position_"+i] = {step:0.01};
    }
    this.updateStops();

    // values are the ones of each stop, as they are written in the code
    this.shader_piece = new PFormula("gradient", function(w, position, type, stops, values){
        var result = values[0];
        for(var i = 1; i < stops.length; ++i){
            var size = Math.max(0.0001, stops[i].position - stops[i - 1].position);
            var amount = w.op("float", "/", w.op("float", "-", position, PFormula.number(stops[i - 1].position)), PFormula.number(size));
            var params = [result, values[i], w.call("float", "clamp", [amount, "0.0", "1.0"])];
            if(i == stops.length - 1)
                return [type, w.target.call("mix", params, type)];
            result = w.call(type, "mix", params);
        }
    });
}

LGraphGradient.MAX_STOPS = 6;
LGraphGradient.title = "Gradient";
LGraphGradient.desc = "A color for each position. `value` is how bright it is, as a number from 0 to 1";

LGraphGradient.prototype.getCount = function()
{
    return Math.min(LGraphGradient.MAX_STOPS, Math.max(2, Math.round(this.properties.stops) || 2));
}

// only the ones that are used are shown
LGraphGradient.prototype.updateStops = function()
{
    for(var i = 1; i <= LGraphGradient.MAX_STOPS; ++i)
        this.options["color_"+i].hidden = this.options["position_"+i].hidden = i > this.getCount();
}

LGraphGradient.prototype.onConfigure = function()
{
    ShaderNode.prototype.onConfigure.call(this);
    this.updateStops();
}

LGraphGradient.prototype.getStops = function()
{
    var stops = [];
    for(var i = 1; i <= this.getCount(); ++i)
        stops.push({color: LiteGraph.hexToColor(this.properties["color_"+i], true).map(Number), position: Number(this.properties["position_"+i]) || 0});
    return stops.sort(function(a, b){ return a.position - b.position; });
}

LGraphGradient.prototype.processInputCode = function(scope)
{
    this.codes = []; // without its input the node has no code
    var input = this.getInputCode(0);
    if(!input)
        return;
    var that = this;
    var stops = this.getStops();
    var getCode = function(name, type, values){
        var code = that.shader_piece.getCode({
            out_var:that.getVarName(name),
            args:[input.getOutputVar(), type, stops, values],
            scope:scope,
            order:that.order
        });
        code.merge(input);
        return code;
    };
    this.codes[0] = getCode("gradient", "vec4", stops.map(function(stop){ return EZShaderLib.target.color(stop.color); }));
    // it is a number and not a color, so the target does not convert it
    this.codes[1] = getCode("gradient_value", "float", stops.map(function(stop){
        return PFormula.number(0.2126 * stop.color[0] + 0.7152 * stop.color[1] + 0.0722 * stop.color[2]);
    }));
}

LGraphGradient.prototype.onDrawBackground = function(ctx)
{
    if(this.flags.collapsed)
        return;
    var y = this.size[1] - (this.preview_height || 0) - 12, width = this.size[0] - 20;
    var gradient = ctx.createLinearGradient(10, 0, 10 + width, 0);
    var stops = this.getStops();
    var first = Math.min(0, stops[0].position);
    var last = Math.max(1, stops[stops.length - 1].position);
    stops.forEach(function(stop){
        gradient.addColorStop((stop.position - first) / (last - first), "rgb(" + stop.color.slice(0, 3).map(function(value){ return Math.round(value * 255); }).join(",") + ")");
    });
    ctx.fillStyle = gradient;
    ctx.fillRect(10, y, width, 8);
}

LGraphGradient.prototype.computeSize = function()
{
    var size = LGraphNode.prototype.computeSize.apply(this, arguments);
    size[1] += 14 + (this.preview_height || 0); // for the image of the colors, and the preview
    return size;
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphGradient.title, LGraphGradient);
