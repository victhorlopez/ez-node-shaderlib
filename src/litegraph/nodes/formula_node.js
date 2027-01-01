import { PFormula } from '../../core/index.js';
import { LiteGraph } from '../helpers.js';

/**
 * Registers a node that is a small calculation with several inputs, see PFormula. For only one input there is addFormulaNode.
 *
 * @param {String} type category and title of the node
 * @param {Object} settings
 *    desc
 *    inputs       [{name, type, piece, property}]. Without a connection an input has the code of `piece`, or the number of `property`.
 *                 If it has none of them, the node has no value until something is connected. The ones of type vec3 accept a vec4.
 *    output       {name, type}
 *    properties, options
 *    uv_input     the input that has the texture coordinates of the mesh if nothing is connected
 *    write        gets the writer, the value of each input, the properties, and true in the vertex shader
 */
export function registerFormulaNode(type, settings)
{
    var title = type.split("/")[1];
    var name = title.toLowerCase();

    function LGraphFormulaNode()
    {
        var that = this;
        var getTypes = function(type){
            var types = {};
            types[type] = 1;
            return types;
        };
        this.addShaderOutput(settings.output.name, settings.output.type, getTypes(settings.output.type));
        settings.inputs.forEach(function(input){
            that.addShaderInput(input.name, input.type, input.type == "vec3" ? {vec3:1, vec4:1} : getTypes(input.type));
        });
        this.properties = Object.assign({}, settings.properties);
        this.options = LiteGraph.cloneObject(settings.options || {});
        this.shader_piece = new PFormula(name, settings.write);
    }

    LGraphFormulaNode.title = title;
    LGraphFormulaNode.desc = settings.desc;
    if(settings.hasOwnProperty("uv_input"))
        LGraphFormulaNode.prototype.uv_input = settings.uv_input;

    LGraphFormulaNode.prototype.processInputCode = function(scope)
    {
        this.codes = []; // without its inputs the node has no code
        var used = [], values = [];
        for(var i = 0; i < settings.inputs.length; ++i){
            var input = settings.inputs[i];
            var code = this.getInputCode(i);
            var is_connected = !!code;
            if(!code && input.piece)
                code = input.piece.getCode({order:this.order-1, scope:scope});
            if(code){
                used.push(code);
                values.push(code.getOutputVar() + (is_connected && input.type == "vec3" && this.getConnectedType(i) == "vec4" ? ".xyz" : ""));
            } else if(input.property) {
                values.push(PFormula.number(this.properties[input.property]));
            } else {
                return;
            }
        }
        var result = this.codes[0] = this.shader_piece.getCode({
            out_var:this.getVarName(name),
            args:values.concat(this.properties),
            scope:scope,
            order:this.order
        });
        used.forEach(function(code){ result.merge(code); });
    };

    // the numbers that are used when nothing is connected
    LGraphFormulaNode.prototype.onDrawBackground = function()
    {
        var that = this;
        settings.inputs.forEach(function(input, i){
            if(input.property)
                that.inputs[i].label = input.name + (that.isInputConnected(i) ? "" : "=" + Number(that.properties[input.property]).toFixed(3));
        });
    };

    LiteGraph.registerShaderNodeType(type, LGraphFormulaNode);
}
