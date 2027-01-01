import { registerEffectNode } from './effect_node.js';

registerEffectNode("postprocess/ToneMapping", {
    desc: "From the light of the scene to the colors of a screen, from 0 to 1. What is before it works with light, and what is after it with the final colors",
    effect: "tone",
    moment: "ToneMapping",
    properties: {mode:"ACES Filmic", exposure:1},
    options: {mode:{multichoice:["ACES Filmic", "AgX", "Neutral", "Reinhard", "None"]}, exposure:{min:0, max:10, step:0.01}}
});
