import { PProcedural } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

var effect_piece = new PProcedural("effect", "screenEffect");

/**
 * Registers a node that is an effect of an engine, like Bloom. The graph only says what it is: the name of the effect and its settings. Each
 * target decides how to write it, see screenEffect in glsl.js, because in other engines it is not code but a setting of a volume.
 *
 * @param {String} type category and title of the node
 * @param {Object} settings
 *    desc
 *    effect               its name in `screen_effects` of the targets
 *    moment               its place in EFFECT_MOMENTS, or nothing if the engines do not have it in a fixed one. See portability.js
 *    properties, options  they are given to the target. The numbers stay between the min and the max of their options
 *    extra_output         {name, type}, something more than the color
 */
export function registerEffectNode(type, settings)
{
    function LGraphEffect()
    {
        this.addShaderOutput("color","vec4", {vec4:1});
        if(settings.extra_output){
            var types = {};
            types[settings.extra_output.type] = 1;
            this.addShaderOutput(settings.extra_output.name, settings.extra_output.type, types);
        }
        this.addShaderInput("color","vec3", {float:1, vec3:1, vec4:1});
        this.properties = Object.assign({}, settings.properties);
        this.options = LiteGraph.cloneObject(settings.options);
    }

    LGraphEffect.title = type.split("/")[1];
    LGraphEffect.desc = settings.desc;
    LGraphEffect.prototype.screen_effect = settings.effect;
    LGraphEffect.prototype.effect_moment = settings.moment;

    // As they are written in the code. A file can have any value, and some of them would be too slow
    LGraphEffect.prototype.getSettings = function()
    {
        var values = {};
        for(var name in settings.properties){
            var options = settings.options[name], value = this.properties[name];
            if(options.multichoice)
                values[name] = options.multichoice.indexOf(value) == -1 ? settings.properties[name] : value;
            else
                values[name] = Math.min(options.max, Math.max(options.min, Number(value) || 0));
        }
        return values;
    };

    LGraphEffect.prototype.processInputCode = function(scope)
    {
        var input = this.isImageItself() ? null : this.getInputCode(0);
        var color = null; // the image as it is
        if(input){
            var name = input.getOutputVar(), input_type = this.getConnectedType(0);
            color = input_type == "vec4" ? name : "vec4(" + (input_type == "vec3" ? name : "vec3(" + name + ")") + ",1.0)";
        }
        var name = this.getVarName(settings.effect);
        var code = effect_piece.getCode({out_var:name, args:[settings.effect, color, this.getSettings()], scope:scope, order:this.order});
        if(input)
            code.merge(input);
        this.codes = [code];
        if(settings.extra_output){
            this.codes[1] = code.clone();
            this.codes[1].output_var = name + "_x"; // see isMadeFrom in shader_graph.js
        }
    };

    // If its input is the image without changes, so there is no need to draw it again before reading it
    LGraphEffect.prototype.isImageItself = function()
    {
        var link = this.graph.links[this.inputs[0].link];
        var node = link && this.graph.getNodeById(link.origin_id);
        return !!node && node.type == "postprocess/SceneColor" && !node.getInputCode(0);
    };

    LiteGraph.registerShaderNodeType(type, LGraphEffect);
}
