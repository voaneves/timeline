import * as THREE from 'three/webgpu'

/**
 * Junta geometrias com os mesmos atributos (todas indexadas ou nenhuma), na mesma ordem de vértices e índices que o
 * `mergeGeometries` do three. Existe para não importar `three/addons/utils/BufferGeometryUtils.js`, que importa o pacote
 * `three` em vez de `three/webgpu` e duplica as classes no bundle. Não suporta morph targets (nenhum chamador usa).
 * Devolve null (com console.error) se as geometrias forem incompatíveis, como o original.
 */
export function mergeGeometries(geometries, useGroups = false)
{
    const first = geometries[0]
    const isIndexed = first.index !== null
    const names = Object.keys(first.attributes)
    const merged = new THREE.BufferGeometry()
    const fail = (i, reason) =>
    {
        console.error(`mergeGeometries failed with geometry at index ${i}: ${reason}`)
        return null
    }

    let groupOffset = 0
    let vertexCount = 0
    let indexCount = 0
    for(let i = 0; i < geometries.length; i++)
    {
        const geometry = geometries[i]
        if(isIndexed !== (geometry.index !== null))
            return fail(i, 'all geometries must be indexed, or none')
        const geometryNames = Object.keys(geometry.attributes)
        if(geometryNames.length !== names.length || !geometryNames.every((name) => name in first.attributes))
            return fail(i, 'all geometries must have the same attributes')
        for(const name of names)
        {
            const a = geometry.attributes[name]
            const b = first.attributes[name]
            if(a.array.constructor !== b.array.constructor || a.itemSize !== b.itemSize || a.normalized !== b.normalized)
                return fail(i, `attribute "${name}" must have the same array type, itemSize and normalized`)
        }
        const count = isIndexed ? geometry.index.count : geometry.attributes.position.count
        if(useGroups)
        {
            merged.addGroup(groupOffset, count, i)
            groupOffset += count
        }
        vertexCount += geometry.attributes.position.count
        indexCount += count
    }

    if(isIndexed)
    {
        const mergedIndex = new Array(indexCount)
        let cursor = 0
        let offset = 0
        for(const geometry of geometries)
        {
            const index = geometry.index
            for(let j = 0; j < index.count; j++)
                mergedIndex[cursor++] = index.getX(j) + offset
            offset += geometry.attributes.position.count
        }
        merged.setIndex(mergedIndex)
    }

    for(const name of names)
    {
        const { itemSize, normalized } = first.attributes[name]
        let length = 0
        for(const geometry of geometries)
            length += geometry.attributes[name].count * itemSize
        const array = new first.attributes[name].array.constructor(length)
        let cursor = 0
        for(const geometry of geometries)
        {
            const attribute = geometry.attributes[name]
            if(attribute.isInterleavedBufferAttribute)
            {
                for(let j = 0; j < attribute.count; j++)
                    for(let c = 0; c < itemSize; c++)
                        array[cursor + j * itemSize + c] = attribute.getComponent(j, c)
            }
            else
                array.set(attribute.array, cursor)
            cursor += attribute.count * itemSize
        }
        merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized))
    }

    return merged
}
