import * as THREE from 'three/webgpu'
import { abs, atan, attribute, cos, float, Fn, positionLocal, sin, time, vec3 } from 'three/tsl'
import { Game } from '../Game.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'

// Vida ambiente em terra: poucas borboletas rondando as areas, em um draw call e animadas na GPU
export class Butterflies
{
    static AREAS = [ 'landing', 'career', 'social', 'lab', 'projects' ]
    static PER_AREA = 7
    static COLORS = [ '#ffd166', '#ff8fab', '#8beeff', '#ffffff' ]

    constructor()
    {
        this.game = Game.getInstance()

        if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
            return

        this.setMesh()
    }

    setMesh()
    {
        const homes = []
        const colors = []
        const seeds = []
        const color = new THREE.Color()

        for(const name of Butterflies.AREAS)
        {
            const respawn = this.game.respawns.getByName(name)
            if(!respawn)
                continue

            for(let i = 0; i < Butterflies.PER_AREA; i++)
            {
                const angle = (i / Butterflies.PER_AREA) * Math.PI * 2
                const radius = 3 + (i % 3) * 2

                homes.push(respawn.position.x + Math.cos(angle) * radius, 0, respawn.position.z + Math.sin(angle) * radius)
                color.set(Butterflies.COLORS[(seeds.length + i) % Butterflies.COLORS.length])
                colors.push(color.r, color.g, color.b)
                seeds.push(seeds.length * 2.399)
            }
        }

        // Duas asas triangulares a partir do corpo, olhando para +Z
        const geometry = new THREE.InstancedBufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute([
            0, 0, 0.07, -0.16, 0, 0.1, -0.11, 0, -0.1,
            0, 0, 0.07, 0.11, 0, -0.1, 0.16, 0, 0.1,
        ], 3))
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([ 0, 1, 0 ]).flat(), 3))
        geometry.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(homes), 3))
        geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3))
        geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1))
        geometry.scale(1.5, 1, 1.5)
        geometry.instanceCount = seeds.length

        const material = new MeshDefaultMaterial({
            colorNode: attribute('aColor', 'vec3'),
            hasWater: false,
            hasLightBounce: false,
            hasDropShadows: false
        })
        material.side = THREE.DoubleSide

        material.positionNode = Fn(() =>
        {
            const home = attribute('aHome', 'vec3')
            const seed = attribute('aSeed', 'float')
            const t = time.mul(0.35).add(seed)

            // Rumo = direcao do voo (derivada do trajeto)
            const yaw = atan(cos(t), cos(t.mul(0.7)).mul(-0.7))

            // Bater de asas: as pontas sobem e descem
            const flap = sin(time.mul(16).add(seed)).mul(abs(positionLocal.x)).mul(0.9)
            const x = positionLocal.x
            const z = positionLocal.z
            const wing = vec3(
                x.mul(cos(yaw)).add(z.mul(sin(yaw))),
                flap,
                z.mul(cos(yaw)).sub(x.mul(sin(yaw)))
            )

            const path = vec3(
                sin(t).mul(1.6),
                float(1.1).add(sin(t.mul(3.1)).mul(0.35)).add(sin(time.mul(5).add(seed)).mul(0.05)),
                sin(t.mul(0.7)).mul(-1.6)
            )

            return home.add(path).add(wing)
        })()

        this.mesh = new THREE.Mesh(geometry, material)
        this.mesh.frustumCulled = false
        this.game.scene.add(this.mesh)
    }
}
