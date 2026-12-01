import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune } from '@gltf-transform/functions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const path = 'static/areas/areas.glb'
const doc = await io.read(path)
const social = doc.getRoot().listScenes()[0].listChildren().find(n => n.getName() === 'social')
const node = social.listChildren().find(n => n.getName() === 'onlyfansPhysicalDynamic')
if(!node) { console.log('already removed'); process.exit(0) }
for(const c of node.listChildren()) c.dispose()
node.dispose()
await doc.transform(prune({ keepLeaves: true, keepExtras: true, keepAttributes: true, keepIndices: true, propertyTypes: [ PropertyType.MESH, PropertyType.PRIMITIVE, PropertyType.ACCESSOR, PropertyType.BUFFER ] }))
await io.write(path, doc)
console.log('removed onlyfansPhysicalDynamic')
