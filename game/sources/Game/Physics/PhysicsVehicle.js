import * as THREE from 'three/webgpu'
import { getGame } from '../gameInstance.js'
import { Events } from '../Events.js'
import { lerp, smallestAngle } from '../utilities/maths.js'

const clampVal = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export class PhysicsVehicle
{
    // Fator unico para ajustar o tamanho do trator (1 / 1.35 = ~26% menor)
    static SCALE = 1 / 1.35

    constructor()
    {
        this.game = getGame()

        this.events = new Events()

        this.steeringAmplitude = 0.5
        this.engineForceAmplitude = 300
        this.boostMultiplier = 2
        this.topSpeed = 5
        this.topSpeedBoost = 40
        this.brakeAmplitude = 35
        this.idleBrake = 0.06
        this.reverseBrake = 0.4

        this.sideward = new THREE.Vector3(0, 0, 1)
        this.upward = new THREE.Vector3(0, 1, 0)
        this.forward = new THREE.Vector3(1, 0, 0)
        this.position = new THREE.Vector3(0, 4, 0)
        this.quaternion = new THREE.Quaternion()
        this.velocity = new THREE.Vector3()
        this.direction = this.forward.clone()
        this.speed = 0
        this.isUnderwater = false
        this.touchAscend = false
        this.touchDescend = false
        this._newPosition = new THREE.Vector3()
        this._euler = new THREE.Euler()
        this._qTarget = new THREE.Quaternion()
        this._qInv = new THREE.Quaternion()
        // Escala do veiculo em relacao ao modelo original (1 = tamanho antigo).
        // < 1 deixa o trator menor e o mundo relativamente maior (areas menos apertadas).
        this.scale = PhysicsVehicle.SCALE
        this.suspensionsHeights = {
            low: 0.88 * this.scale,
            mid: 1.18 * this.scale,
            high: 1.24 * this.scale
        }
        // Rigidez compensada: deslocamentos menores precisam de k maior para sustentar a mesma massa
        this.suspensionsStiffness = {
            low: 20 / this.scale,
            mid: 30 / this.scale,
            high: 40 / this.scale
        }

        // Depuração
        if(this.game.debug.active)
        {
            this.debugPanel = this.game.physics.debugPanel.addFolder({
                title: 'Vehicle',
                expanded: true,
            })

            this.debugPanel.addBinding(this, 'steeringAmplitude', { min: 0, max: Math.PI * 0.5, step: 0.01 })
            this.debugPanel.addBinding(this, 'engineForceAmplitude', { min: 1, max: 20, step: 1 })
            this.debugPanel.addBinding(this, 'boostMultiplier', { min: 1, max: 5, step: 0.01 })
            this.debugPanel.addBinding(this, 'topSpeed', { min: 0, max: 20, step: 0.1 })
            this.debugPanel.addBinding(this, 'topSpeedBoost', { min: 0, max: 20, step: 0.1 })
            this.debugPanel.addBinding(this, 'brakeAmplitude', { min: 0, max: 200, step: 0.01 })
            this.debugPanel.addBinding(this, 'idleBrake', { min: 0, max: 1, step: 0.001 })
            this.debugPanel.addBinding(this, 'reverseBrake', { min: 0, max: 1, step: 0.001 })

            this.debugPanel.addBinding(this.suspensionsHeights, 'low', { min: 0, max: 2, step: 0.01 })
            this.debugPanel.addBinding(this.suspensionsHeights, 'mid', { min: 0, max: 2, step: 0.01 })
            this.debugPanel.addBinding(this.suspensionsHeights, 'high', { min: 0, max: 2, step: 0.01 })

            this.debugPanel.addBinding(this.suspensionsStiffness, 'low', { min: 0, max: 100, step: 0.1 })
            this.debugPanel.addBinding(this.suspensionsStiffness, 'mid', { min: 0, max: 100, step: 0.1 })
            this.debugPanel.addBinding(this.suspensionsStiffness, 'high', { min: 0, max: 100, step: 0.1 })
        }

        this.setChassis()
        this.controller = this.game.physics.world.createVehicleController(this.chassis.physical.body)
        this.setWheels()
        this.setStop()
        this.setUpsideDown()
        this.setStuck()
        // this.setBackWheel()
        this.setFlip()

        this.game.ticker.events.on('tick', () =>
        {
            this.updatePrePhysics()
        }, 2)
        this.game.ticker.events.on('tick', () =>
        {
            this.updatePostPhysics()
        }, 5)
    }

    setChassis()
    {
        this.chassis = {}
        const s = this.scale
        const object = this.game.objects.add(null, {
            type: 'dynamic',
            position: this.position,
            friction: 0.4,
            rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Euler(0, 1, 0), Math.PI * 0),
            colliders: [
                { shape: 'cuboid', mass: 2.5, parameters: [ 1.3 * s, 0.4 * s, 0.85 * s ], position: { x: 0, y: -0.1 * s, z: 0 }, centerOfMass: { x: 0, y: -0.5 * s, z: 0 } }, // Principal
                { shape: 'cuboid', mass: 0, parameters: [ 0.5 * s, 0.15 * s, 0.65 * s ], position: { x: 0, y: 0.4 * s, z: 0 } }, // Topo
                { shape: 'cuboid', mass: 0, parameters: [ 1.45 * s, 0.36 * s, 0.88 * s ], position: { x: 0.1 * s, y: -0.05 * s, z: 0 }, category: 'bumper' }, // Para-choque
            ],
            canSleep: false,
            waterGravityMultiplier: 0,
            onCollision: (force, position) =>
            {
                this.game.audio.groups.get('hitDefault').playRandomNext(force, position)
            }
        })
        this.chassis.physical = object.physical
        this.chassis.mass = this.chassis.physical.body.mass()
    }

    setWheels()
    {
        // Configuração
        this.wheels = {}
        this.wheels.inContactCount = 0
        this.wheels.justTouchedCount = 0
        this.wheels.items = []
        this.lastGroundedTime = 0

        // Cria as rodas
        for(let i = 0; i < 4; i++)
        {
            const wheel = {}

            wheel.inContact = false
            wheel.contactPoint = null
            wheel.suspensionLength = null
            wheel.suspensionState = 'low'
            wheel.currentRestLength = this.suspensionsHeights.low
            wheel.currentStiffness = this.suspensionsStiffness.low
            wheel.lastTouchTime = this.game.ticker.elapsed

            // Roda padrão com parâmetros aleatórios
            this.controller.addWheel(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), 1, 1)

            // Posição base
            wheel.basePosition = new THREE.Vector3()

            this.wheels.items.push(wheel)
        }

        // Ajustes
        this.wheels.settings = {
            offset: { x: 0.90 * this.scale, y: 0, z: 0.75 * this.scale },
            radius: 0.4 * this.scale,
            directionCs: { x: 0, y: -1, z: 0 },
            axleCs: { x: 0, y: 0, z: 1 },
            frictionSlip: 0.9,
            maxSuspensionForce: 150,
            maxSuspensionTravel: 2 * this.scale,
            sideFrictionStiffness: 3,
            suspensionCompression: 10,
            suspensionRelaxation: 2.7,
            suspensionStiffness: 25,
        }

        this.wheels.updateSettings = () =>
        {
            this.wheels.perimeter = this.wheels.settings.radius * Math.PI * 2

            const wheelsPositions = [
                new THREE.Vector3(  this.wheels.settings.offset.x, this.wheels.settings.offset.y,   this.wheels.settings.offset.z),
                new THREE.Vector3(  this.wheels.settings.offset.x, this.wheels.settings.offset.y, - this.wheels.settings.offset.z),
                new THREE.Vector3(- this.wheels.settings.offset.x, this.wheels.settings.offset.y,   this.wheels.settings.offset.z),
                new THREE.Vector3(- this.wheels.settings.offset.x, this.wheels.settings.offset.y, - this.wheels.settings.offset.z),
            ]
            
            let i = 0
            for(const wheel of this.wheels.items)
            {
                wheel.basePosition.copy(wheelsPositions[i])
                
                this.controller.setWheelDirectionCs(i, this.wheels.settings.directionCs)
                this.controller.setWheelAxleCs(i, this.wheels.settings.axleCs)
                this.controller.setWheelRadius(i, this.wheels.settings.radius)
                this.controller.setWheelChassisConnectionPointCs(i, wheel.basePosition)
                this.controller.setWheelFrictionSlip(i, this.wheels.settings.frictionSlip)
                this.controller.setWheelMaxSuspensionForce(i, this.wheels.settings.maxSuspensionForce)
                this.controller.setWheelMaxSuspensionTravel(i, this.wheels.settings.maxSuspensionTravel)
                this.controller.setWheelSideFrictionStiffness(i, this.wheels.settings.sideFrictionStiffness)
                this.controller.setWheelSuspensionCompression(i, this.wheels.settings.suspensionCompression)
                this.controller.setWheelSuspensionRelaxation(i, this.wheels.settings.suspensionRelaxation)

                i++
            }
        }

        this.wheels.updateSettings()

        // Depuração
        if(this.game.debug.active)
        {
            this.debugPanel.addBlade({ view: 'separator' })
            this.debugPanel.addBinding(this.wheels.settings, 'offset', { min: -1, max: 2, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'radius', { min: 0, max: 1, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'frictionSlip', { min: 0, max: 1, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'maxSuspensionForce', { min: 0, max: 1000, step: 1 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'maxSuspensionTravel', { min: 0, max: 2, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'sideFrictionStiffness', { min: 0, max: 10, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'suspensionCompression', { min: 0, max: 30, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'suspensionRelaxation', { min: 0, max: 10, step: 0.01 }).on('change', this.wheels.updateSettings)
            this.debugPanel.addBinding(this.wheels.settings, 'suspensionStiffness', { min: 0, max: 100, step: 0.1 }).on('change', this.wheels.updateSettings)
        }
    }

    setStop()
    {
        this.stop = {}
        this.stop.active = true
        this.stop.lowThreshold = 0.04
        this.stop.highThreshold = 0.7

        this.stop.test = () =>
        {

            if(this.speed < this.stop.lowThreshold)
            {
                if(!this.stop.active)
                {
                    this.stop.active = true
                    this.events.trigger('stop')
                }
            }
            else if(this.speed > this.stop.highThreshold)
            {
                if(this.stop.active)
                {
                    this.stop.active = false
                    this.events.trigger('start')
                }
            }
        }
    }

    setUpsideDown()
    {
        this.upsideDown = {}
        this.upsideDown.active = false
        this.upsideDown.ratio = 0
        this.upsideDown.threshold = 0.3

        this.upsideDown.test = () =>
        {
            this.upsideDown.ratio = - this.upward.y * 0.5 + 0.5 // dot com (0, -1, 0), sem alocar

            if(this.upsideDown.ratio > this.upsideDown.threshold)
            {
                if(!this.upsideDown.active)
                {
                    this.upsideDown.active = true
                    this.events.trigger('upsideDown', [ this.upsideDown.ratio ])
                }
            }
            else
            {
                if(this.upsideDown.active)
                {
                    this.upsideDown.active = false
                    this.events.trigger('rightSideUp')
                }
            }
        }
    }

    setStuck()
    {
        this.stuck = {}
        this.stuck.durationTest = 1.8
        this.stuck.durationSaved = 0
        // Ring buffer (sem alocação por frame): amostras [distância, dt] da mais antiga (head) à mais nova
        this.stuck.capacity = 512
        this.stuck.traveled = new Float64Array(this.stuck.capacity)
        this.stuck.times = new Float64Array(this.stuck.capacity)
        this.stuck.head = 0
        this.stuck.count = 0
        this.stuck.distance = 0
        this.stuck.distanceThreshold = 0.5
        this.stuck.active = false

        this.stuck.grow = () =>
        {
            const capacity = this.stuck.capacity * 2
            const traveled = new Float64Array(capacity)
            const times = new Float64Array(capacity)
            for(let k = 0; k < this.stuck.count; k++)
            {
                const index = (this.stuck.head + k) % this.stuck.capacity
                traveled[k] = this.stuck.traveled[index]
                times[k] = this.stuck.times[index]
            }
            this.stuck.capacity = capacity
            this.stuck.traveled = traveled
            this.stuck.times = times
            this.stuck.head = 0
        }

        // Mantém só as amostras mais recentes até somar durationTest (a que cruza o limite entra)
        this.stuck.accumulate = (traveled, time) =>
        {
            if(this.stuck.count === this.stuck.capacity)
                this.stuck.grow()

            const tail = (this.stuck.head + this.stuck.count) % this.stuck.capacity
            this.stuck.traveled[tail] = traveled
            this.stuck.times[tail] = time
            this.stuck.count++

            this.stuck.distance = 0
            this.stuck.durationSaved = 0

            for(let k = 0; k < this.stuck.count; k++)
            {
                if(this.stuck.durationSaved >= this.stuck.durationTest)
                {
                    // Descarta as k mais antigas restantes
                    this.stuck.head = (this.stuck.head + this.stuck.count - k) % this.stuck.capacity
                    this.stuck.count = k
                    break
                }

                const index = (this.stuck.head + this.stuck.count - 1 - k) % this.stuck.capacity
                this.stuck.distance += this.stuck.traveled[index]
                this.stuck.durationSaved += this.stuck.times[index]
            }
        }

        this.stuck.test = () =>
        {
            if(this.stuck.durationSaved >= this.stuck.durationTest && this.stuck.distance < this.stuck.distanceThreshold)
            {
                if(!this.stuck.active)
                {
                    this.stuck.active = true
                    this.events.trigger('stuck')
                }
            }
            else
            {
                if(this.stuck.active)
                {
                    this.stuck.active = false
                    this.events.trigger('unstuck')
                }
            }
        }
    }

    // setBackWheel()
    // {
    //     this.backWheel = {}
    //     this.backWheel.active = false
    //     this.backWheel.test = () =>
    //     {
    //         if(
    //             this.zRotation > 1 && this.zRotation < 1.7 &&
    //             this.wheels.items[2].inContact && this.wheels.items[3].inContact
    //         )
    //         {
    //             if(!this.backWheel.active)
    //             {
    //                 this.backWheel.active = true
    //                 this.events.trigger('backWheel', [ this.backWheel.active ])
    //             }
    //         }
    //         else
    //         {
    //             if(this.backWheel.active)
    //             {
    //                 this.backWheel.active = false
    //                 this.events.trigger('backWheel', [ this.backWheel.active ])
    //             }
    //         }
    //     }
    // }

    setFlip()
    {
        this.flip = {}
        this.flip.force = 5
        let inAir = false
        
        let previousXAngle = 0
        let accumulatedXAngle = 0

        let previousZAngle = 0
        let accumulatedZAngle = 0

        this.flip.test = () =>
        {
            // Todas as rodas deixam de tocar
            if(this.wheels.inContactCount === 0)
            {
                // Não estava no ar => Começa
                if(!inAir)
                {
                    inAir = true
                    
                    previousXAngle = this.xRotation
                    accumulatedXAngle = 0
                    
                    previousZAngle = this.zRotation
                    accumulatedZAngle = 0
                }
            }

            // As 4 rodas estão tocando
            if(this.wheels.inContactCount >= 4)
            {
                // Estava no ar => para
                if(inAir)
                {
                    inAir = false

                    if(
                        Math.abs(accumulatedXAngle) < 1 &&
                        Math.abs(accumulatedZAngle) > 5
                    )
                    {
                        this.events.trigger('flip', [ Math.sign(accumulatedZAngle) ])
                    }
                }
            }
            else
            {
                if(inAir)
                {
                    accumulatedXAngle += smallestAngle(previousXAngle, this.xRotation)
                    previousXAngle = this.xRotation

                    accumulatedZAngle += smallestAngle(previousZAngle, this.zRotation)
                    previousZAngle = this.zRotation
                }
            }
        }

        this.flip.jump = () =>
        {
            accumulatedXAngle = 0
            accumulatedZAngle = 0

            const up = new THREE.Vector3(0, 1, 0)
            const sidewardDot = up.dot(this.sideward)
            const forwardDot = up.dot(this.forward)
            const upwardDot = up.dot(this.upward)
            
            const sidewardAbsolute = Math.abs(sidewardDot)
            const forwardAbsolute = Math.abs(forwardDot)
            const upwarddAbsolute = Math.abs(upwardDot)

            const impulse = new THREE.Vector3(0, 1, 0).multiplyScalar(this.flip.force * this.chassis.mass)
            this.chassis.physical.body.applyImpulse(impulse)

            // De cabeça para baixo
            if(upwarddAbsolute > sidewardAbsolute && upwarddAbsolute > forwardAbsolute)
            {
                const torqueX = 0.8 * this.chassis.mass
                const torque = new THREE.Vector3(torqueX, 0, 0)
                torque.applyQuaternion(this.chassis.physical.body.rotation())
                this.chassis.physical.body.applyTorqueImpulse(torque)
            }
            // De lado
            else
            {
                const torqueX = sidewardDot * 0.4 * this.chassis.mass
                const torqueZ = - forwardDot * 0.8 * this.chassis.mass
                const torque = new THREE.Vector3(torqueX, 0, torqueZ)
                torque.applyQuaternion(this.chassis.physical.body.rotation())
                this.chassis.physical.body.applyTorqueImpulse(torque)
            }
        }

        if(this.game.debug.active)
        {
            this.debugPanel.addBinding(this.flip, 'force', { label: 'flipForce', min: 0, max: 10, step: 0.01 })
        }
    }

    moveTo(position, rotation = 0)
    {
        const quaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotation)
        this.chassis.physical.body.setTranslation(position, true)
        this.chassis.physical.body.setRotation(quaternion, true)
        this.chassis.physical.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        this.chassis.physical.body.setAngvel({ x: 0, y: 0, z: 0 }, true)

        this.position.copy(position)
        this.quaternion.copy(quaternion)
        this.sideward.set(0, 0, 1).applyQuaternion(quaternion)
        this.upward.set(0, 1, 0).applyQuaternion(quaternion)
        this.forward.set(1, 0, 0).applyQuaternion(quaternion)
    }

    triggerJumpImpulse()
    {
        const body = this.chassis.physical.body
        const lv = body.linvel()
        if(lv.y < 0)
            body.setLinvel({ x: lv.x, y: 0, z: lv.z }, true)

        body.applyImpulse({
            x: this.upward.x * 0.8 * this.chassis.mass,
            y: 6.2 * this.chassis.mass,
            z: this.upward.z * 0.8 * this.chassis.mass,
        }, true)
    }

    rescueHop()
    {
        const body = this.chassis.physical.body
        const lv = body.linvel()
        if(lv.y < 0)
            body.setLinvel({ x: lv.x, y: 0, z: lv.z }, true)

        body.applyImpulse({
            x: -this.forward.x * 1.5 * this.chassis.mass,
            y: 5.5 * this.chassis.mass,
            z: -this.forward.z * 1.5 * this.chassis.mass,
        }, true)
    }

    updatePrePhysics()
    {
        if(this.isUnderwater)
        {
            const dt = Math.min(0.05, this.game.ticker.delta || (1 / 60))
            const body = this.chassis.physical.body
            const lv = body.linvel()
            const av = body.angvel()
            const uw = this.game.world?.underwaterWorld

            const accel = this.game.player.accelerating
            const steer = this.game.player.steering
            const boost = this.game.player.boosting
            const ascend = this.game.inputs.actions.get('suspensions').active || this.touchAscend
            const descend = this.game.inputs.actions.get('brake').active || this.touchDescend

            const horizLen = Math.hypot(this.forward.x, this.forward.z) || 1
            const nx = this.forward.x / horizLen
            const nz = this.forward.z / horizLen

            const turboBonus = uw?.turboTimer > 0 ? 7.5 : 0
            const maxHoriz = (accel >= 0 ? (boost ? 22 : 13) : 7.5) + turboBonus
            const hasAccel = Math.abs(accel) > 0.05
            const targetVx = hasAccel ? nx * accel * maxHoriz : 0
            const targetVz = hasAccel ? nz * accel * maxHoriz : 0

            const seabedY = uw?.sampleSeabedHeightAt?.(this.position.x, this.position.z) ?? 0
            const maxCeilY = 10.5
            const minFloorY = Math.min(seabedY + 1.25, maxCeilY - 1.5)

            const updraft = uw?.sampleUpdraftAt?.(this.position.x, this.position.y, this.position.z) ?? 0
            let targetVy = updraft
            if(ascend && !descend && this.position.y < maxCeilY)
                targetVy += 5.5 * clampVal((maxCeilY - this.position.y) / 1.5, 0.15, 1)
            else if(descend && !ascend && this.position.y > minFloorY)
                targetVy -= 5.5 * clampVal((this.position.y - minFloorY) / 1.2, 0.15, 1)

            if(this.position.y < minFloorY && !descend)
                targetVy = Math.max(targetVy, Math.min(3.5, (minFloorY - this.position.y) * 4.0))
            if(this.position.y > maxCeilY)
                targetVy = Math.min(targetVy, -2.5)

            const blendH = 1 - Math.exp(-dt * 4.5)
            const blendV = 1 - Math.exp(-dt * 5.0)
            let nextVx = lerp(lv.x, targetVx, blendH)
            let nextVz = lerp(lv.z, targetVz, blendH)
            let nextVy = lerp(lv.y, targetVy, blendV)

            if(!hasAccel && Math.hypot(nextVx, nextVz) < 0.015)
            {
                nextVx = 0
                nextVz = 0
            }
            if(!ascend && !descend && updraft === 0 && Math.abs(nextVy) < 0.015 && this.position.y >= minFloorY - 0.02 && this.position.y <= maxCeilY + 0.02)
                nextVy = 0

            // Contencao radial na borda do canyon submarino (nunca sobe na parede r > 72m)
            const pos = body.translation()
            let px = pos.x
            let py = clampVal(pos.y, minFloorY - 0.35, maxCeilY + 0.25)
            let pz = pos.z
            let posAdjusted = py !== pos.y

            const r = Math.hypot(px, pz)
            if(r > 71.5)
            {
                const rx = px / r
                const rz = pz / r
                const outDot = nextVx * rx + nextVz * rz
                if(outDot > 0)
                {
                    nextVx -= rx * outDot
                    nextVz -= rz * outDot
                }
                nextVx -= rx * 2.2
                nextVz -= rz * 2.2
                if(r > 72.0)
                {
                    px = rx * 72.0
                    pz = rz * 72.0
                    posAdjusted = true
                    uw?.onHullBump?.(this.position)
                }
            }

            // Deflexao solida contra barreiras subaquaticas (arcos, corais, naufragio, chaminés, cristais, habitat)
            if(uw?.resolveObstacleCollisions)
            {
                const vel = { x: nextVx, y: nextVy, z: nextVz }
                const resPos = { x: px, y: py, z: pz }
                if(uw.resolveObstacleCollisions(resPos, vel, 1.55 * this.scale))
                {
                    px = resPos.x
                    py = clampVal(resPos.y, minFloorY - 0.35, maxCeilY + 0.25)
                    pz = resPos.z
                    nextVx = vel.x
                    nextVz = vel.z
                    posAdjusted = true
                    uw.onHullBump(this.position)
                }
            }

            if(posAdjusted)
                body.setTranslation({ x: px, y: py, z: pz }, true)

            body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true)

            const targetYawVel = steer * 1.85
            const yaw = Math.atan2(-nz, nx)
            const pitch = clampVal(nextVy * 0.03, -0.18, 0.18)
            const roll = clampVal(-steer * 0.12, -0.15, 0.15)
            const qTarget = this._qTarget.setFromEuler(this._euler.set(roll, yaw, pitch, 'YXZ'))
            const qErr = qTarget.multiply(this._qInv.copy(this.quaternion).invert())
            if(qErr.w < 0)
            {
                qErr.x = -qErr.x
                qErr.y = -qErr.y
                qErr.z = -qErr.z
                qErr.w = -qErr.w
            }

            const sinHalf = Math.hypot(qErr.x, qErr.y, qErr.z)
            let corrX = 0
            let corrZ = 0
            if(sinHalf > 1e-4)
            {
                const angle = 2 * Math.atan2(sinHalf, qErr.w)
                corrX = (qErr.x / sinHalf) * angle * 8.0
                corrZ = (qErr.z / sinHalf) * angle * 8.0
            }

            let nextYawVel = lerp(av.y, targetYawVel, 1 - Math.exp(-dt * 9.0))
            if(Math.abs(steer) < 0.01 && Math.abs(nextYawVel) < 0.01)
                nextYawVel = 0

            body.setAngvel({
                x: clampVal(corrX, -4, 4),
                y: nextYawVel,
                z: clampVal(corrZ, -4, 4)
            }, true)

            return
        }

        // Força do motor
        const topSpeed = lerp(this.topSpeed, this.topSpeedBoost, this.game.player.boosting)
        const overflowSpeed = Math.max(0, this.speed - topSpeed)
        let engineForce = (this.game.player.accelerating * (1 + this.game.player.boosting * this.boostMultiplier)) * this.engineForceAmplitude / (1 + overflowSpeed) * this.game.ticker.deltaScaled

        // Freio
        let brake = this.game.player.braking

        if(!this.game.player.braking && Math.abs(this.game.player.accelerating) < 0.1)
            brake = this.idleBrake
    
        if(
            this.speed > 0.5 &&
            (
                (this.game.player.accelerating > 0 && !this.goingForward) ||
                (this.game.player.accelerating < 0 && this.goingForward)
            )
        )
        {
            brake = this.reverseBrake
            engineForce = 0
        }

        brake *= this.brakeAmplitude * this.game.ticker.deltaScaled

        // Direção
        const steer = this.game.player.steering * this.steeringAmplitude

        // Atualiza as rodas
        this.controller.setWheelSteering(0, steer)
        this.controller.setWheelSteering(1, steer)

        const dtSusp = Math.min(0.05, this.game.ticker.deltaScaled || 0.016)

        for(let i = 0; i < 4; i++)
        {
            const wheel = this.wheels.items[i]
            const state = this.game.player.suspensions[i]
            const targetRest = this.suspensionsHeights[state]
            const targetStiff = this.suspensionsStiffness[state]
            const rate = targetRest > wheel.currentRestLength ? 24 : 10
            const blend = 1 - Math.exp(-dtSusp * rate)
            wheel.currentRestLength += (targetRest - wheel.currentRestLength) * blend
            wheel.currentStiffness += (targetStiff - wheel.currentStiffness) * blend

            this.controller.setWheelBrake(i, brake)
            this.controller.setWheelEngineForce(i, engineForce)
            this.controller.setWheelSuspensionRestLength(i, wheel.currentRestLength)
            this.controller.setWheelSuspensionStiffness(i, wheel.currentStiffness)

            // Escorregada no gelo
            const groundObject = this.controller.wheelGroundObject(i)

            if(groundObject && this.game.world.waterSurface)
            {
                const onIce = groundObject.parent() === this.game.world.waterSurface.ice.physical.body
                const iceFriction = lerp(this.wheels.settings.frictionSlip, 0.04, this.game.world.waterSurface.iceRatio.value)

                this.controller.setWheelFrictionSlip(i, onIce ? iceFriction : this.wheels.settings.frictionSlip)
            }
        }

        // Atualiza o controlador
        const delta = this.game.quality.level === 1 ? 1/60 : Math.min(1/60, this.game.ticker.deltaAverage)
        this.controller.updateVehicle(delta)
    }

    setUnderwaterMode(active)
    {
        this.isUnderwater = !!active
        const body = this.chassis.physical.body
        this.chassis.physical.linearDamping = this.isUnderwater ? 2.4 : 0.1
        this.chassis.physical.angularDamping = this.isUnderwater ? 5.0 : 0.1
        body.setGravityScale(this.isUnderwater ? 0.0 : 1.0, true)
        body.setLinearDamping(this.chassis.physical.linearDamping)
        body.setAngularDamping(this.chassis.physical.angularDamping)
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        this.topSpeedBoost = this.isUnderwater ? 24 : 40
    }

    updatePostPhysics()
    {
        // Medidas diversas
        const newPosition = this._newPosition.copy(this.chassis.physical.body.translation())
        this.velocity.copy(newPosition).sub(this.position)
        if(this.velocity.lengthSq() > 1e-10)
            this.direction.copy(this.velocity).normalize()
        this.position.copy(newPosition)
        this.quaternion.copy(this.chassis.physical.body.rotation())
        this.sideward.set(0, 0, 1).applyQuaternion(this.quaternion)
        this.upward.set(0, 1, 0).applyQuaternion(this.quaternion)
        this.forward.set(1, 0, 0).applyQuaternion(this.quaternion)
        // this.speed = this.controller.currentVehicleSpeed()
        const invDt = this.game.ticker.deltaScaled > 1e-5 ? 1 / this.game.ticker.deltaScaled : 0
        this.speed = this.velocity.length() * invDt
        this.xzSpeed = Math.hypot(this.velocity.x, this.velocity.z) * invDt
        this.forwardRatio = this.direction.dot(this.forward)
        this.goingForward = this.forwardRatio > 0.5
        this.forwardSpeed = this.speed * this.forwardRatio

        this.xRotation = this._euler.setFromQuaternion(this.quaternion, 'XYZ').x
        this.yRotation = this._euler.setFromQuaternion(this.quaternion, 'YXZ').y
        this.zRotation = this._euler.setFromQuaternion(this.quaternion, 'ZYX').z

        if(this.isUnderwater)
        {
            this.wheels.inContactCount = 0
            this.wheels.justTouchedCount = 0
            this.stop.test()
            return
        }

        if(Math.abs(this.game.player.accelerating) > 0.5)
            this.stuck.accumulate(this.velocity.length(), this.game.ticker.deltaScaled)

        let inContactCount = 0
        for(let i = 0; i < 4; i++)
        {
            const wheel = this.wheels.items[i]

            const inContact = this.controller.wheelIsInContact(i)

            if(inContact && !wheel.inContact)
            {
                wheel.lastTouchTime = this.game.ticker.elapsed
            }

            wheel.inContact = inContact
            wheel.contactPoint = this.controller.wheelContactPoint(i)
            wheel.suspensionLength = this.controller.wheelSuspensionLength(i)

            if(wheel.inContact)
                inContactCount++
        }

        let justTouchedCount = 0
        if(inContactCount > this.wheels.inContactCount)
        {
            for(const wheel of this.wheels.items)
            {
                if(wheel.lastTouchTime > this.game.ticker.elapsed - 0.2)
                    justTouchedCount++
            }
        }

        this.wheels.inContactCount = inContactCount
        this.wheels.justTouchedCount = justTouchedCount
        if(inContactCount >= 1)
            this.lastGroundedTime = this.game.ticker.elapsed

        this.stop.test()
        this.upsideDown.test()
        this.stuck.test()
        // this.backWheel.test()
        this.flip.test()
    }

    activate()
    {
        this.chassis.physical.body.setLinvel({ x: 0, y: 0, z: 0 })
        this.chassis.physical.body.setAngvel({ x: 0, y: 0, z: 0 })
        this.chassis.physical.body.setEnabled(true)
    }

    deactivate()
    {
        this.chassis.physical.body.setEnabled(false)
    }
}