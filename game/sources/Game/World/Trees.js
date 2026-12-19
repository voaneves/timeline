import * as THREE from 'three/webgpu'
import { getGame } from '../gameInstance.js'
import { Foliage } from './Foliage.js'
import { ViewCulling } from '../utilities/ViewCulling.js'
import { color, uniform } from 'three/tsl'

export class Trees
{
    constructor(name, visual, references, colorA, colorB)
    {
        this.game = getGame()

        // Depuração
        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: `🌳 ${name}`,
                expanded: false,
            })
        }

        this.visual = visual
        this.references = references
        this.colorA = colorA
        this.colorB = colorB

        this.setModelParts()
        this.setBodies()
        this.setLeaves()
        this.setPhysical()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 10)
    }

    setModelParts()
    {
        this.modelParts = {}
        this.modelParts.leaves = []
        this.modelParts.body = null
        
        this.visual.traverse((_child) =>
        {
            if(_child.isMesh)
            {
                if(_child.name.startsWith('treeLeaves'))
                    this.modelParts.leaves.push(_child)
                else if(_child.name.startsWith('treeBody'))
                    this.modelParts.body = _child
            }
        })
    }

    setBodies()
    {
        this.game.materials.updateObject(this.modelParts.body)
        this.bodies = new THREE.InstancedMesh(this.modelParts.body.geometry, this.modelParts.body.material, this.references.length)
        this.bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        this.bodies.castShadow = true
        this.bodies.receiveShadow = true
        this.bodies.frustumCulled = false

        const position = new THREE.Vector3()
        this.bodyMatrices = []
        this.bodyBounds = []

        let i = 0
        for(const treeReference of this.references)
        {
            this.bodies.setMatrixAt(i, treeReference.matrix)
            this.bodyMatrices.push(treeReference.matrix.clone())
            position.setFromMatrixPosition(treeReference.matrix)
            this.bodyBounds.push({ x: position.x, y: position.y + 2.5, z: position.z, radius: 4.5 })
            i++
        }

        this.culling = new ViewCulling(this.game)
        this.game.scene.add(this.bodies)
    }

    cullBodies()
    {
        if(!this.culling.update())
            return

        let n = 0
        const margin = 8 + ViewCulling.MOVE_STEP

        for(let i = 0; i < this.bodyBounds.length; i++)
        {
            const bound = this.bodyBounds[i]
            if(this.culling.isVisible(bound.x, bound.y, bound.z, bound.radius + margin))
                this.bodyMatrices[i].toArray(this.bodies.instanceMatrix.array, n++ * 16)
        }

        this.bodies.count = n
        this.bodies.instanceMatrix.needsUpdate = true
    }

    update()
    {
        if(this.game.worldManager?.isUnderwater)
            return

        this.cullBodies()
    }

    setLeaves()
    {
        const references = []
        
        for(const treeReference of this.references)
        {
            for(const leaves of this.modelParts.leaves)
            {
                const finalMatrix = leaves.matrix.clone().premultiply(treeReference.matrixWorld)
                const reference = new THREE.Object3D()
                reference.applyMatrix4(finalMatrix)

                references.push(reference)
            }
        }

        const leavesColorANode = uniform(color(this.colorA))
        const leavesColorBNode = uniform(color(this.colorB))
        this.leaves = new Foliage(references, leavesColorANode, leavesColorBNode, true)

        // Depuração
        if(this.game.debug.active)
        {
            this.game.debug.addThreeColorBinding(this.debugPanel, leavesColorANode.value, 'leavesColorA')
            this.game.debug.addThreeColorBinding(this.debugPanel, leavesColorBNode.value, 'leavesColorB')
            this.debugPanel.addBinding(this.leaves.material.shadowOffset, 'value', { label: 'shadowOffset', min: 0, max: 2, step: 0.001 })
            this.debugPanel.addBinding(this.leaves.material.threshold, 'value', { label: 'threshold', min: 0, max: 1, step: 0.001 })
            this.debugPanel.addBinding(this.leaves.material.seeThroughEdgeMin, 'value', { label: 'seeThroughEdgeMin', min: 0, max: 1, step: 0.001 })
            this.debugPanel.addBinding(this.leaves.material.seeThroughEdgeMax, 'value', { label: 'seeThroughEdgeMax', min: 0, max: 1, step: 0.001 })
        }
    }

    setPhysical()
    {
        for(const treeReference of this.references)
        {
            this.game.objects.add(
                null,
                {
                    type: 'fixed',
                    position: treeReference.position.add(new THREE.Vector3(0, 2.5, 0)),
                    rotation: treeReference.quaternion,
                    friction: 0.7,
                    sleeping: true,
                    colliders: [ { shape: 'cylinder', parameters: [ 2.5, 0.15 ], category: 'object' } ],
                    onCollision: (force, position) =>
                    {
                        this.game.audio.groups.get('hitDefault').playRandomNext(force, position)
                    }
                }
            )
        }
    }
}