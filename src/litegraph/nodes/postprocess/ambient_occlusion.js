import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/AmbientOcclusion", {
    desc: "Soft shadows in the corners and where things touch. `occlusion` is only the shadow: 1 where there is none, and 0 in the darkest",
    effect: "occlusion",
    moment: "AmbientOcclusion",
    properties: {strength:1, radius:0.25},
    options: {strength:{min:0, max:5, step:0.01}, radius:{min:0.01, max:5, step:0.01}},
    extra_output: {name:"occlusion", type:"float"}
});
