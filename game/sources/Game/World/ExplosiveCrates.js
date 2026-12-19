import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { getGame } from '../gameInstance.js'
import { InstancedGroup } from '../InstancedGroup.js'

export class ExplosiveCrates
{
    constructor()
    {
        this.game = getGame()

        // Base and references
        const [ base, references ] = InstancedGroup.getBaseAndReferencesFromInstances(this.game.resources.explosiveCratesModel.scene.children)
        this.references = references
        
        // Setup base
        base.castShadow = true
        base.receiveShadow = true

        // Update materials 
        this.game.materials.updateObject(base)

        // Create instanced group
        this.instancedGroup = new InstancedGroup(this.references, base)

        this.items = []
        
        let i = 0
        for(const reference of this.references)
        {
            const crate = {}
            crate.id = i
            crate.exploded = false
            crate.reference = reference.clone()
            crate.object = this.game.objects.add(
                {
                    model: reference,
                },
                {
                    type: 'dynamic',
                    position: reference.position.clone(),
                    rotation: reference.quaternion.clone(),
                    friction: 0.7,
                    mass: 0.02,
                    sleeping: true,
                    colliders: [ { shape: 'cuboid', parameters: [ 0.5, 0.5, 0.5 ], category: 'object' } ],
                    waterGravityMultiplier: - 1,
                    contactThreshold: 0,
                    onCollision: (force, position, other) =>
                    {
                        // Parado no lugar, o caixote encosta no cenário fixo (e afunda nele na
                        // carga): isso não é batida. Fora do lugar, cair no chão detona
                        const at = crate.object.physical.body.translation()
                        if(other?.isFixed() && !crate.disturbed && Math.hypot(at.x - crate.reference.position.x, at.z - crate.reference.position.z) < 1.5)
                            return

                        this.explode(crate)
                    }
                },
            )

            this.items.push(crate)

            i++
        }

        this.setSounds()

        // Tick update
        this.game.ticker.events.on('tick', () =>
        {
            for(const crate of this.items)
            {
                if(!crate.object.physical.body.isSleeping() && crate.object.physical.body.isEnabled())
                    crate.object.visual.object3D.needsUpdate = true
            }
        }, 10)
    }

    setSounds()
    {
        this.sounds = {}

        // Click sound
        this.sounds.triggerClick = this.game.audio.register({
            path: 'sounds/clicks/Source Metal Clicks Delicate Light Sharp Clip Mid 07.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.1,
            positions: new THREE.Vector3(),
            onPlay: (item, coordinates) =>
            {
                item.positions[0].copy(coordinates)
                item.volume = 1
                item.rate = 0.7 + Math.random() * 1.3
            }
        })

        const paths = [
            'sounds/explosions/SmallImpactMediumE PE281202.mp3',
            'sounds/explosions/SmallImpactMediumE PE281203.mp3'
        ]

        this.sounds.explosions = []

        for(const path of paths)
        {
            this.sounds.explosions.push(
                this.game.audio.register({
                    path: path,
                    autoplay: false,
                    loop: false,
                    volume: 0.4,
                    antiSpam: 0.2,
                    positions: new THREE.Vector3(),
                    distanceFade: 25,
                    onPlay: (item, coordinates) =>
                    {
                        item.positions[0].copy(coordinates)
                        item.volume = 1
                        item.rate = 0.9 + Math.random() * 0.3
                    }
                })
            )
        }
    }

    explode(crate)
    {
        if(crate.exploded)
            return

        crate.exploded = true

        this.sounds.triggerClick.play(crate.reference.position)

        gsap.delayedCall(0.4, () =>
        {
            // Sound
            this.sounds.explosions[Math.floor(Math.random() * this.sounds.explosions.length)].play(crate.reference.position)

            // Explode
            const center = crate.object.physical.body.translation()
            this.game.world.fireballs.create(center)

            // Reação em cadeia: quem foi lançado por esta explosão detona também ao cair no lugar
            for(const other of this.items)
            {
                const at = other.object.physical.body.translation()
                if(Math.hypot(at.x - center.x, at.z - center.z) < 5)
                    other.disturbed = true
            }

            // Disable
            this.game.objects.disable(crate.object)
            crate.object.visual.object3D.position.y += 100 // Hide the instance reference
            crate.object.visual.object3D.needsUpdate = true

            // Achievements
            this.game.achievements.setProgress('explosiveCrates', crate.id)
        })
    }

    reset()
    {
        for(const crate of this.items)
        {
            this.game.objects.resetObject(crate.object)
            crate.exploded = false
            crate.disturbed = false

            this.game.ticker.wait(2, () =>
            {
                crate.object.physical.body.setEnabled(true)
            })
        }
        
        this.instancedGroup.needsUpdate = true

        // Disable every other object to prevent explosion trigger
        this.game.objects.list.forEach((object) =>
        {
            // console.log(this.game.objects)
            if(
                object.physical &&
                (object.physical.type === 'dynamic' || object.physical.type === 'kinematicPositionBased') &&
                object.physical.body.isEnabled()
            )
            {
                object.physical.body.setEnabled(false)

                // Wait a second and reactivate
                this.game.ticker.wait(1, () =>
                {
                    object.physical.body.setEnabled(true)

                    // Sleep
                    if(object.physical.initialState.sleeping)
                        object.physical.body.sleep()

                })
            }
        })
    }
}