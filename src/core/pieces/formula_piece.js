import { PProcedural } from './procedural/procedural_piece.js';
import { EZShaderLib } from '../shaderlib.js';

/**
 * Pieces of the nodes that are a small calculation, made with the operations of the target: so they work in all of them.
 * `write` gets a writer, the arguments of the node, and true in the vertex shader. It returns [type, value] of the result.
 * The values of writer.op, writer.call and writer.set are variables, they can be used in other operations.
 * `helper` and `includes` are the ones of PProcedural.
 */
export function PFormula(id, write, helper, includes)
{
    PProcedural.call(this, id, null, helper, includes);
    this.getBodyCode = function(args){
        var target = EZShaderLib.target;
        var name = args[0];
        var code = [];
        var add = function(type, value){
            var variable = name + "_" + (code.length + 1);
            code.push(target.declare(type, variable, value));
            return variable;
        };
        var result = write.apply(null, [{
            target: target,
            set: add,
            op: function(type, op, a, b){ return add(type, target.operation(op, a, b)); },
            call: function(type, func, params){ return add(type, target.call(func, params, type)); }
        }].concat(args.slice(1)));
        code.push(target.declare(result[0], name, result[1]));
        return code.join("      ");
    };
}

PFormula.prototype.getCode = PProcedural.prototype.getCode;

// Numbers of the properties, that can be text
PFormula.number = function(value)
{
    return (Number(value) || 0).toFixed(5);
};
