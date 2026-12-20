import { getGame } from './gameInstance.js'
import gsap from 'gsap'
import { clamp, remapClamp } from './utilities/maths.js'
import * as THREE from 'three/webgpu'
import { Inputs } from './Inputs/Inputs.js'
import { storageGet, storageRemove, storageSet } from './utilities/storage.js'

export class Player
{
    static STATE_DEFAULT = 1
    static STATE_LOCKED = 2

    constructor()
    {
        this.game = getGame()
        
        this.state = Player.STATE_DEFAULT
        this.accelerating = 0
        this.steering = 0
        this.boosting = 0
        this.braking = 0
        this.suspensions = ['low', 'low', 'low', 'low']
        this.jumpState = { active: false, timer: 0, cooldown: 0, duration: 0.16 }
        this.wasJumpActionActive = false
        this.honkBounce = { index: -1, timer: 0 }
        this.waterStuckTime = 0
        this.lastWaterHintTime = -Infinity

        const respawn = this.game.respawns.getDefault()

        this.position = respawn.position.clone()
        this.basePosition = this.position.clone()
        this.position2 = new THREE.Vector2(this.position.x, this.position.z)
        this.rotationY = 0

        this.setSounds()
        this.setInputs()
        this.setDistanceDriven()
        this.setUnstuck()
        // this.setBackWheel()
        this.setFlip()
        this.setTimePlayed()

        this.game.physicalVehicle.chassis.physical.initialState.position.x = respawn.position.x
        this.game.physicalVehicle.chassis.physical.initialState.position.y = respawn.position.y
        this.game.physicalVehicle.chassis.physical.initialState.position.z = respawn.position.z
        this.game.physicalVehicle.moveTo(respawn.position, respawn.rotation)

        this.game.ticker.events.on('tick', () =>
        {
            this.updatePrePhysics()
        }, 1)

        this.game.ticker.events.on('tick', () =>
        {
            this.updatePostPhysics()
        }, 6)
    }

    setSounds()
    {
        this.sounds = {}
        this.sounds.suspensions = this.game.audio.register({
            path: 'sounds/vehicle/suspensions/Robotic_Lifeforms_2_-_Air_Source_-_Piston_Studio_Chair_07.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.1,
            onPlay: (item, count) =>
            {
                item.volume = 0.3 + count * 0.08
                item.rate = 0.9 + Math.random() * 0.2
            }
        })
        this.sounds.honk = this.game.audio.register(
        {
            path: 'sounds/vehicle/honk/Car Horn Long 4.mp3',
            autoplay: true,
            loop: true,
            volume: 0.4,
            antiSpam: 0.1,
            onPlaying: (item) =>
            {
                item.volume = this.game.inputs.actions.get('honk').active ? 0.5 : 0
            }
        })
        this.sounds.spring1 = this.game.audio.register({
            path: 'sounds/vehicle/springs/HandleSqueak_BW.60329.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 1,
            onPlay: (item, count) =>
            {
                item.volume = 0.05 + count * 0.02
                item.rate = 1 + Math.random() * 0.1
            }
        })
        this.sounds.spring2 = this.game.audio.register({
            path: 'sounds/vehicle/springs/SpringMetalMovements_1u54Y_01.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.2,
            onPlay: (item, count) =>
            {
                item.volume = 0.05 + count * 0.1
                item.rate = 0.9 + Math.random() * 0.4
            }
        })

        // Rodas no chão
        {
            // Pedrinhas padrão
            this.game.audio.register({
                group: 'wheelsOnFloor',
                path: 'sounds/vehicle/floor/wheels-on-pebbles-road.mp3',
                autoplay: true,
                loop: true,
                volume: 0,
                onPlaying: (item) =>
                {
                    if(this.game.physicalVehicle.isUnderwater)
                    {
                        item.volume = 0
                        return
                    }
                    const defaultElevation = 1.08
                    const inAirEffect = remapClamp(Math.abs(this.game.physicalVehicle.position.y - defaultElevation), 0, 2, 1, 0)
                    const speedEffect = Math.min(1, this.game.physicalVehicle.xzSpeed * 0.1)
                    item.volume = inAirEffect * speedEffect * 0.25
                }
            })

            // Pedrinhas do freio
            this.game.audio.register({
                group: 'wheelsOnFloor',
                path: 'sounds/vehicle/floor/Source Stone Loop Small Rubbing Pebbles On Concrete 02.mp3',
                autoplay: true,
                loop: true,
                volume: 0,
                onPlaying: (item) =>
                {
                    if(this.game.physicalVehicle.isUnderwater)
                    {
                        item.volume = 0
                        return
                    }
                    const directionRatio = (1 - Math.abs(this.game.physicalVehicle.forwardRatio)) * 0.6
                    
                    let brakeEffect = Math.max(directionRatio, this.game.player.braking) * this.game.physicalVehicle.xzSpeed * 0.15 * this.game.physicalVehicle.wheels.inContactCount / 4
                    brakeEffect = clamp(brakeEffect, 0, 1)

                    const volume = brakeEffect * 0.4
                    const delta = volume - item.volume
                    const rate = delta > 0 ? 20 : 5

                    item.volume += delta * (1 - Math.exp(-this.game.ticker.deltaScaled * rate))
                    
                    item.rate = 0.8
                }
            })
        }

        // Motor e velocidade
        {
            // Motor
            this.game.audio.register({
                path: 'sounds/vehicle/engine/muscle car engine loop idle.mp3',
                autoplay: true,
                loop: true,
                volume: 0,
                onPlaying: (item) =>
                {
                    const accelerating = Math.abs(this.game.player.accelerating) * 0.5
                    const boosting = this.game.player.boosting + 1
                    const volume = Math.max(0.05, accelerating * boosting * 0.8)
                    const delta = volume - item.volume
                    const easing = delta > 0 ? 10 : 2.5
                    
                    item.volume += delta * (1 - Math.exp(-this.game.ticker.deltaScaled * easing))

                    const rate = remapClamp(accelerating * boosting, 0, 1, 0.6, 1.1)
                    item.rate += (rate - item.rate) * (1 - Math.exp(-this.game.ticker.deltaScaled * 5))
                }
            })

            // Giro e vento
            this.game.audio.register({
                path: 'sounds/vehicle/spin/41051 Glass stone turning loop 09-full.mp3',
                autoplay: true,
                loop: true,
                volume: 0,
                onPlaying: (item) =>
                {
                    const speedEffect = clamp(this.game.physicalVehicle.xzSpeed * 0.1, 0, 1)
                    const volume = speedEffect * 0.3
                    const delta = volume - item.volume
                    const easing = delta > 0 ? 10 : 2.5
                    
                    item.volume += delta * (1 - Math.exp(-this.game.ticker.deltaScaled * easing))

                    const rate = remapClamp(speedEffect, 0, 1, 1, 2)
                    item.rate += (rate - item.rate) * (1 - Math.exp(-this.game.ticker.deltaScaled * 5))
                }
            })
        }

        // Boost
        this.game.audio.register({
            path: 'sounds/vehicle/energy/Energy_-_force_field_8_loop.mp3',
            autoplay: true,
            loop: true,
            volume: 0,
            onPlaying: (item) =>
            {
                const accelerating = 0.5 + Math.abs(this.game.player.accelerating) * 0.5
                const boosting = this.game.player.boosting
                const volume = accelerating * boosting * 0.3
                const delta = volume - item.volume
                const easing = delta > 0 ? 10 : 1
                
                item.volume += delta * (1 - Math.exp(-this.game.ticker.deltaScaled * easing))

                const rate = 0.95 + Math.abs(this.game.player.accelerating) * 2
                item.rate += (rate - item.rate) * (1 - Math.exp(-this.game.ticker.deltaScaled * 5))
            }
        })
    }

    setInputs()
    {
        this.game.inputs.addActions([
            { name: 'forward',               categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowUp', 'Keyboard.KeyW', 'Gamepad.up', 'Gamepad.r2' ] },
            { name: 'right',                 categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowRight', 'Keyboard.KeyD', 'Gamepad.right' ] },
            { name: 'backward',              categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowDown', 'Keyboard.KeyS', 'Gamepad.down', 'Gamepad.l2' ] },
            { name: 'left',                  categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.ArrowLeft', 'Keyboard.KeyA', 'Gamepad.left' ] },
            { name: 'boost',                 categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.ShiftLeft', 'Keyboard.ShiftRight', 'Gamepad.circle' ] },
            { name: 'brake',                 categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.KeyB', 'Keyboard.KeyC', 'Gamepad.square' ] },
            { name: 'respawn',               categories: [ 'wandering',                       ], keys: [ 'Keyboard.KeyR', 'Gamepad.select' ] },
            { name: 'suspensions',           categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad5', 'Keyboard.Space', 'Gamepad.triangle' ] },
            { name: 'suspensionsFront',      categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad8' ] },
            { name: 'suspensionsBack',       categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad2' ] },
            { name: 'suspensionsRight',      categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad6', 'Gamepad.r1' ] },
            { name: 'suspensionsLeft',       categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad4', 'Gamepad.l1' ] },
            { name: 'suspensionsFrontLeft',  categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad7', 'Keyboard.Digit2' ] },
            { name: 'suspensionsFrontRight', categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad9', 'Keyboard.Digit3' ] },
            { name: 'suspensionsBackRight',  categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad3', 'Keyboard.Digit4' ] },
            { name: 'suspensionsBackLeft',   categories: [ 'wandering', 'racing'              ], keys: [ 'Keyboard.Numpad1', 'Keyboard.Digit1' ] },
            { name: 'interact',              categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.Enter', 'Keyboard.KeyE', 'Keyboard.KeyF', 'Gamepad.cross' ] },
            { name: 'honk',                  categories: [ 'wandering', 'racing', 'cinematic' ], keys: [ 'Keyboard.KeyH', 'Gamepad.l3' ] },
        ])

        // Respawn
        this.game.inputs.events.on('respawn', (action) =>
        {
            if(this.state !== Player.STATE_DEFAULT)
                return

            if(action.active)
            {
                this.respawn()
            }
        })

        // Buzina
        this.game.inputs.events.on('honk', (action) =>
        {
            if(action.active)
                this.honk()
        })

        // Suspensões e pulo
        this.game.inputs.events.on('suspensions', (action) =>
        {
            if(action.active && !this.wasJumpActionActive)
            {
                this.triggerJump()
                if(this.game.inputs.mode === Inputs.MODE_TOUCH)
                    this.game.inputs.nipple.jump()
            }
            this.wasJumpActionActive = action.active
        })

        const hydraulicNames = [
            'suspensionsFront',
            'suspensionsBack',
            'suspensionsRight',
            'suspensionsLeft',
            'suspensionsFrontLeft',
            'suspensionsFrontRight',
            'suspensionsBackRight',
            'suspensionsBackLeft',
        ]
        const onHydraulicChange = (action) =>
        {
            if(this.state !== Player.STATE_DEFAULT || this.game.worldManager?.isUnderwater)
                return

            if(action.active)
            {
                this.sounds.suspensions.play(2)
                this.game.achievements.addProgress('suspensions')
            }
        }
        for(const name of hydraulicNames)
            this.game.inputs.events.on(name, onHydraulicChange)

        // Pulo por toque no nipple
        this.game.inputs.nipple.events.on('tap', () =>
        {
            this.game.inputs.nipple.jump()
            this.triggerJump()
        })

        window.addEventListener('blur', () =>
        {
            this.jumpState.active = false
            this.wasJumpActionActive = false
            this.honkBounce.timer = 0
            this.suspensions.fill('low')
            this.distanceDriven?.flush?.()
            this.timePlayed?.flush?.()
        })

        window.addEventListener('pagehide', () =>
        {
            this.distanceDriven?.flush?.()
            this.timePlayed?.flush?.()
        })
    }

    triggerJump()
    {
        if(this.state !== Player.STATE_DEFAULT || this.game.worldManager?.isUnderwater)
            return

        const pv = this.game.physicalVehicle
        if(pv.upsideDown.active || pv.upward.y < 0.55)
        {
            if(this.jumpState.cooldown <= 0)
            {
                this.jumpState.cooldown = 0.45
                pv.flip.jump()
                this.sounds.suspensions.play(4)
            }
            return
        }

        if(pv.stuck.active)
        {
            if(this.jumpState.cooldown <= 0)
            {
                this.jumpState.active = true
                this.jumpState.timer = 0
                this.jumpState.cooldown = 0.45
                pv.rescueHop()
                this.sounds.suspensions.play(4)
            }
            return
        }

        const groundedRecently = pv.wheels.inContactCount >= 1 || (this.game.ticker.elapsed - pv.lastGroundedTime) <= 0.15
        if(this.jumpState.cooldown <= 0 && groundedRecently)
        {
            this.jumpState.active = true
            this.jumpState.timer = 0
            this.jumpState.cooldown = 0.45
            pv.triggerJumpImpulse()
            this.sounds.suspensions.play(4)
        }
    }

    setDistanceDriven()
    {
        this.distanceDriven = {}

        const localDistanceDriven = storageGet('distanceDriven')
        const parsedDistance = localDistanceDriven !== null ? Number(localDistanceDriven) : 0
        this.distanceDriven.value = Number.isFinite(parsedDistance) && parsedDistance >= 0 ? parsedDistance : 0
        this.distanceDriven.floored = Math.floor(this.distanceDriven.value)
        this.distanceDriven.lastSaved = this.distanceDriven.floored
        this.distanceDriven.flush = () =>
        {
            const floored = Math.floor(this.distanceDriven.value)
            if(floored !== this.distanceDriven.lastSaved)
            {
                storageSet('distanceDriven', floored)
                this.distanceDriven.lastSaved = floored
                this.distanceDriven.floored = floored
            }
        }
        this.distanceDriven.reset = () =>
        {
            storageRemove('distanceDriven')
            this.distanceDriven.value = 0
            this.distanceDriven.floored = 0
            this.distanceDriven.lastSaved = 0
        }
        
    }

    setUnstuck()
    {
        this.unstuck = {}
        this.unstuck.duration = 1.6
        this.unstuck.delay = null

        this.game.physicalVehicle.events.on('rightSideUp', () =>
        {
            // Atraso de reset
            if(this.unstuck.delay)
                this.unstuck.delay.kill()
        })

        const waitAndTest = () =>
        {
            this.unstuck.delay = gsap.delayedCall(this.unstuck.duration, () =>
            {
                this.unstuck.delay = null

                if(this.state !== Player.STATE_DEFAULT)
                    return

                // Ainda de cabeça para baixo => Vira de volta
                if(this.game.physicalVehicle.upsideDown.active)
                {
                    this.game.physicalVehicle.flip.jump()
                    
                    // Som
                    this.sounds.suspensions.play(4)

                    // Conquista
                    if(this.game.physicalVehicle.upsideDown.ratio > 0.75)
                        this.game.achievements.setProgress('upsideDown', 1)

                    // De novo, caso não tenha funcionado
                    waitAndTest()
                }
            })
        }

        this.game.physicalVehicle.events.on('upsideDown', (ratio) =>
        {
            // Atraso de reset
            if(this.unstuck.delay)
                this.unstuck.delay.kill()

            // Wait a moment
            waitAndTest()
        })

        this.game.physicalVehicle.events.on('stuck', () =>
        {
            this.game.inputs.interactiveButtons.addItems(['unstuck'])
        })

        this.game.physicalVehicle.events.on('unstuck', () =>
        {
            this.game.inputs.interactiveButtons.removeItems(['unstuck'])
        })

        this.game.inputs.interactiveButtons.events.on('unstuck', () =>
        {
            this.game.inputs.interactiveButtons.removeItems(['unstuck'])
            this.respawn()
        })
    }

    // setBackWheel()
    // {
    //     let delay = null
    //     let startTime = null

    //     this.game.physicalVehicle.events.on('backWheel', (_active) =>
    //     {
    //         if(_active)
    //         {
    //             startTime = this.game.ticker.elapsed

    //             if(delay)
    //             {
    //                 delay.kill()
    //                 delay = null
    //             }
    //         }
    //         else
    //         {
    //             delay = gsap.delayedCall(0.1, () =>
    //             {
    //                 delay = null

    //                 const duration = this.game.ticker.elapsed - startTime

    //                 if(duration > 5)
    //                     this.game.achievements.setProgress('backWheel', 1)
    //             })
    //         }
    //     })
    // }

    setFlip()
    {
        this.game.physicalVehicle.events.on('flip', (direction) =>
        {
            if(direction > 0)
                this.game.achievements.setProgress('frontFlip', 1)
            else
                this.game.achievements.setProgress('backFlip', 1)
        })
    }

    setTimePlayed()
    {
        const localTimePlayed = storageGet('timePlayed')
        const parsedTime = localTimePlayed !== null ? Number(localTimePlayed) : 0
        this.timePlayed = {}
        this.timePlayed.all = Number.isFinite(parsedTime) && parsedTime >= 0 ? parsedTime : 0
        this.timePlayed.session = 0
        this.timePlayed.achieved = false
        this.timePlayed.lastSaved = Math.floor(this.timePlayed.all)
        this.timePlayed.flush = () =>
        {
            if(!Number.isFinite(this.timePlayed.all))
                return
            const rounded = Math.floor(this.timePlayed.all)
            if(rounded !== this.timePlayed.lastSaved)
            {
                storageSet('timePlayed', rounded)
                this.timePlayed.lastSaved = rounded
            }
        }

        setInterval(() =>
        {
            if(!document.hidden)
                this.timePlayed.flush()
        }, 20000)
    }

    respawn(respawnName = null, callback = null)
    {
        if(this.game.worldManager?.transitioning)
            return

        this.dieDelay?.kill()
        this.dieDelay = null

        const onInterrupt = () =>
        {
            this.isRespawning = false
            this.respawnTimeout?.kill()
            if(this.state === Player.STATE_LOCKED && !this.game.worldManager?.transitioning)
                this.state = Player.STATE_DEFAULT
        }

        if(respawnName && respawnName !== 'circuit')
        {
            const park = this.game.world?.areas?.circuit
            park?.stopActiveGame?.(true)
            park?.hud?.hideResult?.()
        }

        if(this.game.worldManager?.isUnderwater)
        {
            if(respawnName)
            {
                if(typeof callback === 'function')
                    callback()
                this.game.worldManager.exitUnderwater(respawnName)
                return
            }

            this.markRespawning()
            this.game.overlay.show(() =>
            {
                this.isRespawning = false
                if(typeof callback === 'function')
                    callback()

                this.game.physicalVehicle.moveTo(new THREE.Vector3(0, 3.0, 14), Math.PI * 0.5)
                this.game.view.focusPoint.isTracking = true
                this.state = Player.STATE_DEFAULT
                this.game.overlay.hide()
            }, { onInterrupt })
            return
        }

        this.markRespawning()
        this.game.overlay.show(() =>
        {
            this.isRespawning = false
            if(typeof callback === 'function')
                callback()

            // Encontra o respawn
            let respawn = respawnName ? this.game.respawns.getByName(respawnName) : this.game.respawns.getClosest(this.position)

            // Atualiza o veículo físico
            this.game.physicalVehicle.moveTo(
                respawn.position,
                respawn.rotation
            )
            
            this.state = Player.STATE_DEFAULT
            this.game.overlay.hide()
        }, { onInterrupt })
    }

    // Outro overlay pode engolir o callback do respawn: a marca não pode ficar presa
    markRespawning()
    {
        this.isRespawning = true
        this.respawnTimeout?.kill()
        this.respawnTimeout = gsap.delayedCall(6, () => { this.isRespawning = false })
    }

    die()
    {
        if(this.game.worldManager?.transitioning)
            return

        this.state = Player.STATE_LOCKED
        this.dieDelay?.kill()

        const scheduleRespawn = (delay = 2) =>
        {
            this.dieDelay = gsap.delayedCall(delay, () =>
            {
                if(this.game.worldManager?.transitioning)
                {
                    scheduleRespawn(0.5)
                    return
                }
                this.dieDelay = null
                this.respawn(null, () =>
                {
                    this.state = Player.STATE_DEFAULT
                })
            })
        }
        scheduleRespawn(2)
    }

    honk()
    {
        this.honkBounce.index = Math.floor(Math.random() * 4)
        this.honkBounce.timer = 0.15

        // Conquista
        this.game.achievements.addProgress('honk')
    }

    updatePrePhysics()
    {
        const dt = Math.min(0.05, this.game.ticker.delta || 0.016)
        this.jumpState.cooldown = Math.max(0, this.jumpState.cooldown - dt)
        if(this.jumpState.active)
        {
            this.jumpState.timer += dt
            if(this.jumpState.timer >= this.jumpState.duration)
                this.jumpState.active = false
        }
        if(this.honkBounce.timer > 0)
            this.honkBounce.timer = Math.max(0, this.honkBounce.timer - dt)

        if(this.state !== Player.STATE_DEFAULT || this.game.worldManager?.isUnderwater)
        {
            this.jumpState.active = false
            this.wasJumpActionActive = false
            this.suspensions.fill('low')
        }
        else if(this.jumpState.active)
        {
            this.suspensions.fill('high')
        }
        else
        {
            const acts = this.game.inputs.actions
            const activeSuspensions = [
                acts.get('suspensionsFront').active || acts.get('suspensionsRight').active || acts.get('suspensionsFrontRight').active,
                acts.get('suspensionsFront').active || acts.get('suspensionsLeft').active || acts.get('suspensionsFrontLeft').active,
                acts.get('suspensionsBack').active || acts.get('suspensionsRight').active || acts.get('suspensionsBackRight').active,
                acts.get('suspensionsBack').active || acts.get('suspensionsLeft').active || acts.get('suspensionsBackLeft').active,
            ]
            for(let i = 0; i < 4; i++)
                this.suspensions[i] = activeSuspensions[i] ? 'mid' : 'low'
            if(this.honkBounce.timer > 0 && this.honkBounce.index >= 0 && this.suspensions[this.honkBounce.index] === 'low')
                this.suspensions[this.honkBounce.index] = 'mid'
        }

        this.accelerating = 0
        this.steering = 0
        this.boosting = 0
        this.braking = 0

        if(this.state !== Player.STATE_DEFAULT)
            return

        /**
         * Acelerando
         */
        if(this.game.inputs.actions.get('forward').active)
            this.accelerating += this.game.inputs.actions.get('forward').value

        if(this.game.inputs.actions.get('backward').active)
            this.accelerating -= this.game.inputs.actions.get('backward').value

        /**
         * Impulsionando
         */
        if(this.game.inputs.actions.get('boost').active)
            this.boosting = 1

        /**
         * Freando
         */
        if(this.game.inputs.actions.get('brake').active)
        {
            if(!this.game.worldManager?.isUnderwater)
                this.accelerating = 0
            this.braking = 1
        }

        /**
         * Direção
         */
        // Ações esquerda / direita
        if(this.game.inputs.actions.get('right').active)
            this.steering -= 1
        if(this.game.inputs.actions.get('left').active)
            this.steering += 1

        // Joystick do gamepad
        if(this.steering === 0 && this.game.inputs.gamepad.joysticks.left.active)
            this.steering = - this.game.inputs.gamepad.joysticks.left.safeX

        /**
         * Nipple
         */
        if(this.game.inputs.nipple.active && this.game.inputs.nipple.progress > 0)
        {
            if(!this.game.view.focusPoint.isTracking)
            {
                // Wait a few frames in case it a multi-touch
                this.game.ticker.wait(5, () =>
                {
                    if(this.game.inputs.nipple.active)
                        this.game.view.focusPoint.isTracking = true
                })
            }
            this.accelerating = Math.pow(this.game.inputs.nipple.progress, 3)
            // this.boosting = this.game.inputs.nipple.progress > 0.999

            const angleDeltaAbs = Math.abs(this.game.inputs.nipple.smallestAngle)
            const angleDeltaAbsNormalized = angleDeltaAbs / ((Math.PI * 2 - this.game.inputs.nipple.forwardAmplitude) / 2)
            const angleDeltaSign = Math.sign(this.game.inputs.nipple.smallestAngle)
            const steering = - Math.min(angleDeltaAbsNormalized, 1) * angleDeltaSign

            this.steering = steering

            if(!this.game.inputs.nipple.forward)
            {
                this.accelerating *= -1
                this.steering *= -1
            }
        }
    }

    updatePostPhysics()
    {
        // Posição
        this.position.copy(this.game.physicalVehicle.position)
        this.position2 = new THREE.Vector2(this.position.x, this.position.z)
        
        // Visão > Ponto de foco
        this.game.view.focusPoint.trackedPosition.copy(this.position)

        // Visão > Linhas de velocidade
        if(this.boosting && this.accelerating && this.game.physicalVehicle.speed > 15)
            this.game.view.speedLines.strength = 1
        else
            this.game.view.speedLines.strength = 0

        this.game.view.speedLines.worldTarget.copy(this.position)

        // Trilhas > Ponto de foco
        this.game.tracks.focusPoint.set(this.position.x, this.position.z)

        // Entradas do joystick de toque
        this.rotationY = Math.atan2(this.game.physicalVehicle.forward.z, this.game.physicalVehicle.forward.x)
        this.game.inputs.nipple.setCoordinates(this.position.x, this.position.y, this.position.z, this.rotationY)

        // Som
        if(this.game.physicalVehicle.wheels.justTouchedCount > 1)
        {
            this.sounds.spring1.play(this.game.physicalVehicle.wheels.justTouchedCount)
            this.sounds.spring2.play(this.game.physicalVehicle.wheels.justTouchedCount)
        }

        // Tempo jogado
        this.timePlayed.all += this.game.ticker.delta
        this.timePlayed.session += this.game.ticker.delta

        if(!this.timePlayed.achieved && this.timePlayed.session > this.game.dayCycles.duration)
        {
            this.timePlayed.achieved = true
            this.game.achievements.setProgress('fullDay', 1)
        }

        // Conquista do mar, contenção na superfície e dica de preso
        const distanceToCenter = this.position2.length()
        if(distanceToCenter > 120)
            this.game.achievements.setProgress('sea', 1)

        if(!this.game.worldManager?.isUnderwater && this.state === Player.STATE_DEFAULT && !this.isRespawning)
        {
            const dtWater = Math.min(0.05, this.game.ticker.delta || 0.016)
            if(this.position.y < this.game.water.surfaceElevation - 0.15)
            {
                this.waterStuckTime += dtWater
                if(this.waterStuckTime >= 3.0 && this.game.ticker.elapsed - this.lastWaterHintTime > 20)
                {
                    this.lastWaterHintTime = this.game.ticker.elapsed
                    const mode = this.game.inputs.mode
                    const hintKey = mode === Inputs.MODE_TOUCH ? 'water.stuckHint.touch' : (mode === Inputs.MODE_GAMEPAD ? 'water.stuckHint.gamepad' : 'water.stuckHint')
                    this.game.notifications?.show(
                        /* html */`<div class="top"><div class="title">${this.game.i18n.t(hintKey)}</div></div>`,
                        'hint',
                        4,
                        null,
                        'water-stuck-hint'
                    )
                }
            }
            else
            {
                this.waterStuckTime = 0
            }

            if(distanceToCenter > 140)
            {
                this.waterStuckTime = 0
                this.game.notifications?.show(
                    /* html */`<div class="top"><div class="title">${this.game.i18n.t('water.oceanLimit')}</div></div>`,
                    'hint',
                    3.5,
                    null,
                    'ocean-limit'
                )
                this.respawn()
            }
        }
        else
        {
            this.waterStuckTime = 0
        }

        // Conquistas de altura
        if(!this.game.worldManager?.isUnderwater)
        {
            const elevation = Math.floor(this.position.y)
            if(this.game.achievements.groups.get('goHigh') && elevation > this.game.achievements.groups.get('goHigh').progress)
                this.game.achievements.setProgress('goHigh', elevation)
        }

        // // Speed achievement
        // const speedKmPerHour = Math.floor(this.game.physicalVehicle.xzSpeed / 1000 * 3600)

        // if(this.game.achievements.groups.get('speed') && speedKmPerHour > this.game.achievements.groups.get('speed').progress)
        //     this.game.achievements.setProgress('speed', speedKmPerHour)

        // Distância percorrida (agrupa as gravações no localStorage a cada 10m e descarrega em blur/pagehide)
        this.distanceDriven.value += this.game.physicalVehicle.xzSpeed * this.game.ticker.deltaScaled
        const flooredDistanceDriven = Math.floor(this.distanceDriven.value)
        this.distanceDriven.floored = flooredDistanceDriven

        if(flooredDistanceDriven - this.distanceDriven.lastSaved >= 10)
        {
            storageSet('distanceDriven', flooredDistanceDriven)
            this.distanceDriven.lastSaved = flooredDistanceDriven
        }
        
        // Conquista
        const distanceDrivenKm = Math.floor(this.distanceDriven.value / 1000)

        if(this.game.achievements.groups.get('distanceDriven') && distanceDrivenKm > this.game.achievements.groups.get('distanceDriven').progress)
        {
            this.game.achievements.setProgress('distanceDriven', distanceDrivenKm)

        }
    }
}