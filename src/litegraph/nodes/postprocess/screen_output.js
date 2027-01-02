import { CodePiece, EZShaderLib } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';
import { LGraphShader } from '../core/output.js';

// The Output of a post-process
function LGraphScreenOutput()
{
    this.uninstantiable = true;
    this.clonable = false;
    this.properties = { based_on:"", author:"", license:"None" }; // the same as in Output
    this.options = { license:{multichoice:LGraphShader.licenses} };
    this.addShaderInput("color","vec3", {float:1, vec3:1, vec4:1});
    this.size = [Math.max(125, this.size[0]), this.size[1]];
}

LGraphScreenOutput.title = "ScreenOutput";
LGraphScreenOutput.desc = "The image: what is connected here is what is seen in the screen";
LGraphScreenOutput.skip_list = true; // every post-process has one already

// How the code of an input and the images are read is the same as in Output
["getFullCode", "sortPathByOrder", "convertCode", "getSamplers", "findColorTextures", "isColorTexture", "onExecute"].forEach(function(name){
    LGraphScreenOutput.prototype[name] = LGraphShader.prototype[name];
});

/**
 * Writes the shader of the graph
 * @method generateShader
 * @param {Object} target one of EZShaderLib.targets, that has to have createPostProcess
 * @return {Object} material_code, imports, globals and samplers, see createPostProcess in three_nodes.js
 */
LGraphScreenOutput.prototype.generateShader = function(target)
{
    if(!target.createPostProcess)
        throw new Error("A post-process only works with node materials");
    this.graph.checkKind();
    this.graph.checkEffects(target);
    var expanded = this.graph.expandMaterials(target);
    if(expanded)
        return expanded.getOutputNode().generateShader(target);

    var that = this;
    this.graph.updateVarNames();
    return EZShaderLib.withTarget(target, function(){
        var code = that.getFullCode(0, CodePiece.FRAGMENT, 0);
        var shader = target.createPostProcess(code);
        shader.globals = that.graph.globals;
        shader.instances = 1;
        shader.samplers = that.getSamplers(shader.uniforms);
        var colors = {};
        that.findColorTextures(that, 0, colors, {});
        shader.samplers.forEach(function(sampler){ sampler.color = that.isColorTexture(sampler.uniform, !!colors[sampler.uniform]); });
        return shader;
    });
}

LiteGraph.registerShaderNodeType("postprocess/"+LGraphScreenOutput.title, LGraphScreenOutput);
