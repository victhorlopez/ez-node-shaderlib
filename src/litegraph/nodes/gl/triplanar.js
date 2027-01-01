import { CodePiece, EZShaderLib, PFormula, PNormalLocal, PPixelNormalWS, PVertexPosLocal, PVertexPosWS } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { LGraphTexture } from './texturesample.js';

// An image that is projected from the three axes. It has the properties and the outputs of TextureSample
function LGraphTriplanar()
{
    LGraphTexture.call(this);
    this.inputs = [];
    this.addShaderInput("position","vec3", {vec3:1, vec4:1});
    this.properties.space = "Object";
    this.properties.scale = 1.0;
    this.properties.sharpness = 4.0;
    this.options.space = {multichoice:["Object", "World"]};
    this.options.scale = {step:0.1};
    this.options.sharpness = {min:1, max:32, step:0.5};
    this.size = [170,130];
    this.shader_piece = new PFormula("triplanar", writeTriplanar);
}

LiteGraph.extendClass(LGraphTriplanar, LGraphTexture);

LGraphTriplanar.title = "Triplanar";
LGraphTriplanar.desc = "Puts an image on the mesh from its three axes, so it needs no texture coordinates and has no seams. In the space of the object it moves with it";
LGraphTriplanar.widgets_info = LGraphTexture.widgets_info;

LGraphTriplanar.prototype.uv_input = null;
LGraphTriplanar.prototype.onDrawBackground = null; // the image is in the preview

// the other types of normal maps are for the coordinates of the mesh
LGraphTriplanar.prototype.toggleNormalMap = function()
{
    LGraphTexture.prototype.toggleNormalMap.call(this);
    this.options.normal_map_type.hidden = 1;
}

LGraphTriplanar.prototype.processInputCode = function(scope)
{
    var target = EZShaderLib.target;
    var is_object = this.properties.space != "World";
    var is_normal = this.properties.texture_type == "Normal map";
    var input = this.getInputCode(0);
    var position = input || (is_object ? PVertexPosLocal : PVertexPosWS).getCode({order:this.order-1});
    var normal = (is_object ? PNormalLocal : PPixelNormalWS).getCode({order:this.order-1, scope:scope});
    var texture = this.getTextureUniform();
    var code = this.shader_piece.getCode({
        out_var:this.getVarName("triplanar"),
        args:[position.getOutputVar() + (input && this.getConnectedType(0) == "vec4" ? ".xyz" : ""), normal.getOutputVar(), texture,
            PFormula.number(this.properties.scale), PFormula.number(Math.max(1, Number(this.properties.sharpness) || 1)), is_normal, is_object],
        scope:scope,
        order:this.order
    });
    var piece = scope == CodePiece.VERTEX ? code.vertex : code.fragment;
    piece.addHeaderLine("uniform sampler2D " + texture + ";\n");
    if(is_normal && is_object && scope != CodePiece.VERTEX && target.worldNormalHeader())
        piece.addHeaderLine(target.worldNormalHeader());
    code.merge(position);
    code.merge(normal);
    this.codes = [null, code].concat(["r", "g", "b", "a"].map(function(channel){
        var output = code.clone();
        output.output_var = code.getOutputVar() + "." + channel;
        return output;
    }));
}

function writeTriplanar(w, position, normal, texture, scale, sharpness, is_normal, is_object, is_vertex)
{
    var pos = w.op("vec3", "*", position, scale);
    var n = w.call("vec3", "normalize", [normal]);
    // how much is seen of each projection
    var amount = w.call("vec3", "pow", [w.call("vec3", "abs", [n]), "vec3(" + [sharpness, sharpness, sharpness].join(",") + ")"]);
    var total = w.op("float", "+", w.op("float", "+", amount + ".x", amount + ".y"), amount + ".z");
    amount = w.op("vec3", "/", amount, total);

    var values = [["z", "y"], ["x", "z"], ["x", "y"]].map(function(axes){
        return w.set("vec4", w.target.sample2D(texture, "vec2(" + pos + "." + axes[0] + "," + pos + "." + axes[1] + ")"));
    });
    if(is_normal) { // https://bgolus.medium.com/normal-mapping-for-a-triplanar-shader-10bf39dca05a, the whiteout blend
        values = values.map(function(value, i){
            var t = w.op("vec3", "-", w.op("vec3", "*", value + ".xyz", "2.0"), "1.0");
            var front = w.call("float", "abs", [t + ".z"]);
            var add = function(channel, axis){ return w.op("float", "+", t + "." + channel, n + "." + axis); };
            var channels = [
                function(){ return [w.op("float", "*", front, n + ".x"), add("y", "y"), add("x", "z")]; },
                function(){ return [add("x", "x"), w.op("float", "*", front, n + ".y"), add("y", "z")]; },
                function(){ return [add("x", "x"), add("y", "y"), w.op("float", "*", front, n + ".z")]; }
            ][i]();
            return w.set("vec3", "vec3(" + channels.join(",") + ")");
        });
    }
    var type = is_normal ? "vec3" : "vec4";
    var parts = values.map(function(value, i){ return w.op(type, "*", value, amount + "." + "xyz".charAt(i)); });
    var sum = w.op(type, "+", parts[0], parts[1]);
    if(!is_normal)
        return ["vec4", w.target.operation("+", sum, parts[2])];
    var result = w.call("vec3", "normalize", [w.op("vec3", "+", sum, parts[2])]);
    if(is_object)
        result = w.set("vec3", w.target.worldNormal(result, is_vertex));
    return ["vec4", "vec4(" + result + ",1.0)"];
}

LiteGraph.registerShaderNodeType("texture/"+LGraphTriplanar.title, LGraphTriplanar);
