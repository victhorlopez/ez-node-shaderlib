// What the files of several targets have in common

export function toTemplateLiteral(code)
{
    return "`" + code.replace(/[\\`]|\$\{/g, "\\$&") + "`";
}

export function exportTextures(shader, textures, name)
{
    if(!textures){
        textures = {};
        shader.samplers.forEach(function(sampler){
            textures[sampler.uniform] = {name: sampler.name, cube: sampler.cube};
        });
    }
    return "// Textures of the shader, by uniform. They are not included.\n" +
        "export const " + (name || "textures") + " = " + JSON.stringify(textures, null, 4) + ";\n\n";
}

// How to draw the copies of the mesh, for the files of three.js
export function getInstancesComment(shader, start)
{
    return shader.instances > 1 ? start + "It is made for " + shader.instances + " copies of the mesh: new THREE.InstancedMesh(geometry, material, " +
        shader.instances + ")\n" : "";
}
