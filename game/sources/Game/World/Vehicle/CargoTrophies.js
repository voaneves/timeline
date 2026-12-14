import * as THREE from 'three/webgpu'
import { color, Fn, vec4 } from 'three/tsl'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import { storageGetJson, storageSet } from '../../utilities/storage.js'
import { PARK_TROPHIES_KEY } from '../../utilities/trophies.js'

// Trofeus do Passion Park carregados na carroceria; desbloqueio persistido em localStorage
export class CargoTrophies
{
    constructor(visualVehicle)
    {
        this.game = visualVehicle.game

        this.group = new THREE.Group()
        visualVehicle.parts.chassis.add(this.group)
        const group = this.group

        const goldMat = new MeshDefaultMaterial({ colorNode: color('#f5c542'), hasWater: false, hasLightBounce: false })
        const greenMat = new MeshDefaultMaterial({ colorNode: color('#2d8a4e'), hasWater: false, hasLightBounce: false })
        const cyanMat = new THREE.MeshBasicNodeMaterial()
        cyanMat.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#38bdf8').mul(1.7)), 1))()
        const darkMat = new MeshDefaultMaterial({ colorNode: color('#1e293b'), hasWater: false, hasLightBounce: false })
        const cedarMat = new MeshDefaultMaterial({ colorNode: color('#c67c3b'), hasWater: false, hasLightBounce: false })
        const silverMat = new MeshDefaultMaterial({ colorNode: color('#cbd5e1'), hasWater: false, hasLightBounce: false })
        const redMat = new MeshDefaultMaterial({ colorNode: color('#dc2626'), hasWater: false, hasLightBounce: false })

        const items = new Map()

        // 1. Agro: mini fardo dourado + broto verde
        {
            const m = new THREE.Group()
            const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12), goldMat)
            roll.rotation.z = Math.PI * 0.5
            m.add(roll)
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), greenMat)
            leaf.position.y = 0.18
            m.add(leaf)
            m.position.set(-0.72, 0.22, -0.30)
            m.visible = false
            group.add(m)
            items.set('agro', m)
        }

        // 2. Tech: mini rack servidor brilhante
        {
            const m = new THREE.Group()
            const rack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.22), darkMat)
            m.add(rack)
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.14), cyanMat)
            led.position.y = 0.08
            m.add(led)
            m.position.set(-1.16, 0.25, -0.30)
            m.visible = false
            group.add(m)
            items.set('tech', m)
        }

        // 3. Negocios: mini grafico 3D dourado
        {
            const m = new THREE.Group()
            for(let b = 0; b < 3; b++)
            {
                const h = 0.12 + b * 0.09
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), b === 2 ? goldMat : cyanMat)
                bar.position.set(0, h * 0.5 - 0.1, -0.10 + b * 0.10)
                m.add(bar)
            }
            m.position.set(-0.72, 0.22, 0.30)
            m.visible = false
            group.add(m)
            items.set('business', m)
        }

        // 4. Musica: mini violao apoiado perto da cabine
        {
            const m = new THREE.Group()
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 12), cedarMat)
            body.rotation.x = Math.PI * 0.5
            m.add(body)
            const neck = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.30, 0.03), darkMat)
            neck.position.y = 0.22
            m.add(neck)
            m.rotation.set(-0.45, Math.PI * 0.5, 0)
            m.position.set(-0.62, 0.28, 0.0)
            m.visible = false
            group.add(m)
            items.set('music', m)
        }

        // 5. Musculacao: mini barra olimpica com anilhas vermelhas
        {
            const m = new THREE.Group()
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), silverMat)
            bar.rotation.x = Math.PI * 0.5
            m.add(bar)
            for(const pz of [ -0.16, 0.16 ])
            {
                const p = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.04, 12), redMat)
                p.rotation.x = Math.PI * 0.5
                p.position.z = pz
                m.add(p)
            }
            m.position.set(-1.16, 0.19, 0.30)
            m.visible = false
            group.add(m)
            items.set('gym', m)
        }

        const unlocked = new Set()
        const saved = storageGetJson(PARK_TROPHIES_KEY, [])
        if(Array.isArray(saved))
        {
            for(const id of saved)
            {
                if(items.has(id))
                {
                    unlocked.add(id)
                    items.get(id).visible = true
                }
            }
        }

        this.items = items
        this.unlocked = unlocked
    }

    unlock(id)
    {
        const mesh = this.items.get(id)
        if(!mesh)
            return false
        const isNew = !this.unlocked.has(id)
        this.unlocked.add(id)
        mesh.visible = true
        storageSet(PARK_TROPHIES_KEY, JSON.stringify([ ...this.unlocked ]))
        return isNew
    }
}
