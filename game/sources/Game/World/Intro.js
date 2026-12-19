import * as THREE from 'three/webgpu'
import { getGame } from '../gameInstance.js'
import { float, Fn, max, mix, sin, step, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Inputs } from '../Inputs/Inputs.js'

export class Intro
{
    constructor()
    {
        this.game = getGame()
        this.destroyed = false

        const respawn = this.game.respawns.getDefault()
        this.center = respawn.position.clone()

        this.setCircle()
        this.setLabel()

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 8)
    }

    setLabel()
    {
        this.label = new THREE.Group()
        this.label.position.copy(this.center)
        this.label.rotation.reorder('YXZ')
        
        if(this.game.viewport.ratio < 0.85)
        {
            this.label.position.x += 0.35
            this.label.position.z -= 2.2
            this.label.position.y = 3.6
            this.label.rotation.y = 0.25
        }
        else if(this.game.quality.level === 0)
        {
            this.label.position.x += 3.5
            this.label.position.z -= 1
            this.label.position.y = 3.3
            
            this.label.rotation.y = 0.4
        }
        else
        {
            this.label.position.x += 2.3
            this.label.position.z -= 1.8
            this.label.position.y = 3.3

            this.label.rotation.y = 0.4
            this.label.rotation.x = -0.4
        }
        
        this.label.scale.setScalar(0.01)
        this.game.scene.add(this.label)
    }

    setCircle()
    {
        this.circle = {}
        
        // Loader em forma de linha do tempo (marca Timeline): a trilha se desenha com o progresso,
        // os 4 marcos acendem ao serem alcançados e o ponto "agora" (vermelho) pulsa ao completar.
        const W = 7.4, H = 0.8
        this.circle.progress = 0
        this.circle.smoothedProgress = uniform(0)
        const progress = this.circle.smoothedProgress

        const geometry = new THREE.PlaneGeometry(W, H)
        const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })
        material.outputNode = Fn(() =>
        {
            const p = uv().mul(vec2(W, H))
            const x0 = float(0.45), x1 = float(W - 0.95), y = float(H * 0.5)
            const head = mix(x0, x1, progress)

            const onTrack = step(p.y.sub(y).abs(), 0.04).mul(step(x0, p.x)).mul(step(p.x, x1))
            let mask = onTrack
            let lit = onTrack.mul(step(p.x, head))

            for(const f of [ 0, 0.3, 0.6, 0.9 ])
            {
                const inside = step(p.sub(vec2(mix(x0, x1, f), y)).length(), 0.12)
                mask = max(mask, inside)
                lit = max(lit, inside.mul(step(f, progress)))
            }

            const nowInside = step(p.sub(vec2(x1.add(0.5), y)).length(), 0.17)
            const done = step(0.98, progress)
            nowInside.lessThan(0.5).and(mask.lessThan(0.5)).discard()

            const base = this.game.reveal.color.mul(this.game.reveal.intensity)
            const trackColor = mix(base.mul(0.16), base, lit)
            const pulse = sin(time.mul(5)).mul(0.5).add(0.5)
            const nowColor = mix(vec3(0.35, 0.02, 0.02), vec3(0.84, 0, 0).mul(pulse.mul(1.2).add(1)), done)

            return vec4(mix(trackColor, nowColor, nowInside), 1)
        })()

        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.copy(this.center)
        mesh.position.y = 0.002
        mesh.visible = false // o progresso agora vive na tela de carregamento (Loading.js); o mesh só cronometra o hide()

        // Deitado no chão e alinhado à direita da tela (eixo X da câmera projetado no plano XZ)
        const camera = this.game.view.camera
        camera.updateMatrixWorld()
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
        mesh.rotation.set(- Math.PI * 0.5, Math.atan2(- right.z, right.x), 0, 'YXZ')
        
        this.game.scene.add(mesh)

        this.circle.mesh = mesh

        // Esconde
        this.circle.hide = (callback = null) =>
        {
            const dummy = { scale: 1 }
            const speedMultiplier = this.game.debug.active ? 4 : 1
            gsap.to(
                dummy,
                {
                    scale: 0,
                    duration: 1.5 / speedMultiplier,
                    // ease: 'back.in(1.7)',
                    ease: 'power4.in',
                    overwrite: true,
                    onUpdate: () =>
                    {
                        mesh.scale.setScalar(dummy.scale)
                    },
                    onComplete: () =>
                    {
                        if(typeof callback === 'function')
                            callback()

                        mesh.removeFromParent()
                    }
                }
            )
        }
    }

    setText()
    {
        this.text = {}

        // Geometria
        const scale = 1.3
        const geometry = new THREE.PlaneGeometry(2 * scale, 1 * scale)

        // Textura
        this.text.textures = new Map()
        this.text.updateTexture = async () =>
        {
            // Define o nome
            let name = 'mouseKeyboard'
            
            if(this.game.inputs.mode === Inputs.MODE_GAMEPAD)
            {
                if(this.game.inputs.gamepad.type === 'xbox')
                {
                    name = 'gamepadXbox'
                }
                else
                {
                    name = 'gamepadPlaystation'
                }
            }
            else if(this.game.inputs.mode === Inputs.MODE_TOUCH)
            {
                name = 'touch'
            }

            // Carrega, define e salva a textura
            let cachedTexture = this.text.textures.get(name)
            if(!cachedTexture)
            {
                const compressed = !!import.meta.env.VITE_COMPRESSED
                const loader = this.game.resourcesLoader.getLoader(compressed ? 'textureKtx' : 'texture')
                
                const resourcePath = `intro/${name}Label.${compressed ? 'ktx' : 'png'}`
                loader.load(
                    resourcePath,
                    (loadedTexture) =>
                    {
                        if(this.destroyed)
                        {
                            loadedTexture.dispose()
                            return
                        }

                        if(!compressed)
                        {
                            loadedTexture.flipY = false
                            loadedTexture.minFilter = THREE.LinearFilter
                            loadedTexture.generateMipmaps = false
                        }

                        this.text.textures.set(name, loadedTexture)

                        // Atualiza o material e a malha
                        material.outputNode = Fn(() =>
                        {
                            texture(loadedTexture, vec2(uv().x, uv().y.oneMinus())).r.lessThan(0.5).discard()
                            return vec4(1)
                        })()
                        material.needsUpdate = true
                        mesh.visible = true
                    }
                )
            }
            else
            {
                // Atualiza o material e a malha
                material.outputNode = Fn(() =>
                {
                    texture(cachedTexture, vec2(uv().x, uv().y.oneMinus())).r.lessThan(0.5).discard()
                    return vec4(1)
                })()
                material.needsUpdate = true
            }

        }

        this.text.updateTexture()

        // Material
        const material = new THREE.MeshBasicNodeMaterial({
            transparent: true
        })

        this.game.inputs.gamepad.events.on('typeChange', this.text.updateTexture)
        this.game.inputs.events.on('modeChange', this.text.updateTexture)

        const mesh = new THREE.Mesh(geometry, material)
        mesh.visible = false

        this.label.add(mesh)

        this.text.mesh = mesh
    }

    setSoundButton()
    {
        this.soundButton = {}

        // Textura
        const texture = this.game.resources.soundTexture
        
        if(this.game.audio.mute.active)
            texture.offset.x = 0.5

        // Geometria
        const scale = 0.5
        const geometry = new THREE.PlaneGeometry(50 / 38 * scale, 1 * scale)

        // Material
        const intensity = uniform(1)
        const material = new THREE.MeshBasicNodeMaterial({
            alphaTest: 0.5,
            alphaMap: texture,
            transparent: true,
            outputNode: vec4(vec3(1).mul(intensity), 1)
        })

        // Malha
        const mesh = new THREE.Mesh(geometry, material)
        mesh.position.x = 0.38
        mesh.position.y = - 1
        this.label.add(mesh)

        // Interseção
        const position = this.label.position.clone()
        position.x += 0.38
        position.y += - 1

        this.soundButton.intersect = this.game.rayCursor.addIntersect({
            active: true,
            shape: new THREE.Sphere(position, 0.5),
            onClick: () =>
            {
                this.game.audio.mute.toggle()
            },
            onEnter: () =>
            {
                gsap.to(intensity, { value: 1.5, duration: 0.3, overwrite: true })
            },
            onLeave: () =>
            {
                gsap.to(intensity, { value: 1, duration: 0.3, overwrite: true })
            }
        })

        this.soundButton.onMuteChange = (active) =>
        {
            texture.offset.x = active ? 0.5 : 0
        }
        this.game.audio.events.on('muteChange', this.soundButton.onMuteChange)

        this.soundButton.mesh = mesh
    }

    showLabel()
    {
        const dummy = { scale: 0 }
        const speedMultiplier = this.game.debug.active ? 4 : 1
        gsap.to(
            dummy,
            {
                scale: 1,
                duration: 2 / speedMultiplier,
                delay: 1 / speedMultiplier,
                ease: 'elastic.out(0.5)',
                overwrite: true,
                onUpdate: () =>
                {
                    this.label.scale.setScalar(dummy.scale)
                }
            }
        )
    }

    hideLabel()
    {
        const speedMultiplier = this.game.debug.active ? 4 : 1
        const dummy = { scale: 1 }
        gsap.to(
            dummy,
            {
                scale: 0,
                duration: 0.3 / speedMultiplier,
                ease: 'power2.in',
                overwrite: true,
                onUpdate: () =>
                {
                    this.label.scale.setScalar(dummy.scale)
                },
                onComplete: () =>
                {
                    this.text.mesh.removeFromParent()
                    this.soundButton.mesh.removeFromParent()
                    this.game.rayCursor.removeIntersect(this.soundButton.intersect)
                }
            }
        )
    }

    updateProgress(progress)
    {
        this.circle.progress = progress
    }

    update()
    {
        this.circle.smoothedProgress.value += (this.circle.progress - this.circle.smoothedProgress.value) * this.game.ticker.delta * 10
    }

    destroy()
    {
        this.destroyed = true
        this.label.removeFromParent()

        // Geometrias
        this.circle.mesh.geometry.dispose()
        this.soundButton.mesh.geometry.dispose()
        this.text.mesh.geometry.dispose()

        // Materiais
        this.circle.mesh.material.dispose()
        this.soundButton.mesh.material.dispose()
        this.text.mesh.material.dispose()

        // Texturas
        this.game.resources.soundTexture.dispose()

        this.text.textures.forEach((value, key) =>
        {
            value.dispose()
        })
        
        // Eventos
        this.game.ticker.events.off('tick', this.update)
        this.game.inputs.gamepad.events.off('typeChange', this.text.updateTexture)
        this.game.inputs.events.off('modeChange', this.text.updateTexture)
        if(this.soundButton?.onMuteChange)
            this.game.audio.events.off('muteChange', this.soundButton.onMuteChange)
    }
}