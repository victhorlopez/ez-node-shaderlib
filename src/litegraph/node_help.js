import { LiteGraph } from './helpers.js';
import './nodes/index.js';

/**
 * What each node is for, longer than its `desc`. It is for the people that use the nodes and for the agents that build graphs, that
 * only know what is written here. The editor joins it with the slots and the properties that the node really has.
 *
 *   use         when to use it, and what is not obvious
 *   inputs      in the order of the slots: [name, text]. The name is the one that is seen in the node. If the node gives nothing
 *               without an input, the third one is true
 *   outputs     the same, without the third one
 *   properties  {name: text}
 *
 * A new node in the palette has to be here, there is a test for it.
 */

var ANY = "a number or a vector. All the vectors of a node have the same size";

function addHelp(type, help)
{
    var node = LiteGraph.registered_node_types[type];
    if(!node)
        throw new Error("There is no node for the help of " + type);
    node.help = {use: help.use, inputs: help.inputs || [], outputs: help.outputs || [], properties: help.properties || {}};
}

// A and B, that are properties if nothing is connected
function addOperation(type, use, a, b, result, names)
{
    names = names || ["A", "B"];
    addHelp(type, {use: use,
        inputs: [[names[0], a + ". Without a link it is the property A"], [names[1], b + ". Without a link it is the property B"]],
        outputs: [["Result", result]],
        properties: {A: "value of " + names[0] + " if nothing is connected to it", B: "value of " + names[1] + " if nothing is connected to it"}
    });
}

function addFunction(type, use, input, result, properties)
{
    addHelp(type, {use: use, inputs: [["A", input, true]], outputs: [["result", result]], properties: properties});
}

//*********************************************************************************
// Output
//*********************************************************************************

addHelp("core/Output", {
    use: "The material. Every graph has exactly one. What is not connected has the default value of three.js. Each kind of material only uses some of the inputs, and the others are ignored: " +
        "Standard and Physical are the realistic ones, with metalness and roughness, and Subsurface is Physical with light that goes through, for skin, wax and leaves",
    inputs: [
        ["albedo", "base color, a vec3 or a vec4. For a metal it is the color of its reflections. White without a link"],
        ["normal", "direction of the surface, from HeightToNormal or from the Color of a TextureSample with texture_type `Normal map`. The one of the mesh without a link"],
        ["emission", "light that the surface gives, added to the rest. A color, multiplied to make it stronger. It does not light other objects"],
        ["specular", "strength of the reflections, from 0 to 1. Only Physical, Subsurface and Phong"],
        ["gloss", "only Phong: how small the highlight is, from 1 (wide) to 200 (a point). 30 without a link"],
        ["alpha", "opacity, from 0 to 1. It is only seen with `blending` on, in the scene"],
        ["alpha clip", "the pixels where it is less than `alpha_threshold`, that is 0.5, are not drawn. For holes with a hard edge"],
        ["refraction", "index of refraction: 1.33 is water, 1.5 glass and 2.4 diamond. Connecting it makes the material see-through. Only Physical and Subsurface"],
        ["vertex offset", "moves the vertices. A number moves them along the normal and a vec3 in any direction. The meshes measure about 1, so 0.05 is already a lot. What is connected is calculated in the vertices, so small details are lost"],
        ["metalness", "0 is not a metal and 1 is a metal. Values between them are only for the borders. 0 without a link"],
        ["roughness", "0 is a mirror and 1 is matte. What makes materials believable is that it changes along the surface. 1 without a link"],
        ["ao", "ambient occlusion: 0 in the deep parts, that get less light from the environment, and 1 in the rest"],
        ["clearcoat", "a transparent layer of varnish over the material, from 0 to 1. For car paint, wet surfaces and lacquered wood"],
        ["clearcoat roughness", "roughness of that layer"],
        ["sheen", "color of the soft light at the edges of cloth and velvet"],
        ["sheen roughness", "roughness of the sheen"],
        ["iridescence", "colors that change with the angle, like in a soap bubble or oil, from 0 to 1"],
        ["transmission", "how much light goes through, from 0 to 1. For glass and water. The albedo tints it. It is better than alpha for them"],
        ["thickness", "how much material the light goes through, for the refraction. About 0.5 for these meshes"],
        ["material", "everything from a Material or MaterialMix node. What is connected to another input replaces that part"],
        ["subsurface color", "only Subsurface, like the rest of them: color of the light that goes through, seen when the light is behind the object. Without a link there is none. Multiply it by a mask that is white where the object is thin, like in the ears"],
        ["subsurface distortion", "how much the normal changes the direction of that light, from 0 to 1. 0.1 without a link"],
        ["subsurface ambient", "light that goes through from any direction. It is added once for each light. 0 without a link"],
        ["subsurface attenuation", "multiplies all the light that goes through, also the ambient one. 0.1 without a link"],
        ["subsurface power", "how small the glow around the light is, from 1 (wide) to 16. 2 without a link"],
        ["subsurface scale", "strength of the glow, without the ambient one. 10 without a link"],
        ["anisotropy", "how long the highlight is in one direction, from 0 to 1. For hair, satin and brushed metal. It needs a roughness that is not 1, and a mesh with texture coordinates. Only Physical and Subsurface. 0 without a link"],
        ["anisotropy angle", "direction in which the highlight is long, in degrees: 0 is along U and 90 along V. It is across the hairs or the scratches: 0 if they go along V. 0 without a link"]
    ],
    properties: {
        based_on: "address or name of the work that the graph is based on, it is shown over the preview",
        author: "who made the graph, it is shown over the preview",
        license: "how others can use the graph, it is shown over the preview. Only its author can choose it, so leave it as it is if they did not say it",
        instances: "how many copies of the mesh are drawn. They are in the same place until `vertex offset` moves them, see InstanceID and InstanceGrid"
    }
});

//*********************************************************************************
// Constants
//*********************************************************************************

var IS_GLOBAL = "true to change it from outside: it is in the properties of the material and it is a uniform in the exported file";
var GLOBAL_NAME = "its name there, if it is global";

addHelp("constants/Color", {use: "A color that is always the same. It is chosen as in any color picker, and used in linear light",
    outputs: [["color", "a vec4, its alpha is 1"]],
    properties: {color: "like #ff8800", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});
addHelp("constants/Number", {use: "A number that is always the same. Many nodes do not need it: they have a property for the input that is not connected",
    outputs: [["value", "the number"]], properties: {value: "the number", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});
addHelp("constants/ConstVec2", {use: "Two numbers, like a position in the texture coordinates",
    outputs: [["value", "a vec2"]], properties: {v1: "x", v2: "y", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});
addHelp("constants/ConstVec3", {use: "Three numbers, like a direction. For a color it is better to use Color",
    outputs: [["value", "a vec3"]], properties: {v1: "x", v2: "y", v3: "z", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});
addHelp("constants/ConstVec4", {use: "Four numbers",
    outputs: [["value", "a vec4"]], properties: {v1: "x", v2: "y", v3: "z", v4: "w", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});
addHelp("constants/Time", {use: "Animates anything. Multiply it to change the speed. With Sin or PingPong it goes and comes back",
    outputs: [["time", "seconds, it always grows"]]});
addHelp("constants/FrameTime", {use: "It is almost never needed: for an animation use Time",
    outputs: [["time", "seconds between the last two frames"]]});
addHelp("constants/InstanceID", {use: "Makes each copy of the mesh different, when `instances` of Output is more than 1. With Random each copy has its own size, color or height",
    outputs: [["id", "0, 1, 2... It is 0 with only one copy"]]});

//*********************************************************************************
// Coordinates
//*********************************************************************************

addHelp("coordinates/TextureCoords", {use: "Where each point is in the images. Textures and patterns already use it if nothing is connected, so it is only needed to repeat them or to make something with the position",
    outputs: [["UVs", "a vec2, from 0 to 1 along the mesh, multiplied by the tiling"]],
    properties: {UTiling: "how many times it is repeated horizontally", VTiling: "how many times it is repeated vertically"}});
addHelp("coordinates/VertexPositionLocal", {use: "Position in the object. For patterns that go through the object like in a stone or wood, without seams, and that move with it. Also for gradients: separate its y with VecToComps",
    outputs: [["vec3", "from about -0.5 to 0.5 in each axis, with the center of the mesh in 0. y is up"]]});
addHelp("coordinates/VertexPositionWS", {use: "Position in the world. The pattern stays still if the object moves. In most cases VertexPositionLocal is better",
    outputs: [["vec3", "in the units of the scene. y is up"]]});
addHelp("coordinates/NormalLocal", {use: "Direction of the surface in the object. Its y is 1 where the surface looks up, so with SmoothStep it is a mask for moss, snow or dust",
    outputs: [["normal", "a vec3 of length 1, from -1 to 1 in each axis"]]});
addHelp("coordinates/PixelNormalWS", {use: "Direction of the surface in the world, with the normal map if there is one. For masks that depend on where it looks",
    outputs: [["Pixel Normal", "a vec3 of length 1, from -1 to 1 in each axis"]]});
addHelp("coordinates/CameraToPixelWS", {use: "Direction in which the camera looks at each point. With Reflect and TextureSampleCube it makes reflections. For the brightness of the edges use Fresnel",
    outputs: [["Camera To Pixel", "a vec3 in the world"]]});
addHelp("coordinates/Depth", {use: "How far the surface is from the camera, to fade it with the distance",
    outputs: [["float", "grows with the distance"]]});
addHelp("coordinates/SceneDepth", {use: "For water and for the foam where it touches something: the distance to what is behind is small there. It only works in node materials, and the mesh `pool` has something to see behind",
    outputs: [["distance", "in the units of the scene, or from 0 to 1 in the mode `Camera 0-1`"]],
    properties: {mode: "`Behind surface`: from the surface to what is behind it. `From camera`: from the camera to what is behind. `Camera 0-1`: the same between its near and far planes"}});
addHelp("coordinates/InstanceGrid", {use: "Places the copies of the mesh. Write Columns x Rows in `instances` of Output, and connect `position` to `vertex offset`, added to any other movement",
    outputs: [["position", "a vec3 for `vertex offset`"], ["column", "number of the column of the copy, from 0"], ["row", "number of its row, from 0"]],
    properties: {Columns: "copies in x", Rows: "copies in z", Spacing: "distance between them. The meshes measure about 1"}});
addHelp("coordinates/InfiniteFloor", {use: "A sea, a desert or any ground that reaches the horizon, with few copies of a flat mesh that looks up, like `floor`. Write Copies x Copies in `instances` of Output and connect `offset` to `vertex offset`, added to any other movement. " +
        "What is drawn on it has to use `position`, also Waves. Far away the details are smaller than a pixel: fade them with Depth",
    outputs: [["position", "where each point of the floor is, in the space of the object. It is the same in the vertices and in the pixels"], ["offset", "a vec3 for `vertex offset`"]],
    properties: {Copies: "copies in each side, an odd number: 5 needs 25 instances", Mesh_size: "side of the mesh. `floor` measures 3", Distance: "how far it reaches, in each direction",
        Follow_camera: "the floor goes with the camera, so it has no end. What is drawn on it stays in its place"}});
addHelp("coordinates/CompsToVec", {use: "Makes a vector from numbers, like a vec2 for the coordinates of a pattern or a vec3 to move the vertices. It has as many as the last one connected",
    inputs: [["x", "a number"], ["y", "a number"], ["z", "a number"], ["v", "a number, the fourth one"]],
    outputs: [["result", "a vec2 with x and y, a vec3 with z too, and a vec4 with v. What is not connected before the last one is 0"]]});
addHelp("coordinates/VecToComps", {use: "Takes the numbers of a vector, like the height of a position or the red of a color",
    inputs: [["vec", "a vector", true]],
    outputs: [["x", "the first one, or the red"], ["y", "the second one, or the green"], ["z", "the third one, or the blue"], ["v", "the fourth one, or the alpha"]]});
addHelp("coordinates/VecToVec", {use: "Changes the size of a vector, for example to take the x and y of a position as coordinates of an image",
    inputs: [["vec", "a number or a vector", true]],
    outputs: [["number", "only the first one"], ["vec2", "the first two"], ["vec3", "the first three"], ["vec4", "the four"]]});

//*********************************************************************************
// Textures
//*********************************************************************************

var COLOR_SPACE = "`Auto` finds it in the connections. `Color` for an image with colors, and `Data` for a mask, a height or a roughness";

addHelp("texture/TextureSample", {use: "An image. The ones with names that end in _height, _spec or _normal are data that goes with the color image of the same name",
    inputs: [["UVs", "a vec2, from TextureCoords, Panner or calculated. The ones of the mesh without a link"]],
    outputs: [["Texture", "not used, take Color or a channel"], ["Color", "a vec4. With `Normal map` it is the normal, ready for the one of Output"],
        ["R", "red, or the value of a grey image"], ["G", "green"], ["B", "blue"], ["A", "alpha"]],
    properties: {
        name: "the image, one of the editor or one that the person dropped in the node",
        texture_type: "`Color`, or `Normal map` for the images with normals",
        normal_map_type: "how the normals are saved. Almost always `Tangent space`",
        color_space: COLOR_SPACE,
        is_global: IS_GLOBAL, global_name: GLOBAL_NAME
    }});
addHelp("texture/TextureSampleCube", {use: "The environment as an image, for reflections that are made by hand. Standard and Physical already reflect it with a low roughness, so they do not need this",
    inputs: [["vec3", "direction in which it is read, like the one of Reflect. The reflection of the camera without a link"]],
    outputs: [["Cubemap", "not used, take Color"], ["Color", "a vec4"]],
    properties: {name: "one of the cubemaps of the editor, or `cube_default` for the environment of the scene", color_space: COLOR_SPACE, sharp: "always the full image, without its smaller copies. Use it if there are broken lines where the direction jumps, like between the sides of a Gem", is_global: IS_GLOBAL, global_name: GLOBAL_NAME}});

//*********************************************************************************
// Patterns
//*********************************************************************************

var COORDINATE = "a vec2 is flat, like TextureCoords. A vec3 is solid and has no seams, like VertexPositionLocal. The texture coordinates of the mesh without a link";

addHelp("procedural/Noise", {use: "The base of natural materials: clouds, dirt, rust, stains, and how the roughness changes. Most of its values are between 0.3 and 0.7, so use SmoothStep or Remap after it to have more contrast",
    inputs: [["coordinate", COORDINATE + ". Add another noise to it to twist the pattern"], ["time", "changes its shape without moving it. Still without a link"]],
    outputs: [["result", "from 0 to 1"]],
    properties: {Scale: "how many details there are: 3 is large stains and 40 is grain", Octaves: "1 is soft, and 6 has small details inside of the large ones. More is slower",
        Type: "Smooth is clouds and stains. Ridged has bright lines: veins, lightning or mountains. Turbulence is round with dark creases: smoke, fire or marble"}});
addHelp("procedural/Voronoi", {use: "Cells: stones, tiles, scales, leather, cracks, or the light under water",
    inputs: [["coordinate", COORDINATE], ["time", "moves the cells. Still without a link"]],
    outputs: [["distance", "0 in the center of each cell, and up to about 0.8 far from it"],
        ["edge", "0 in the borders, and up to about 0.5 inside. With SmoothStep between 0 and 0.05 it is a mask with the joints in black"],
        ["cell", "a random number for each cell, from 0 to 1, the same in all of it. To give each one another color or height"]],
    properties: {Scale: "how many cells there are", Jitter: "0 is a regular grid, and 1 has the cells anywhere"}});
addHelp("procedural/Bricks", {use: "Walls, tiles, planks and pavements. Use cell for the color of each brick, and mask for the joints and the relief",
    inputs: [["coordinate", "the texture coordinates of the mesh if there is no link. Add a small noise to them for old bricks"]],
    outputs: [["mask", "1 in the bricks and 0 in the joints"], ["cell", "a random number for each brick, from 0 to 1"], ["coordinate", "from 0 to 1 inside of each brick, to put an image or another pattern in it"]],
    properties: {Columns: "bricks in each row", Rows: "how many rows there are", Joint: "width of the joints, 1 is the height of a brick", Offset: "how much every other row moves: 0.5 is a wall and 0 is tiles",
        Softness: "makes the edges of the bricks round, for HeightToNormal. 0 is a sharp edge"}});
addHelp("procedural/Checker", {use: "Two colors in squares, for floors and to see how the texture coordinates are",
    inputs: [["coordinate", "the texture coordinates of the mesh if there is no link"]],
    outputs: [["mask", "1 or 0, for the alpha of Mix"], ["cell", "a random number for each square, from 0 to 1"]],
    properties: {Scale: "how many squares there are"}});
addHelp("procedural/Dots", {use: "Polka dots, holes, rivets and halftones",
    inputs: [["coordinate", "the texture coordinates of the mesh if there is no link"]],
    outputs: [["mask", "1 in the dots and 0 in the rest"], ["cell", "a random number for each dot, from 0 to 1"]],
    properties: {Scale: "how many dots there are in a row", Radius: "0.5 is when they touch", Offset: "how much every other row moves, 0.5 puts each dot between two", Softness: "how much the edge is blurred"}});
addHelp("procedural/Hexagons", {use: "Honeycombs, tiles, and shields or panels of science fiction",
    inputs: [["coordinate", "the texture coordinates of the mesh if there is no link"]],
    outputs: [["mask", "1 in the hexagons and 0 in the joints"], ["cell", "a random number for each hexagon, from 0 to 1"], ["edge", "0 in the borders and 0.5 in the center"]],
    properties: {Scale: "how many hexagons there are in a row", Joint: "width of the joints, 1 is the width of a hexagon", Softness: "makes the edges round, for HeightToNormal. 0 is a sharp edge"}});
addHelp("procedural/Shape", {use: "Only one shape, for decals, badges and buttons. To repeat it, connect the coordinate of Bricks",
    inputs: [["coordinate", "the texture coordinates of the mesh if there is no link"]],
    outputs: [["mask", "1 inside of the shape and 0 in the rest"], ["distance", "to the edge: negative inside and positive outside. With Lines or SmoothStep it makes borders and glows"]],
    properties: {shape: "Circle, Box, Ring or Polygon", size: "the radius", width: "of the box", height: "of the box", roundness: "radius of the corners of the box", thickness: "of the ring",
        sides: "of the polygon, from 3", center_x: "where it is, 0.5 is the middle", center_y: "where it is, 0.5 is the middle", softness: "how much the edge is blurred"}});
addHelp("procedural/Gradient", {use: "Turns a number into colors: the best way to color a noise or a mask with more than two colors",
    inputs: [["position", "the number, each color is at its position", true]],
    outputs: [["color", "a vec4"], ["value", "how bright the color is, from 0 to 1"]],
    properties: {stops: "how many colors there are, from 2 to 6",
        color_1: "the first color, and the same for color_2... Only the first `stops` are used", position_1: "the number where color_1 is, and the same for position_2..."}});
addHelp("procedural/HeightToNormal", {use: "Relief without moving the vertices: turns any pattern into the normal of Output. Use the same height for the color, the roughness and the ao, so they match",
    inputs: [["height", "a number: 1 is high and 0 is low", true]],
    outputs: [["normal", "for the normal of Output"]],
    properties: {Strength: "how tall it is, in the units of the scene. 0.01 to 0.05 for most materials. With small patterns it has to be lower"}});
addHelp("procedural/Waves", {use: "The sea, a lake or anything with waves, on a flat mesh that looks up, like `floor` or `pool`. Connect offset to `vertex offset` and normal to normal: both come from the same waves, so they match. " +
        "For the small ripples, join its normal with the one of HeightToNormal in NormalBlend",
    inputs: [["position", "where the waves are: its x and z are used. VertexPositionLocal without a link, and the normal is only right with it, moved or not"], ["time", "moves the waves. Still without a link"]],
    outputs: [["offset", "a vec3 for `vertex offset`. It only goes up and down, half of Height each way"], ["normal", "for the normal of Output, exact in each pixel"],
        ["height", "from 0 in the lowest part to 1 in the highest. For the color: the top of a wave is thin, so light goes through it"],
        ["crest", "1 where the waves are at their top, and 0 in the rest. With SmoothStep, and multiplied by a Noise, it is the foam"]],
    properties: {Size: "length of the largest wave, in the units of the object", Height: "from the lowest to the highest part. More than a fifth of Size does not look like water", Speed: "how fast they move, the large ones are faster as in the sea",
        Waves: "how many are added, up to 32. Each one is smaller, and more is slower", Direction: "where they go, in degrees: 0 is x and 90 is z", Spread: "0 is all of them in the same direction, like near a beach, and 1 is in all directions",
        Sharpness: "0.5 is round, like oil, and 2 has sharp tops, like with wind", Pull: "how much the small waves gather around the large ones", Detail: "how large the small waves are: 0.7 is calm and 0.9 is rough",
        Variation: "how different the waves are from one place to another. 0 makes a pattern that is seen from far, so a large sea needs 0.5 or more"}});
addHelp("procedural/Volume", {use: "Clouds, smoke, fire and nebulae inside of the mesh: it looks through it step by step and adds what it finds. Only in node materials, with the mesh `sphere` or `box` and the camera outside. " +
        "Use the material `basic`, connect color to the albedo and alpha to the alpha of Output, and in the scene put `blending` on with the blending_mode `alpha_blended`. The density has to be 0 before the sides of the mesh, or they are seen",
    inputs: [["density", "how dense it is in each point: 0 or less is empty. It is calculated in every step, so it has to come from VertexPositionLocal. Noise is fast here, and Voronoi is slow. It can not use a Material", true],
        ["color", "color of each point, also calculated in every step. It can be more than 1, for what shines. White without a link"], ["light", "direction from the object to the light. Without a link it is Light_x, Light_y and Light_z: the light of the scene is not used"]],
    outputs: [["alpha", "how much of it is seen, from 0 to 1"], ["color", "its color with the light and the shadows, for the albedo of a Basic material"]],
    properties: {Shape: "the mesh that it is in, Sphere or Box", Steps: "more has more detail and less grain, and is slower. 48 is enough for most of them", Density: "multiplies the density: 5 is fog and 40 is a thick cloud",
        Light_steps: "how well the shadows inside are calculated, 3 is enough. 0 is without light: only its own color, for what shines like a nebula, and it is much faster", Light_color: "color where the light arrives", Shadow_color: "color in the shadow, like the one of the sky",
        Light_x: "where the light is, if nothing is connected to light", Light_y: "the same, up", Light_z: "the same, to the front", Refraction: "how much the ray bends when it enters, as if the mesh was of glass with the volume inside: 1 is nothing and 1.5 is glass. For that, add color multiplied by alpha to the emission of a black Physical material, without blending", Gravity: "the radius of a black hole in the center, that bends the ray around it: 0 is nothing. Only with the shape Sphere, and without Refraction. GravityLens gives what is seen behind"}});
addHelp("procedural/GravityLens", {use: "What is seen behind a black hole. Only for the mesh `sphere`, with the hole in its center. Connect direction to a TextureSampleCube with the stars, and multiply it by light. For the disc of gas around it, use a Volume with the same Gravity over it",
    outputs: [["direction", "a vec3 in the world, where the light that is seen comes from"], ["light", "0 in the black hole, and 1 in the rest"]],
    properties: {Gravity: "the radius of the hole. It looks more than two times larger, because it also bends the light around it"}});
addHelp("procedural/Raindrops", {use: "A wet window, or a lens with rain: add offset to the coordinates of what is seen through it, and blur or fade what has no drop and no path, like a foggy glass. It also works in a post-process",
    inputs: [["coordinate", "a vec2. The texture coordinates of the mesh without a link"], ["time", "moves the drops. Still without a link"]],
    outputs: [["offset", "a vec2 from the center of each drop, from -1 to 1, and 0 out of them. Multiplied by a negative number, the image is upside down inside of the drops, as in the real ones"],
        ["drop", "how high the drop is, from 0 to 1. For HeightToNormal and as a mask"], ["path", "1 where a drop has passed, where the glass is clean"]],
    properties: {Scale: "how many columns of large drops there are", Speed: "how fast they fall", Small_drops: "how many of the small ones there are, from 0 to 1"}});
addHelp("coordinates/InsidePosition", {use: "Cracks, bubbles, flakes or stars under the surface, in ice, glass, gems or resin: use it as the coordinate of a pattern, and several of them with other depths for more layers. They move behind the surface when the camera does",
    inputs: [["depth", "how far under the surface. Without a link it is the property Depth"]],
    outputs: [["position", "a vec3 in the object, like VertexPositionLocal. It is not stopped by the other side of the mesh"]],
    properties: {Depth: "if nothing is connected. The meshes measure about 1, so 0.05 is near and 0.3 is deep", Refraction: "how much the ray bends when it enters: 1 is nothing, 1.31 ice and 1.5 glass"}});
addHelp("procedural/Interior", {use: "Buildings with rooms behind their windows, that are only drawn: there is no geometry. Only for the mesh `box`. Use room with Random for what is different in each one, like its color and if its light is on, and window to mix it with the wall",
    outputs: [["position", "a vec3, the point of the wall, the floor or the ceiling that is seen, from 0 to 1 in its room. y is up"], ["depth", "0 in the window and 1 in the wall of the back, to make it darker"],
        ["room", "a random number for each room, from 0 to 1"], ["window", "1 in the windows, and 0 in their frames and in the roof"]],
    properties: {Rooms_x: "how many rooms there are in a unit, that is the size of the box. If the vertices are moved, leave the sides between two rooms", Rooms_y: "the same, up: how many floors", Rooms_z: "the same, to the front", Frame: "the wall between two windows, in heights of a room"}});
addHelp("procedural/Gem", {use: "A diamond or another cut stone. Only for the mesh `gem`: it knows its sides. Connect each output to a TextureSampleCube with the same image, and join the red of the first one, the green of the second and the blue of the third with CompsToVec, for the emission of a black Physical material with clearcoat",
    outputs: [["red", "a vec3 in the world, where the red light that is seen comes from"], ["green", "the same for the green"], ["blue", "the same for the blue, that bends more"]],
    properties: {Index: "how much the light bends: 2.42 is diamond, 1.77 ruby and sapphire, and 1.54 quartz", Dispersion: "how different it is from red to blue, that makes the colors: 0.044 is a real diamond, and more is more colorful", Bounces: "how many times the light can be reflected inside. Less is faster and has less detail"}});
addHelp("procedural/Lines", {use: "Thin lines, like a grid or a hologram: multiply TextureCoords or a position, and take one of its numbers",
    inputs: [["A", "a number. There is a line each time that it is an integer", true]],
    outputs: [["result", "1 in the lines and 0 in the rest"]], properties: {width: "in pixels, the same at any distance"}});

//*********************************************************************************
// Math
//*********************************************************************************

addOperation("math/Add", "Moves a value, or joins two lights or two patterns", ANY, ANY, "A + B");
addOperation("math/Sub", "Moves a value down, or takes one pattern from another one", ANY, ANY, "A - B. It can be negative");
addOperation("math/Mul", "Makes a value stronger or weaker, tints a color, or applies a mask: where the mask is 0 the result is 0. An input that is not connected is 0 if its property is not changed", ANY, ANY, "A * B");
addOperation("math/Div", "Divides a value. B can't be 0", ANY, ANY, "A / B");
addOperation("math/Dot", "Compares two directions, like the normal and the one of the light", ANY, ANY, "a number: 1 if they are the same direction, 0 if they are at 90 degrees and -1 if they are opposite");
addOperation("math/Pow", "Makes a value from 0 to 1 darker, and keeps its bright parts. To leave only the peaks of a noise, or a smaller highlight", "the value, it can't be negative", "the exponent: more than 1 makes it darker and less than 1 brighter", "value raised to exp", ["Value", "Exp"]);
addOperation("math/Distance", "For circles and spheres: the distance to a point", ANY, ANY, "a number, never negative");
addOperation("math/Max", "Joins two masks, or keeps a value over a minimum", ANY, ANY, "the bigger one");
addOperation("math/Min", "What two masks have in common, or keeps a value under a maximum", ANY, ANY, "the smaller one");
addOperation("math/Mod", "Repeats a value", ANY, "how often it is repeated, not 0", "from 0 to B, again and again");
addOperation("math/Step", "A mask with a hard edge. SmoothStep is the same with a soft one, and it usually looks better", "where it changes", "the value", "0 if the value is less than the edge, and 1 if not", ["edge", "value"]);

addHelp("math/Mix", {use: "From one color or value to another with a mask. It is how layers are made: stone and moss, paint and rust. Use the same mask for the color, the roughness and the metalness",
    inputs: [["A", "what is seen where alpha is 0: " + ANY, true], ["B", "what is seen where alpha is 1, of the same type as A", true], ["alpha", "the mask, a number from 0 to 1. Without a link it is the property alpha"]],
    outputs: [["Result", "of the type of A and B"]], properties: {alpha: "the mask if nothing is connected"}});
addHelp("math/SmoothStep", {use: "The best way to make a mask from a pattern: it chooses which part of it is seen and how soft its edge is. With close limits the edge is hard. For the opposite, use OneMinus after it",
    inputs: [["lower", "where it starts. Without a link it is the property lower"], ["upper", "where it ends. Without a link it is the property upper"], ["C", "the value", true]],
    outputs: [["Result", "0 under lower, 1 over upper, and soft between them"]], properties: {lower: "where it starts", upper: "where it ends, it has to be bigger than lower. It is 1.5 at the beginning, so it almost always has to be changed"}});
addHelp("math/Clamp", {use: "Keeps a value inside some limits, like 0.05 to 1 for a roughness",
    inputs: [["x", "the value: " + ANY], ["min", "without a link it is the property min"], ["max", "without a link it is the property max"]],
    outputs: [["Result", "the value, or the limit that it passed"]], properties: {min: "the lowest value", max: "the highest value. It is 1.5 at the beginning"}});
addHelp("math/If", {use: "Chooses between three values. Mix with a mask looks better in most cases, because it has soft edges",
    inputs: [["A", "a number. 0 without a link"], ["B", "a number. 0 without a link"], ["A>B", "the result if A is bigger. 0 without a link"], ["A<B", "the result if A is smaller. 0 without a link"], ["A==B", "the result if they are equal. 0 without a link"]],
    outputs: [["result", "one of the last three inputs"]]});
addHelp("math/Fresnel", {use: "Brighter edges: rim light, glass, velvet, force fields, or more reflection at the sides",
    inputs: [["normal", "another normal. The one of the surface without a link"], ["exp", "how thin the edge is: 1 is wide and 5 is thin. 1 without a link"]],
    outputs: [["result", "0 where the surface looks at the camera, and 1 at the edges"]]});
addHelp("math/Reflect", {use: "Direction of a reflection, for TextureSampleCube",
    inputs: [["normal", "like PixelNormalWS", true], ["vector", "the direction that arrives, like CameraToPixelWS", true]],
    outputs: [["reflect vector", "a vec3"]]});
addHelp("math/Panner", {use: "Moves an image or a pattern without end, like water or clouds. Connect it to the coordinates of a texture or a pattern",
    inputs: [["coordinate", "a vec2. The texture coordinates without a link"], ["time", "the time by itself without a link. Connect another number to control it"]],
    outputs: [["output", "a vec2"]],
    properties: {SpeedX: "times per second that it goes around horizontally. 0.05 is slow and 1 is very fast", SpeedY: "the same, vertically"}});

addFunction("math/Abs", "Folds a value at 0. With the position it makes both sides the same", ANY, "never negative");
addFunction("math/Cos", "A wave, like Sin but starting at 1", "an angle in radians: " + ANY, "from -1 to 1");
addFunction("math/Sin", "A wave: with Time it is a movement that goes and comes back, and with a position it is soft stripes. Use Remap to take it from -1..1 to 0..1", "an angle in radians. Multiply it by 6.28 to have one wave for each unit", "from -1 to 1");
addFunction("math/Exp2", "2 raised to A. With a negative number it goes to 0 softly, like the light inside of water", ANY, "always positive");
addFunction("math/Fract", "Repeats a value from 0 to 1. With a position multiplied by 5 there are 5 tiles", ANY, "from 0 to 1, without reaching it");
addFunction("math/Floor", "Steps: makes the same value for a whole tile, or a few flat colors of a gradient", ANY, "the integer under it");
addFunction("math/FWidth", "Edges that are as thin as a pixel at any distance: use it as the limits of SmoothStep", ANY, "how much the value changes in a pixel, very small");
addFunction("math/Length", "Distance to the center, for circles. Of a vec2 or a vec3", "a vector", "a number, never negative");
addFunction("math/Normalize", "Leaves only the direction of a vector", "a vector, not 0", "the same direction with length 1");
addFunction("math/OneMinus", "The opposite of a mask", ANY + ", usually from 0 to 1", "1 - A");
addFunction("math/Remap", "Takes a value from one range to another, like a noise from 0..1 to a roughness of 0.3..0.6, or a sine from -1..1 to 0..1", ANY, "the value in the new range",
    {from_min: "the value that becomes to_min", from_max: "the value that becomes to_max", to_min: "the new minimum", to_max: "the new maximum. It can be less than to_min, to turn it around", limit: "true so it never leaves the new range"});
addFunction("math/PingPong", "Goes up and down in a straight line. With Time it is an animation that comes back", "a number that grows, like Time", "from 0 to length", {length: "where it turns around"});
addFunction("math/Random", "A different number for each copy of the mesh, or for each tile with Floor before it", "a number", "from 0 to 1, always the same for the same number", {seed: "another one gives other numbers"});
addFunction("math/ColorOverflow", "For fire, lava and energy: multiply a color by more than 1 and this makes its brightest part white. Connect it to the emission", "a color, that can be more than 1", "a vec3",
    {limit_red: "from where the red goes to the other colors", limit_green: "the same for the green", limit_blue: "the same for the blue"});

addFunction("math/Ceil", "Steps, like Floor but rounding up", ANY, "the integer over it");
addFunction("math/Round", "Steps, where each one is around its integer", ANY, "the nearest integer");
addFunction("math/Sign", "Only if a value is positive or negative. For a mask use Step, that gives 0 and 1", ANY, "-1, 0 or 1");
addFunction("math/Sqrt", "Makes a value from 0 to 1 brighter, and its dark parts the most. It is the opposite of Pow with 2", ANY + ". It can't be negative", "the square root");
addFunction("math/Log", "Makes very large values comparable with small ones. It is rarely needed for a material", ANY + ", over 0", "the natural logarithm, that is negative under 1");
addFunction("math/Tan", "For angles. It has no limit near 1.57, so Sin is better for waves", "an angle in radians: " + ANY, "any number");

addHelp("math/Cross", {use: "A direction at 90 degrees of other two, like the one that goes along the surface from its normal and the up vector",
    inputs: [["A", "a vec3", true], ["B", "a vec3, in another direction than A", true]],
    outputs: [["result", "a vec3, its length is not 1: use Normalize. Changing A and B turns it around"]]});
addHelp("math/Atan2", {use: "The angle around a point, for rays, spirals and things that turn. Take 0.5 from the texture coordinates first, so the center is in the middle. With Remap from -3.1416..3.1416 to 0..1 it goes around once",
    inputs: [["y", "a number. Without a link it is the property y"], ["x", "a number. Without a link it is the property x"]],
    outputs: [["angle", "in radians, from -3.1416 to 3.1416"]], properties: {y: "value of y if nothing is connected to it", x: "value of x if nothing is connected to it"}});
addHelp("math/NormalBlend", {use: "Small details over a large relief: joins two normals and keeps both. Mix would make them flatter",
    inputs: [["A", "a normal, from HeightToNormal or a normal map. The one of the surface without a link"], ["B", "the other normal. The one of the surface without a link"],
        ["surface", "the normal from which both are tilted. The one of the surface without a link, and it is almost never another one"]],
    outputs: [["normal", "for the normal of Output"]]});

//*********************************************************************************
// Colors
//*********************************************************************************

addHelp("color/Desaturate", {use: "Takes the color out of an image or a pattern, for old and dusty things, or to color it again with a Gradient",
    inputs: [["color", "a vec3 or a vec4", true], ["amount", "0 changes nothing and 1 is grey. Without a link it is the property amount"]],
    outputs: [["color", "a vec3"]], properties: {amount: "the amount if nothing is connected"}});
addHelp("color/Posterize", {use: "Flat levels of color, for a cartoon or a poster",
    inputs: [["color", "a vec3 or a vec4, from 0 to 1", true]], outputs: [["color", "a vec3"]], properties: {steps: "how many levels each channel has"}});
addHelp("color/RGBToHSL", {use: "To change only the hue, the saturation or the lightness of a color: take them with VecToComps, change one, join them with CompsToVec, and go back with HSLToRGB",
    inputs: [["rgb", "a color, a vec3 or a vec4 from 0 to 1", true]], outputs: [["hsl", "a vec3 from 0 to 1: x is the hue, y the saturation and z the lightness"]]});
addHelp("color/HSLToRGB", {use: "A color from its hue. With a number that changes in x it is a rainbow, and with Random each copy or tile has another hue",
    inputs: [["hsl", "a vec3 from 0 to 1: x is the hue, y the saturation and z the lightness. 0.5 is the lightness with the purest color", true]], outputs: [["rgb", "a vec3"]]});

//*********************************************************************************
// More coordinates
//*********************************************************************************

var CENTER = {center_x: "horizontal position of the center, 0.5 is the middle", center_y: "vertical position of the center, 0.5 is the middle"};

addHelp("coordinates/FrontFacing", {use: "A mask for the two sides of a surface, like a leaf or a cloth. Use `two_sided` in the scene, or the back is not drawn",
    outputs: [["front", "1 in the front and 0 in the back"]]});
addHelp("coordinates/ScreenPosition", {use: "Patterns that stay still in the image while the object moves, like the lines of a screen or a hologram. They do not follow the mesh",
    outputs: [["position", "a vec2, from 0, 0 at the bottom left to 1, 1 at the top right of the image"]]});
addHelp("coordinates/RotateUV", {use: "Turns an image or a pattern. Connect it to its coordinates. With Time multiplied in the angle it spins",
    inputs: [["coordinate", "a vec2. The texture coordinates of the mesh without a link"], ["angle", "in degrees, counterclockwise. Without a link it is the property angle"]],
    outputs: [["coordinate", "a vec2"]], properties: Object.assign({angle: "degrees if nothing is connected"}, CENTER)});
addHelp("coordinates/Twirl", {use: "A whirlpool or a portal: turns an image or a pattern more when it is farther from the center. Connect it to its coordinates",
    inputs: [["coordinate", "a vec2. The texture coordinates of the mesh without a link"], ["angle", "degrees that it turns at a distance of 1. Without a link it is the property angle"]],
    outputs: [["coordinate", "a vec2"]], properties: Object.assign({angle: "degrees if nothing is connected"}, CENTER)});

addHelp("texture/Triplanar", {use: "An image on any mesh without seams or stretched parts, for rocks, walls and terrains. It reads the image three times, so it is slower than TextureSample",
    inputs: [["position", "a vec3 or a vec4. Without a link it is the position in the space of the property"]],
    outputs: [["Texture", "not used, take Color or a channel"], ["Color", "a vec4. With `Normal map` it is the normal, ready for the one of Output"],
        ["R", "red, or the value of a grey image"], ["G", "green"], ["B", "blue"], ["A", "alpha"]],
    properties: {
        name: "the image, one of the editor or one that the person dropped in the node",
        texture_type: "`Color`, or `Normal map` for the images with normals",
        normal_map_type: "not used here",
        color_space: COLOR_SPACE,
        space: "`Object` moves with the mesh. `World` stays still, so the images of several meshes match",
        scale: "how many times the image is repeated in each unit. The meshes measure about 1",
        sharpness: "how fast it goes from one side to the next one: 1 is very soft and 32 is a hard edge",
        is_global: IS_GLOBAL, global_name: GLOBAL_NAME
    }});

//*********************************************************************************
// Post-process
//*********************************************************************************

addHelp("postprocess/ScreenOutput", {
    use: "The image that is seen. Every post-process has exactly one. The colors are linear, and the tone mapping of the scene comes after it, so they can be more than 1",
    inputs: [["color", "the new color of each pixel, a vec3 or a vec4. The image does not change without a link"]],
    properties: {based_on: "whose work it comes from, an address or any text", author: "who made it",
        license: "how others can use it. Only its author can choose it, so leave it as it is if they did not say it"}});
addHelp("postprocess/SceneColor", {use: "The start of almost every post-process. To move, repeat or blur the image, change the coordinates: with several of these nodes, each one a bit further, the pixels around can be compared or mixed",
    inputs: [["UVs", "where to read it, from 0, 0 at the bottom left to 1, 1 at the top right. The same pixel without a link"]],
    outputs: [["color", "a vec4. The light can be more than 1"]]});
addHelp("postprocess/Bloom", {use: "For lamps, screens, fire and magic: anything that seems to give light. Connect it before ToneMapping, that is where the light is more than 1",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the image with the light added"], ["glow", "only the light, a vec3, to change its color before adding it"]],
    properties: {strength: "how much light", radius: "how far it goes, from 0 to 1", threshold: "how bright something has to be to have it. With 1 or more only what shines has it"}});
addHelp("postprocess/Blur", {use: "To hide or soften the image, or to look through a dirty glass. With Mix and a mask only a part of it is blurred. For what is near or far use DepthOfField",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the image blurred"]],
    properties: {size: "in pixels. The biggest ones are drawn in a smaller image, to be fast"}});
addHelp("postprocess/AmbientOcclusion", {use: "To give weight to the objects: the corners and what touches the floor are darker. It is calculated with the distance, so it has to be one of the first effects, before Bloom and ToneMapping",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the image with the shadows"], ["occlusion", "only the shadows, from 0 to 1, to give them a color"]],
    properties: {strength: "how dark it is", radius: "how far it looks for other surfaces, in units. The meshes measure about 1"}});
addHelp("postprocess/DepthOfField", {use: "To look at only one thing, or to make the scene seem small. Connect it before Bloom and ToneMapping",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the image with what is far from that distance blurred"]],
    properties: {distance: "what is seen sharp, from the camera, in units. SceneDistance has the same one", range: "how far from there it takes to be completely blurred", blur: "how big the blur is"}});
addHelp("postprocess/ToneMapping", {use: "To choose what is before it and what is after it. Bloom, DepthOfField and what works with light go before, and changes of color, grain, vignettes and Antialiasing after. With this node the tone mapping of the scene is not used. Use only one",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the colors of the screen, from 0 to 1. They are still linear"]],
    properties: {mode: "how the brightest light is kept inside of the screen. `None` only cuts it", exposure: "multiplies the light before it"}});
addHelp("postprocess/Antialiasing", {use: "To smooth the edges again when a post-process reads the distance, like with AmbientOcclusion, DepthOfField or outlines. It goes the last one, after ToneMapping",
    inputs: [["color", "the image, the one of the scene without a link"]],
    outputs: [["color", "the image with smooth edges"]],
    properties: {mode: "`FXAA` is the fastest and blurs the image a bit. `SMAA` is sharper"}});
addHelp("postprocess/ScreenSize", {use: "For what is measured in pixels: multiply `pixel` by a number and add it to the coordinates to read the pixels around. With `aspect`, circles are round and squares are square in any screen",
    outputs: [["size", "in pixels, a vec2"], ["pixel", "the size of one pixel in texture coordinates, a vec2"], ["aspect", "the width divided by the height"]]});
addHelp("postprocess/SceneDistance", {use: "For fog, for what depends on how far things are, and for outlines: there is an edge where it is very different in the pixels around",
    inputs: [["UVs", "where to read it, as in SceneColor. The same pixel without a link"]],
    outputs: [["distance", "a number"]],
    properties: {mode: "`From camera` is in units, the meshes measure about 1. `Camera 0-1` goes from the nearest to the farthest that the camera sees, and it is very small in most scenes"}});

//*********************************************************************************
// Materials and tools
//*********************************************************************************

addHelp("materials/Material", {use: "A whole graph as a node, like one of the examples, to use it as a layer. Its outputs are the inputs that its Output uses, and its global nodes are more properties here",
    inputs: [["UVs", "another texture coordinates for everything in it. The ones of the mesh without a link"]],
    outputs: [["material", "everything, for `material` of Output or for MaterialMix"]],
    properties: {material: "the graph, one of the examples"}});
addHelp("materials/MaterialMix", {use: "Two materials with a mask, for all their values at the same time",
    inputs: [["A", "what is seen where alpha is 0, from a Material or another MaterialMix", true], ["B", "what is seen where alpha is 1", true], ["alpha", "the mask, a number from 0 to 1. Without a link it is the property alpha"]],
    outputs: [["material", "for `material` of Output"]], properties: {alpha: "the mask if nothing is connected"}});
addHelp("tools/Reroute", {use: "Only to keep a large graph tidy, it changes nothing",
    inputs: [["input", "anything", true]], outputs: [["output", "the same"]]});
