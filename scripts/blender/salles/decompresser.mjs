import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions'; import {dequantize} from '@gltf-transform/functions'; import {MeshoptDecoder} from 'meshoptimizer';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const d=await io.read(process.argv[2]);
d.getRoot().listTextures().forEach(t=>t.dispose());
await d.transform(dequantize());
d.getRoot().listExtensionsUsed().forEach(e=>{ if(/meshopt|quantiz|basisu/i.test(e.extensionName)) e.dispose(); });
await io.write(process.argv[3],d);
