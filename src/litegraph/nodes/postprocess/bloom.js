import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/Bloom", {
    desc: "Light around what is very bright. `glow` is only that light",
    effect: "bloom",
    moment: "Bloom",
    properties: {strength:0.5, radius:0.5, threshold:0.8},
    options: {strength:{min:0, max:5, step:0.01}, radius:{min:0, max:1, step:0.01}, threshold:{min:0, max:10, step:0.01}},
    extra_output: {name:"glow", type:"vec3"}
});
