import * as THREE from 'three/webgpu'
import { color } from 'three/tsl'
import { getGame } from '../gameInstance.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'

// Poeira leve atras das rodas traseiras ao frear em velocidade na superficie (1 draw call)
export class BrakeDust
{
    static MAX_PUFFS = 24

    constructor()
    {
        this.game = getGame()

        if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
            return

        this.emitTimer = 0
        this.nextIndex = 0
        this.dummy = new THREE.Object3D()
        this.puffs = Array.from({ length: BrakeDust.MAX_PUFFS }, () => ({
            active: false,
            x: 0,
            y: 0,
            z: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            age: 0,
            life: 0.65,
            baseScale: 0.7,
        }))

        const geometry = new THREE.IcosahedronGeometry(0.28, 0)
        const material = new MeshDefaultMaterial({
            colorNode: color('#e8d7b8'),
            hasWater: false,
            hasLightBounce: false,
            hasDropShadows: false
        })

        this.mesh = new THREE.InstancedMesh(geometry, material, BrakeDust.MAX_PUFFS)
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        this.mesh.castShadow = false
        this.mesh.receiveShadow = false
        this.mesh.frustumCulled = false
        this.mesh.count = 0
        this.game.scene.add(this.mesh)

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 10)
    }

    spawn(x, y, z, vx, vy, vz)
    {
        const puff = this.puffs[this.nextIndex]
        this.nextIndex = (this.nextIndex + 1) % BrakeDust.MAX_PUFFS
        puff.active = true
        puff.x = x
        puff.y = y
        puff.z = z
        puff.vx = vx
        puff.vy = vy
        puff.vz = vz
        puff.age = 0
        puff.life = 0.55 + (this.nextIndex % 3) * 0.08
        puff.baseScale = 0.65 + (this.nextIndex % 4) * 0.14
    }

    update()
    {
        if(this.game.worldManager?.isUnderwater)
        {
            if(this.mesh.count !== 0)
            {
                for(const puff of this.puffs)
                    puff.active = false
                this.mesh.count = 0
            }
            return
        }

        const dt = Math.min(0.05, this.game.ticker.deltaScaled || 0.016)
        const phys = this.game.physicalVehicle
        const handbrake = Boolean(this.game.inputs?.actions.get('brake')?.active)
        const accel = this.game.player?.accelerating ?? 0
        const reverseBraking = Boolean(phys && ((accel < 0 && phys.goingForward) || (accel > 0 && !phys.goingForward)))

        this.emitTimer = Math.max(0, this.emitTimer - dt)
        if(phys && (handbrake || reverseBraking) && phys.wheels.inContactCount > 0 && phys.speed > 3.5 && this.emitTimer <= 0)
        {
            this.emitTimer = 0.05
            const scale = phys.scale ?? (1 / 1.35)
            const rearDist = 1.0 * scale
            const halfTrack = 0.72 * scale
            const baseX = phys.position.x - phys.forward.x * rearDist
            const baseY = Math.max(0.15, phys.position.y - 0.35 * scale)
            const baseZ = phys.position.z - phys.forward.z * rearDist

            for(const side of [ -halfTrack, halfTrack ])
            {
                this.spawn(
                    baseX + phys.sideward.x * side,
                    baseY,
                    baseZ + phys.sideward.z * side,
                    -phys.forward.x * 0.8 + phys.sideward.x * side * 0.4,
                    0.95,
                    -phys.forward.z * 0.8 + phys.sideward.z * side * 0.4
                )
            }
        }

        let visibleCount = 0
        const damping = Math.exp(-2.45 * dt)
        for(const puff of this.puffs)
        {
            if(!puff.active)
                continue

            puff.age += dt
            if(puff.age >= puff.life)
            {
                puff.active = false
                continue
            }

            puff.x += puff.vx * dt
            puff.y += puff.vy * dt
            puff.z += puff.vz * dt
            puff.vy *= damping

            const progress = puff.age / puff.life
            const scale = puff.baseScale * Math.sin(progress * Math.PI) * 1.35
            this.dummy.position.set(puff.x, puff.y, puff.z)
            this.dummy.rotation.set(puff.age * 2, puff.age * 1.5, 0)
            this.dummy.scale.setScalar(Math.max(0.01, scale))
            this.dummy.updateMatrix()
            this.mesh.setMatrixAt(visibleCount++, this.dummy.matrix)
        }

        this.mesh.count = visibleCount
        if(visibleCount > 0)
            this.mesh.instanceMatrix.needsUpdate = true
    }
}
