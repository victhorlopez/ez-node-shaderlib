// The coordinates of the patterns, the ones of the mesh if there is nothing connected
function getPatternInputs(node, scope)
{
    var coordinate = node.getInputCode(0) || PUVs.getCode({order:node.order-1, scope:scope});
    var time = node.getInputCode(1); // it does not move without it
    return {
        coordinate: coordinate.getOutputVar(),
        time: time ? time.getOutputVar() : "0.0",
        mergeIn: function(code){
            code.merge(coordinate);
            if(time)
                code.merge(time);
        }
    };
}

function LGraphNoise()
{
    this.addShaderOutput("result","float", {float:1});
    this.addShaderInput("coordinate","vec2", {vec2:1});
    this.addShaderInput("time","float", {float:1});
    this.properties = { Scale:5.0,
                        Octaves:3 };
    this.options = {    Scale:{step:0.1},
                        Octaves:{min:1, max:6, step:1}
    };
    this.shader_piece = new PProcedural("noise", "noise", "fractalNoise");
}

LGraphNoise.title = "Noise";
LGraphNoise.desc = "Smooth random pattern, from 0 to 1. Time changes its shape";

LGraphNoise.prototype.processInputCode = function(scope)
{
    var inputs = getPatternInputs(this, scope);
    var octaves = Math.min(6, Math.max(1, Math.round(this.properties.Octaves)));
    var code = this.codes[0] = this.shader_piece.getCode({
        out_var:"noise_"+this.id,
        args:[inputs.coordinate, Number(this.properties.Scale).toFixed(3), octaves.toFixed(1), inputs.time],
        scope:scope,
        order:this.order
    });
    inputs.mergeIn(code);
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphNoise.title, LGraphNoise);
