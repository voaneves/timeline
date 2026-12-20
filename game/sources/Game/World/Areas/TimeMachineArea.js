import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../InteractivePoints.js'
import { Area } from './Area.js'
import { Fn, texture, uv, vec2, vec4 } from 'three/tsl'
import gsap from 'gsap'

export class TimeMachineArea extends Area
{
    constructor(model)
    {
        super(model)

        this.setInteractivePoint()
        this.setReturnPoint()
        this.setTV()
        this.setAchievement()
    }

    setInteractivePoint()
    {
        this.interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('interactivePoint')[0].position,
            () => this.game.i18n.t('prompt.timeMachine'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                window.open('https://github.com/voaneves/timeline', '_blank', 'noopener,noreferrer')
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )
    }

    // Fecha o ciclo da estrada-anel: 2026 ("agora") leva de volta a 1994, no Início. O ponto principal
    // continua abrindo o repositório no GitHub (decisão registrada em docs/05-Mapas.md).
    setReturnPoint()
    {
        const position = this.references.items.get('interactivePoint')[0].position.clone()
        position.x -= 3.2
        position.z += 2.4
        this.returnPoint = this.game.interactivePoints.create(
            position,
            () => this.game.i18n.t('prompt.timeMachineBack'),
            InteractivePoints.ALIGN_LEFT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.game.player.respawn('landing', () =>
                {
                    this.game.view.focusPoint.isTracking = true
                })
            },
            () => this.game.inputs.interactiveButtons.addItems(['interact']),
            () => this.game.inputs.interactiveButtons.removeItems(['interact']),
            () => this.game.inputs.interactiveButtons.removeItems(['interact'])
        )
    }

    setTV()
    {
        let canCollide = true
        let collideIndex = 0

        const screenTextures = [
            this.game.resources.timeMachineScreenFolioTexture,
            this.game.resources.timeMachineScreenMGSTexture,
        ]

        const alertSound = this.game.audio.register({
            path: 'sounds/tv/alert.mp3',
            autoplay: false,
            loop: false,
            volume: 0.3,
            preload: true
        })
    

        const tv = this.references.items.get('tv')[0]
        tv.userData.object.physical.onCollision = (force, position) =>
        {
            if(canCollide)
            {
                canCollide = false
                collideIndex++
                material.outputNode = screenOutputNode()
                material.needsUpdate = true

                const clickSound = this.game.audio.groups.get('click')
                if(clickSound)
                    clickSound.play(true)

                if(collideIndex === 1)
                    alertSound.play()

                gsap.delayedCall(1, () =>
                {
                    canCollide = true
                })
            }
        }

        const screenMesh = this.references.items.get('screen')[0]

        const material = new THREE.MeshBasicNodeMaterial()
        const screenOutputNode = Fn(() =>
        {
            // Both formats load with flipY = false (KTX2 cannot flip), so the mesh UVs map the image as stored.
            const baseUv = uv()
            
            const textureColor = texture(screenTextures[collideIndex % screenTextures.length], baseUv)

            const stripes = texture(
                this.game.noises.perlin,
                vec2(
                    baseUv.y.add(this.game.ticker.elapsedScaledUniform.mul(0.1)),
                    0
                )
            ).r.smoothstep(0, 1)

            return vec4(textureColor.rgb.mul(stripes.mul(collideIndex % screenTextures.length === 0 ? 1 : 3).add(1)), 1)
        })
        material.outputNode = screenOutputNode()

        screenMesh.material = material
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'timeMachine')
        })
    }
}