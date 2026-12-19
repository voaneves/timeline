import * as THREE from 'three/webgpu'
import { Inputs } from './Inputs/Inputs.js'
import { storageGet, storageSet } from './utilities/storage.js'
import { color, uniform, vec2 } from 'three/tsl'
import { getGame } from './gameInstance.js'
import { Menu } from './Menu.js'
import { Modals } from './Modals.js'
import { Player } from './Player.js'
import { ProjectsArea } from './World/Areas/ProjectsArea.js'
import { TimelineIgnition } from './World/TimelineIgnition.js'
import gsap from 'gsap'

export class Reveal
{
    constructor()
    {
        this.game = getGame()
        
        this.step = -1
        const respawn = this.game.respawns.getDefault()
        this.position = respawn.position.clone()
        this.position2Uniform = uniform(vec2(this.position.x, this.position.z))
        this.distance = uniform(0)
        this.thickness = uniform(0.05)
        this.color = uniform(color('#e88eff'))
        this.intensity = uniform(5.5)
        this.intensityMultiplier = 1
        this.sound = this.game.audio.register({
            path: 'sounds/reveal/reveal-1.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            preload: true
        })

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '📜 Reveal',
                expanded: false,
            })

            this.debugPanel.addBinding(this.distance, 'value', { label: 'distance', min: 0, max: 20, step: 0.01 })
            this.debugPanel.addBinding(this.thickness, 'value', { label: 'thickness', min: 0, max: 1, step: 0.001 })
            // this.game.debug.addThreeColorBinding(this.debugPanel, this.color.value, 'color')
            this.debugPanel.addBinding(this.intensity, 'value', { label: 'intensity', min: 1, max: 20, step: 0.001 })
        }

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 10)
    }

    // Chegada na ilha: o rover da um pulinho e solta confete
    celebrateArrival()
    {
        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            return

        gsap.delayedCall(0.2, () =>
        {
            const { x, z } = this.game.player.position

            if(this.game.world.stuntPark)
                this.game.world.stuntPark.ignoreNextJump = true
            this.game.player.triggerJump()
            // Se o salto nao for detectado, a marca nao pode comer a primeira manobra de verdade
            gsap.delayedCall(2, () =>
            {
                if(this.game.world.stuntPark)
                    this.game.world.stuntPark.ignoreNextJump = false
            })
            this.game.world.confetti?.pop(new THREE.Vector3(x, 0, z))
            gsap.delayedCall(0.25, () => this.game.world.confetti?.pop(new THREE.Vector3(x + 2, 0, z - 2)))
        })
    }

    // O voo da linha do tempo fora da primeira visita: pelo menu ou ao completar os 33 anos.
    // `retries` insiste quando o momento é ruim (menu aberto, respawn, água, minigame)
    replayIgnition({ retries = 0, grace = 0, interactive = false } = {})
    {
        if(this.ignition?.active)
            return

        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
        {
            if(interactive)
            {
                this.game.notifications?.show(
                    `<div class="top"><div class="title">${this.game.i18n.t('ignition.blockedReducedMotion')}</div></div>`,
                    'hint',
                    4,
                    null,
                    'ignitionReducedMotion'
                )
            }
            return
        }

        if(this.game.world.areas?.circuit?.active)
        {
            if(interactive)
            {
                this.game.notifications?.show(
                    `<div class="top"><div class="title">${this.game.i18n.t('ignition.blockedMinigame')}</div></div>`,
                    'hint',
                    4,
                    null,
                    'ignitionMinigame'
                )
            }
            return
        }

        if(this.game.worldManager?.isUnderwater && interactive)
        {
            this.game.worldManager.exitUnderwater(null, () => this.replayIgnition({ retries: 2, grace, interactive: false }))
            return
        }

        const busy = this.game.worldManager?.isUnderwater
            || this.game.worldManager?.transitioning
            || this.game.player.state !== Player.STATE_DEFAULT
            || this.game.player.isRespawning
            || this.game.menu.state !== Menu.CLOSED
            || this.game.modals.state !== Modals.CLOSED
            || this.game.world.areas?.circuit?.active
            || [ ProjectsArea.STATE_OPEN, ProjectsArea.STATE_OPENING ].includes(this.game.world.areas?.projects?.state)

        if(busy)
        {
            if(retries > 0)
                gsap.delayedCall(4, () => this.replayIgnition({ retries: retries - 1, grace, interactive }))
            return
        }

        this.ignition = new TimelineIgnition()
        this.ignition.play(null, { grace })
    }

    showControlsHint()
    {
        if(storageGet('controlsHint'))
            return
        storageSet('controlsHint', 1)

        const mode = this.game.inputs.mode
        const key = mode === Inputs.MODE_TOUCH ? 'hint.touch' : (mode === Inputs.MODE_GAMEPAD ? 'hint.gamepad' : 'hint.keyboard')
        this.game.notifications.show(
            `<div class="top"><div class="title">${this.game.i18n.t('hint.title')}</div></div><div class="bottom"><div class="description">${this.game.i18n.t(key)}</div></div>`,
            'hint',
            6,
            null,
            'controlsHint'
        )
    }

    updateStep(step)
    {
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        const speedMultiplier = location.hash.match(/skip/i) || reducedMotion ? 4 : 1

        // Etapa 0
        if(step === 0)
        {
            // Loader de introdução => Esconde o círculo
            this.game.world.intro.circle.hide(() =>
            {
                // Grade
                this.game.world.grid.show()

                // Revelação
                this.distance.value = 0

                gsap.to(
                    this.distance,
                    {
                        value: 8.5,
                        ease: 'back.out(1.7)',
                        duration: 2 / speedMultiplier,
                        overwrite: true,
                    }
                )

                // View
                this.game.view.zoom.smoothedRatio = 0.6
                this.game.view.zoom.baseRatio = 0.6

                gsap.to(
                    this.game.view.zoom,
                    {
                        baseRatio: 0.3,
                        // smoothedRatio: 0.4,
                        ease: 'power1.inOut',
                        duration: 1.25 / speedMultiplier,
                        overwrite: true,
                    }
                )

                // Loader de introdução => Mostra o rótulo e o botão de som
                this.game.world.intro.setText()
                this.game.world.intro.setSoundButton()
                // O convite "Clique para jogar" e o da tela de carregamento, sobre a cena
                this.game.world.intro.label.visible = false
                this.game.world.intro.soundButton.intersect.active = false

                // Cerejeiras
                if(this.game.world.cherryTrees)
                    this.game.world.cherryTrees.leaves.seeThroughMultiplier = 0.5

                // Clique
                if(location.hash.match(/skip/i))
                {
                    this.updateStep(1)
                }
                else
                {
                    // Próxima função
                    const next = () =>
                    {
                        if(this.introStarted)
                            return
                        this.introStarted = true
                        this.updateStep(1)
                        this.game.inputs.events.off('introStart', inputCallback)
                        this.game.rayCursor.removeIntersect(intersect)
                    }

                    // Callback de input
                    const inputCallback = () =>
                    {
                        next()
                    }

                    // Interseção
                    const position = this.position.clone()
                    position.y = 0
                    
                    // A tela de carregamento vira o ponto de partida: clicar em qualquer ponto da tela "pronto" chama next()
                    this.game.loading?.ready(next)

                    const intersect = this.game.rayCursor.addIntersect({
                        active: true,
                        shape: new THREE.Sphere(position, 3.5),
                        onClick: next,
                        onEnter: () =>
                        {
                            gsap.to(this, { intensityMultiplier: 1.22, duration: 0.2, overwrite: true })
                        },
                        onLeave: () =>
                        {
                            gsap.to(this, { intensityMultiplier: 1, duration: 0.2, overwrite: true })
                        }
                    })
                    
                    // Inputs (para gamepad e teclado)
                    this.game.inputs.addActions([
                        { name: 'introStart', categories: [ 'intro' ], keys: [ 'Gamepad.cross', 'Keyboard.Enter', 'Keyboard.ArrowUp', 'Keyboard.ArrowDown', 'Keyboard.KeyW', 'Keyboard.KeyD' ] },
                    ])

            // { name: 'forward',               categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowUp', 'Keyboard.KeyW', 'Gamepad.up', 'Gamepad.r2' ] },
            // { name: 'right',                 categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowRight', 'Keyboard.KeyD', 'Gamepad.right' ] },
                    this.game.inputs.events.on('introStart', inputCallback)
                }
            })
        }
        else if(step === 1)
        {
            this.game.loading?.hide()

            // Áudio
            this.game.audio.init()
            this.sound.play()

            // Revelação
            gsap.to(
                this.distance,
                {
                    value: 30,
                    ease: 'back.in(1.3)',
                    duration: 2 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.distance.value = 99999
                    }
                }
            )

            // Loader de introdução => Esconde o rótulo
            this.game.world.intro.hideLabel()

            // Na abertura da primeira visita a dica espera o voo terminar
            this.playIgnition = TimelineIgnition.shouldPlay()
            if(!this.playIgnition)
                gsap.delayedCall(2.5 / speedMultiplier, () => this.showControlsHint())

            // Inputs
            this.game.inputs.filters.clear()
            // Com a abertura por vir, mapa e menu só liberam depois dela
            this.game.inputs.filters.add(this.playIgnition ? 'intro' : 'wandering')

            // View
            this.game.view.focusPoint.isTracking = true
            this.game.view.focusPoint.magnet.active = false

            // View
            gsap.to(
                this.game.view.zoom,
                {
                    baseRatio: 0,
                    // smoothedRatio: 0,
                    ease: 'back.in(1.5)',
                    duration: 1.75 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.updateStep(2)
                    }
                }
            )

            // Cerejeiras
            if(this.game.world.cherryTrees)
            {
                gsap.to(
                    this.game.world.cherryTrees.leaves,
                    {
                        seeThroughMultiplier: 1,
                        ease: 'power1.inOut',
                        duration: 2 / speedMultiplier,
                        overwrite: true
                    }
                )
            }
        }
        else if(step === 2)
        {
            this.game.interactivePoints.recover()
            
            this.game.world.step(2)
            this.game.world.grid.destroy()
            this.game.world.intro.destroy()
            this.game.world.intro = null

            this.game.overlay.moveOnTop()

            this.game.server.start()

            this.game.menu.preopen()

            this.game.ticker.events.off('tick', this.update)

            if(this.playIgnition)
            {
                this.ignition = new TimelineIgnition()
                this.ignition.play(() =>
                {
                    this.celebrateArrival()
                    this.showControlsHint()
                })
            }
            else if(!location.hash.match(/skip/i))
                this.celebrateArrival()
        }

        this.step = step
    }

    update()
    {
        this.color.value.copy(this.game.dayCycles.properties.revealColor.value)
        this.intensity.value = this.game.dayCycles.properties.revealIntensity.value * this.intensityMultiplier
    }
}