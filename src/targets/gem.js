// The sides of the brilliant cut that traceGem follows. The mesh `gem` of the editor is made of the same ones: a stone with a
// diameter of 1, with its center in the middle of its height.

var GIRDLE = 0.16; // the height of its widest part
var RADIUS = 0.5;
var TABLE = 0.285; // from the center to the sides of the flat top

// {turn: eighths of a turn, angle: degrees from the vertical, distance}
function getSides()
{
    var radians = Math.PI / 180;
    var corner = TABLE / Math.cos(Math.PI / 8);
    var top = GIRDLE + (RADIUS - corner) * Math.tan(34.5 * radians);
    // a side with an angle that goes through a point, at some distance from the axis
    var side = function(turn, angle, radius, height){
        return {turn: turn, angle: angle, distance: radius * Math.sin(angle * radians) + height * Math.cos(angle * radians)};
    };
    return {
        top: top,
        sides: [
            side(0, 34.5, RADIUS, GIRDLE), // crown
            side(0.5, 22, TABLE, top), // stars, around the table
            side(0.25, 41, RADIUS * 0.985, GIRDLE), side(0.75, 41, RADIUS * 0.985, GIRDLE),
            side(0.25, 90, RADIUS * 0.975, 0), side(0.75, 90, RADIUS * 0.975, 0), // girdle
            side(0, 180 - 40.8, RADIUS, GIRDLE - 0.02), // pavilion
            side(0.25, 180 - 42.2, RADIUS * 0.985, GIRDLE - 0.02), side(0.75, 180 - 42.2, RADIUS * 0.985, GIRDLE - 0.02)
        ]
    };
}

/**
 * The numbers for the code, as text
 * @return {Object} table: its height, turn: the cosine and the sine of an eighth of a turn, and facets, that are repeated eight
 *                  times: [cosine and sine of its turn, how much it looks to the side and up, distance]
 */
export function getGemFacets()
{
    var gem = getSides();
    var write = function(value){ return value.toFixed(6); };
    var getTurn = function(turn){ return [Math.cos(turn * Math.PI / 4), Math.sin(turn * Math.PI / 4)]; };
    return {
        table: write(gem.top),
        turn: getTurn(1).map(write),
        facets: gem.sides.map(function(side){
            var angle = side.angle * Math.PI / 180;
            return getTurn(side.turn).concat(Math.sin(angle), Math.cos(angle), side.distance).map(write);
        })
    };
}
