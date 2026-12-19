import { getGame } from '../gameInstance.js'
import { InstancedGroup } from '../InstancedGroup.js'

export class Lanterns
{
    constructor()
    {
        this.game = getGame()

        // Base e referências
        const [ base, references ] = InstancedGroup.getBaseAndReferencesFromInstances(this.game.resources.lanternsModel.scene.children)

        // Configura a base
        for(const child of base.children)
        {
            child.name = child.name.replace(/[0-9]+$/i, '') // Define um nome claro para recuperá-lo depois como instances
            child.castShadow = true
            child.receiveShadow = true
            child.frustumCulled = false
        }

        // Atualiza os materiais 
        this.game.materials.updateObject(base)
        
        // Objetos
        this.objects = []
        for(const reference of references)
        {
            this.objects.push(
                this.game.objects.add(
                    {
                        model: reference,
                        updateMaterials: false,
                        castShadow: false,
                        receiveShadow: false,
                        parent: null,
                    },
                    {
                        type: 'dynamic',
                        position: reference.position,
                        rotation: reference.quaternion,
                        friction: 0.7,
                        mass: 0.1,
                        sleeping: true,
                        colliders: [ { shape: 'cuboid', parameters: [ 0.7 * 0.5, 1 * 0.5, 0.7 * 0.5 ], category: 'object' } ],
                        waterGravityMultiplier: - 1,
                        contactThreshold: 10,
                        onCollision: (force, position) =>
                        {
                            this.game.audio.groups.get('hitMetal').playRandomNext(force, position)
                        }
                    },
                )
            )
        }

        // Grupo instanced
        this.instancedGroup = new InstancedGroup(references, base)

        // Atualização por tick
        this.game.ticker.events.on('tick', () =>
        {
            for(const object of this.objects)
            {
                if(!object.physical.body.isSleeping() && object.physical.body.isEnabled())
                    object.visual.object3D.needsUpdate = true
            }
        }, 10)
    }
}