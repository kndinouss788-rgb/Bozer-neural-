export const MAX_GLB_BYTES = 150 * 1024 * 1024;
export async function decodeGlbFile(file, loader, maxBytes = MAX_GLB_BYTES) {
 if (!file || typeof file.name !== 'string' || !file.name.toLowerCase().endsWith('.glb')) throw new Error('Choisis un fichier .glb autonome.');
 if (!Number.isFinite(file.size) || file.size <= 0 || file.size > maxBytes) throw new Error('Taille GLB invalide ou supérieure à la limite autorisée.');
 const buffer = await file.arrayBuffer();
 if (!(buffer instanceof ArrayBuffer) || buffer.byteLength === 0 || buffer.byteLength > maxBytes) throw new Error('Contenu GLB vide ou trop volumineux.');
 const gltf = await new Promise((resolve,reject)=>loader.parse(buffer,'',resolve,error=>reject(error instanceof Error?error:new Error('Décodage GLB impossible.'))));
 if (!gltf || !(gltf.scene || gltf.scenes?.[0])) throw new Error('Aucune scène 3D dans ce fichier.');
 return {buffer,gltf};
}
