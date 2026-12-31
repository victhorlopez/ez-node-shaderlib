function LGraphVoronoi()
{
    this.addShaderOutput("distance","float", {float:1});
    this.addShaderOutput("edge","float", {float:1});
    this.addShaderOutput("cell","float", {float:1});
    this.addShaderInput("coordinate","vec2", {vec2:1});
    this.addShaderInput("time","float", {float:1});
    this.properties = { Scale:5.0,
                        Jitter:1.0 };
    this.options = {    Scale:{step:0.1},
                        Jitter:{min:0, max:1, step:0.01}
    };
    this.shader_piece = new PProcedural("voronoi", "voronoi", "voronoi");
}

LGraphVoronoi.title = "Voronoi";
LGraphVoronoi.desc = "Cells: distance to their point, distance to their edge, and a random number for each one. Time moves them";

LGraphVoronoi.prototype.processInputCode = function(scope)
{
    var inputs = getPatternInputs(this, scope);
    var code = this.shader_piece.getCode({
        out_var:"voronoi_"+this.id,
        args:[inputs.coordinate, Number(this.properties.Scale).toFixed(3), inputs.time, Number(this.properties.Jitter).toFixed(3)],
        scope:scope,
        order:this.order
    });
    inputs.mergeIn(code);
    this.codes = ["x", "y", "z"].map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar()+"."+channel;
        return output;
    });
}

LiteGraph.registerShaderNodeType("procedural/"+LGraphVoronoi.title, LGraphVoronoi);
