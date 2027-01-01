var SIDE = 5; // half of the size

// Draws a symbol in the place of the circle of the title. `lines` are [x0, y0, x1, y1], from -1 to 1, and `dots` are [x, y]
export function setTitleSymbol(node_class, lines, dots)
{
    node_class.prototype.onDrawTitleBox = function(ctx, title_height)
    {
        var x = title_height * 0.5, y = -title_height * 0.5;
        ctx.save();
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = ctx.fillStyle = this.color ? "#333" : "#DDD"; // like the eye of the preview
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        lines.forEach(function(line){
            ctx.moveTo(x + line[0] * SIDE, y + line[1] * SIDE);
            ctx.lineTo(x + line[2] * SIDE, y + line[3] * SIDE);
        });
        ctx.stroke();
        (dots || []).forEach(function(dot){
            ctx.beginPath();
            ctx.arc(x + dot[0] * SIDE, y + dot[1] * SIDE, 1.4, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.restore();
    };
}
