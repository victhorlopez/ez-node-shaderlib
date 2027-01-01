import { PFormula, PInstanceID } from '../../../core/index.js';
import { LiteGraph } from '../../helpers.js';

function LGraphInstanceGrid()
{
    this.addShaderOutput("position","vec3", {vec3:1});
    this.addShaderOutput("column","float", {float:1});
    this.addShaderOutput("row","float", {float:1});
    this.properties = { Columns:10,
                        Rows:10,
                        Spacing:1.0 };
    this.options = {    Columns:{step:1},
                        Rows:{step:1},
                        Spacing:{step:0.01}
    };
    // the half is for the cards that divide with errors: 20 / 20 can be a bit less than 1
    this.row_piece = new PFormula("instance_row", function(w, columns){
        return ["float", w.target.call("floor", [w.op("float", "/", w.op("float", "+", "v_instance", "0.5"), columns)], "float")];
    });
    this.column_piece = new PFormula("instance_column", function(w, columns, row){
        return ["float", w.target.operation("-", "v_instance", w.op("float", "*", row, columns))];
    });
    this.shader_piece = new PFormula("instance_grid", function(w, columns, rows, spacing, column, row){
        var x = w.op("float", "*", w.op("float", "-", column, columns), spacing);
        var z = w.op("float", "*", w.op("float", "-", row, rows), spacing);
        return ["vec3", "vec3(" + x + ",0.0," + z + ")"];
    });
}

LGraphInstanceGrid.title = "InstanceGrid";
LGraphInstanceGrid.desc = "Places each copy of the mesh in a grid on the floor, with its center in the object. Connect it to the vertex offset";

LGraphInstanceGrid.prototype.processInputCode = function(scope)
{
    var that = this;
    var count = function(name){ return Math.max(1, Math.round(that.properties[name]) || 1); };
    var getCode = function(piece, name, args){
        return piece.getCode({out_var:that.getVarName(name), args:args, scope:scope, order:that.order});
    };
    var columns = PFormula.number(count("Columns"));
    var id = PInstanceID.getCode({order:this.order-3});
    var row = getCode(this.row_piece, "row", [columns]);
    row.setBodyOrder(this.order-2);
    row.merge(id);
    var column = getCode(this.column_piece, "column", [columns, row.getOutputVar()]);
    column.setBodyOrder(this.order-1);
    column.merge(row);
    var position = getCode(this.shader_piece, "grid", [PFormula.number((count("Columns") - 1) / 2), PFormula.number((count("Rows") - 1) / 2),
        PFormula.number(this.properties.Spacing), column.getOutputVar(), row.getOutputVar()]);
    position.merge(column);
    this.codes = [position, column, row];
}

LiteGraph.registerShaderNodeType("coordinates/"+LGraphInstanceGrid.title, LGraphInstanceGrid);
