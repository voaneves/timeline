import * as THREE from 'three/webgpu'
import { color, Fn, uv, vec4 } from 'three/tsl'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'

// Kit do modo submarino: pecas, helices, bolhas, olhos e troca de visibilidade do veiculo
export class SubmarineKit
{
    constructor(visualVehicle)
    {
        this.visualVehicle = visualVehicle
        this.game = visualVehicle.game

        this.active = false
        this.group = new THREE.Group()
        this.propellers = []
        this.bubbles = []
        this.eyes = null
        this.savedVisibility = new Map()
        this.savedAntennaVisible = true

        this.group.visible = false
        this.visualVehicle.parts.chassis.add(this.group)

        const hullMat = new MeshDefaultMaterial({ colorNode: color('#f6be2c'), hasWater: false, hasLightBounce: false })
        const keelMat = new MeshDefaultMaterial({ colorNode: color('#163a5f'), hasWater: false, hasLightBounce: false })
        const podMat = new MeshDefaultMaterial({ colorNode: color('#2a4365'), hasWater: false, hasLightBounce: false })
        const trimMat = new MeshDefaultMaterial({ colorNode: color('#20b2aa'), hasWater: false, hasLightBounce: false })
        const ivoryMat = new MeshDefaultMaterial({ colorNode: color('#f4f9ff'), hasWater: false, hasLightBounce: false })
        const brassMat = new MeshDefaultMaterial({ colorNode: color('#f5c542'), hasWater: false, hasLightBounce: false })
        const bladeMat = new THREE.MeshBasicNodeMaterial()
        bladeMat.colorNode = color('#34cfc4').mul(1.25)
        const portGlowMat = new THREE.MeshBasicNodeMaterial()
        portGlowMat.colorNode = color('#7ef2ff').mul(1.45)

        const addSolid = (mesh) =>
        {
            mesh.castShadow = true
            mesh.receiveShadow = true
            this.group.add(mesh)
            return mesh
        }

        // Casco principal pressurizado amarelo (pesquisa oceanica)
        const mainHull = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 2.25, 20), hullMat))
        mainHull.rotation.z = Math.PI * 0.5
        mainHull.position.set(0.05, 0.10, 0)

        const bowCap = addSolid(new THREE.Mesh(new THREE.SphereGeometry(0.68, 20, 14), hullMat))
        bowCap.position.set(1.15, 0.10, 0)
        bowCap.scale.set(0.75, 1.0, 1.0)

        const sternCone = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.68, 0.92, 20), hullMat))
        sternCone.rotation.z = Math.PI * 0.5
        sternCone.position.set(-1.53, 0.10, 0)

        // Quilha inferior azul-marinho e faixas hidrodinamicas turquesa
        const keel = addSolid(new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.34, 0.84), keelMat))
        keel.position.set(-0.02, -0.44, 0)

        const bowKeel = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.62), keelMat))
        bowKeel.position.set(1.25, -0.38, 0)
        bowKeel.rotation.z = 0.25

        for(const sz of [ -0.71, 0.71 ])
        {
            const stripe = addSolid(new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.10, 0.08), trimMat))
            stripe.position.set(0.05, 0.04, sz)

            // Escotilhas laterais iluminadas (3 por lado)
            for(const px of [ -0.58, 0.02, 0.62 ])
            {
                const frame = addSolid(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 16), brassMat))
                frame.position.set(px, 0.22, sz)
                const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 14), portGlowMat)
                glass.rotation.x = Math.PI * 0.5
                glass.position.set(px, 0.22, sz)
                this.group.add(glass)
            }
        }

        // Cupula frontal panoramica ciano + anel de latao
        const domeMat = new THREE.MeshLambertNodeMaterial({ transparent: true, opacity: 0.44 })
        domeMat.colorNode = color('#8beeff')
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), domeMat)
        dome.rotation.z = -Math.PI * 0.5
        dome.position.set(1.32, 0.10, 0)
        dome.scale.set(1.0, 1.08, 1.0)
        this.group.add(dome)

        const bowCollar = addSolid(new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.055, 8, 24), brassMat))
        bowCollar.rotation.y = Math.PI * 0.5
        bowCollar.position.set(1.30, 0.10, 0)

        // Olhos LED amigaveis dentro da cupula frontal do submarino
        const eyeMat = new THREE.MeshBasicNodeMaterial()
        eyeMat.colorNode = color('#a8f8ff').mul(1.85)
        const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), eyeMat)
        leftEye.position.set(1.62, 0.19, -0.22)
        const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), eyeMat)
        rightEye.position.set(1.62, 0.19, 0.22)
        const smile = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.22), eyeMat)
        smile.position.set(1.62, 0.06, 0)
        this.group.add(leftEye, rightEye, smile)
        this.eyes = { leftEye, rightEye, smile }

        // Aneis estruturais de latao no casco e hidroplanos frontais
        for(const rx of [ -0.52, 0.56 ])
        {
            const hullRib = addSolid(new THREE.Mesh(new THREE.TorusGeometry(0.695, 0.032, 8, 24), brassMat))
            hullRib.rotation.y = Math.PI * 0.5
            hullRib.position.set(rx, 0.10, 0)
        }
        const bowPlanes = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 1.62), trimMat))
        bowPlanes.position.set(0.86, 0.02, 0)

        // Torre de comando hidrodinamica (sail arredondado + colarinho + lemes + periscopio)
        const sailCollar = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.08, 14), brassMat))
        sailCollar.scale.set(1.78, 1, 0.75)
        sailCollar.position.set(0.10, 0.78, 0)

        const sail = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.54, 14), hullMat))
        sail.scale.set(1.75, 1, 0.72)
        sail.position.set(0.10, 0.94, 0)

        const sailFairing = addSolid(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), hullMat))
        sailFairing.scale.set(1.75, 0.42, 0.72)
        sailFairing.position.set(0.10, 1.20, 0)

        const hatchRing = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.08, 14), ivoryMat))
        hatchRing.position.set(0.02, 1.28, 0)

        const divePlanes = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 1.38), trimMat))
        divePlanes.position.set(0.16, 0.96, 0)

        const periscopeMast = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.36, 10), brassMat))
        periscopeMast.position.set(0.26, 1.40, 0)
        const periscopeHead = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.09), brassMat))
        periscopeHead.position.set(0.33, 1.56, 0)
        const periscopeLens = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.07), portGlowMat)
        periscopeLens.position.set(0.43, 1.56, 0)
        this.group.add(periscopeLens)

        // Estabilizadores cruciformes de popa e helice central de latao (4 pas)
        const rudderTop = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.07), keelMat))
        rudderTop.position.set(-1.72, 0.42, 0)
        const rudderBottom = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.40, 0.07), keelMat))
        rudderBottom.position.set(-1.72, -0.26, 0)
        const sternPlanes = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.07, 1.18), trimMat))
        sternPlanes.position.set(-1.72, 0.10, 0)

        const tailHub = new THREE.Group()
        tailHub.position.set(-2.06, 0.10, 0)
        const tailSpinner = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.10, 0.18, 10), brassMat))
        tailSpinner.rotation.z = Math.PI * 0.5
        tailHub.add(tailSpinner)
        for(let k = 0; k < 4; k++)
        {
            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.32, 0.08), brassMat)
            blade.rotation.x = (k / 4) * Math.PI * 2
            blade.castShadow = true
            tailHub.add(blade)
        }
        this.group.add(tailHub)
        this.propellers.push(tailHub)

        // Turbinas hidro laterais com helices giratorias (3 pas ciano)
        for(const sz of [ -0.94, 0.94 ])
        {
            const pylon = addSolid(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.10, 0.36), keelMat))
            pylon.position.set(-1.05, 0.02, sz * 0.74)

            const pod = addSolid(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.64, 12), podMat))
            pod.rotation.z = Math.PI * 0.5
            pod.position.set(-1.12, 0.02, sz)

            const nozzle = addSolid(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 14), trimMat))
            nozzle.rotation.y = Math.PI * 0.5
            nozzle.position.set(-0.82, 0.02, sz)

            const hub = new THREE.Group()
            hub.position.set(-1.47, 0.02, sz)
            for(let k = 0; k < 3; k++)
            {
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.06), bladeMat)
                blade.rotation.x = (k / 3) * Math.PI * 2
                hub.add(blade)
            }
            this.group.add(hub)
            this.propellers.push(hub)
        }

        // Farol submarino frontal volumetrico
        const beamMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        })
        beamMat.outputNode = Fn(() =>
        {
            const fade = uv().y.smoothstep(0.0, 0.85).oneMinus()
            return vec4(color('#8beeff').mul(1.2), fade.mul(0.18))
        })()
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 0.20, 6.8, 16, 1, true), beamMat)
        beam.rotation.z = -Math.PI * 0.5
        beam.position.set(5.05, 0.08, 0)
        this.group.add(beam)

        // Rastro de bolhas atras das turbinas laterais e helice central
        const bubbleGeo = new THREE.SphereGeometry(0.085, 7, 6)
        const bubbleMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.72 })
        bubbleMat.colorNode = color('#a8f4ff')
        const bubbleAnchors = [
            { x: -1.56, y: 0.02, z: -0.94 },
            { x: -1.56, y: 0.02, z: 0.94 },
            { x: -2.14, y: 0.10, z: 0.0 }
        ]
        for(let i = 0; i < 21; i++)
        {
            const b = new THREE.Mesh(bubbleGeo, bubbleMat)
            const anchor = bubbleAnchors[i % bubbleAnchors.length]
            this.group.add(b)
            this.bubbles.push({
                mesh: b,
                phase: i / 21,
                baseX: anchor.x,
                baseY: anchor.y,
                baseZ: anchor.z + (Math.random() - 0.5) * 0.14,
                driftY: (Math.random() - 0.25) * 0.45,
                driftZ: (Math.random() - 0.5) * 0.28,
            })
        }
    }

    setMode(active)
    {
        const visualVehicle = this.visualVehicle
        const next = !!active
        if(this.active === next)
            return

        this.active = next
        this.group.visible = next

        if(next)
        {
            this.savedVisibility.clear()
            for(const child of visualVehicle.parts.chassis.children)
            {
                if(
                    child === this.group ||
                    child === visualVehicle.boostTrails?.leftReference ||
                    child === visualVehicle.boostTrails?.rightReference
                )
                    continue

                this.savedVisibility.set(child, child.visible)
                child.visible = false
            }

            if(visualVehicle.antenna?.head)
            {
                this.savedAntennaVisible = visualVehicle.antenna.head.visible
                visualVehicle.antenna.head.visible = false
            }
        }
        else
        {
            for(const [ child, prevVisible ] of this.savedVisibility.entries())
            {
                child.visible = prevVisible
            }
            this.savedVisibility.clear()

            if(visualVehicle.parts.blinkerLeft)
                visualVehicle.parts.blinkerLeft.visible = false
            if(visualVehicle.parts.blinkerRight)
                visualVehicle.parts.blinkerRight.visible = false
            if(visualVehicle.parts.stopLights)
                visualVehicle.parts.stopLights.visible = false
            if(visualVehicle.parts.backLights)
                visualVehicle.parts.backLights.visible = false

            if(visualVehicle.antenna?.head)
                visualVehicle.antenna.head.visible = this.savedAntennaVisible
        }
    }

    update(physicalVehicle)
    {
        const dtSafe = Math.max(0.001, this.game.ticker.deltaScaled)
        const speedMag = Math.hypot(physicalVehicle.velocity.x, physicalVehicle.velocity.y, physicalVehicle.velocity.z) / dtSafe
        const motion = Math.min(1, speedMag / 4.5)
        const spin = (1.2 + speedMag * 1.4) * this.game.ticker.deltaScaled * 2.4
        for(const prop of this.propellers)
            prop.rotation.x += spin

        const t = this.game.ticker.elapsedScaled
        const wakeLen = 0.65 + motion * (1.2 + Math.min(2.2, speedMag * 0.1))
        const wakeScale = 0.35 + motion * 0.65
        for(const b of this.bubbles)
        {
            const p = (t * (0.45 + motion * 0.75) + b.phase) % 1
            b.mesh.position.set(
                b.baseX - p * wakeLen,
                b.baseY + p * (0.45 + b.driftY),
                b.baseZ + Math.sin(t * 6 + b.phase * 10) * 0.06 + p * b.driftZ
            )
            const s = Math.sin(p * Math.PI) * (0.65 + (b.phase % 0.4)) * wakeScale
            b.mesh.scale.setScalar(Math.max(0.01, s))
        }

        if(this.eyes)
        {
            const blink = (t % 4.2) > 4.08 ? 0.12 : (this.game.player.boosting ? 1.25 : 1.0)
            this.eyes.leftEye.scale.y = blink
            this.eyes.rightEye.scale.y = blink
            this.eyes.smile.scale.z = this.game.player.boosting ? 1.25 : 1.0
        }
}
}
