import { getGame } from '../gameInstance.js'
import { InstancedGroup } from '../InstancedGroup.js'

export class Fences
{
    constructor()
    {
        this.game = getGame()

        // Base e referências
        const [ base, references ] = InstancedGroup.getBaseAndReferencesFromInstances(this.game.resources.fencesModel.scene.children)
        base.castShadow = true
        base.receiveShadow = true
        base.frustumCulled = true

        // Descrições > Para extrair colliders
        const descriptions = this.game.objects.getFromModel(base, {}, {})
        
        // Atualiza materiais 
        this.game.materials.updateObject(base)

        // Configuração da base
        for(const child of base.children)
            child.name = child.name.replace(/[0-9]+$/i, '') // Set clear name to retrieve it later as instances

        // Objetos
        this.objects = []
        for(const reference of references)
        {
            this.objects.push(this.game.objects.add(
                {
                    model: reference,
                    updateMaterials: false,
                    parent: null,
                },
                {
                    type: 'dynamic',
                    position: reference.position,
                    rotation: reference.quaternion,
                    friction: 0.7,
                    mass: 0.1,
                    sleeping: true,
                    colliders: descriptions[1].colliders,
                    waterGravityMultiplier: - 1,
                    contactThreshold: 10,
                    onCollision: (force, position) =>
                    {
                        // this.game.audio.groups.get('hitMetal').playRandomNext(force, position)
                    }
                },
            ))
        }

        // Grupo instanciado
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