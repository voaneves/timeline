import * as THREE from 'three/webgpu'
import { abs, atan, attribute, cos, float, Fn, positionLocal, sin, time, vec3 } from 'three/tsl'
import { getGame } from '../gameInstance.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'

// Vida ambiente aerea: aves costeiras planando e batendo asas em 1 draw call na GPU
export class Birds
{
    static COUNT = 14
    static COLORS = [ '#ffffff', '#f5efe6', '#dbeafe', '#e2e8f0' ]

    constructor()
    {
        this.game = getGame()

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

        const anchors = [
            [ -46, 15, 8 ], [ -46, 17, -24 ], [ -44, 18, -64 ], [ -12, 20, -68 ],
            [ 14, 18, -62 ], [ 54, 17, -48 ], [ 36, 16, 10 ], [ 28, 16, 38 ],
            [ -58, 14, 42 ], [ 0, 19, -18 ], [ -72, 16, -16 ], [ 54, 17, -10 ],
            [ 16, 16, 12 ], [ -20, 18, -42 ],
        ]

        for(let i = 0; i < Birds.COUNT; i++)
        {
            const anchor = anchors[i % anchors.length]
            homes.push(anchor[0], anchor[1] + (i % 3) * 1.8, anchor[2])
            color.set(Birds.COLORS[i % Birds.COLORS.length])
            colors.push(color.r, color.g, color.b)
            seeds.push(i * 1.91)
        }

        // Silhueta em V (asas duplas + corpo enxuto) apontando para +Z
        const wing = [
            [ 0.02, 0.10 ], [ 0.34, 0.04 ], [ 0.62, -0.06 ],
            [ 0.02, 0.10 ], [ 0.62, -0.06 ], [ 0.30, -0.14 ],
            [ 0.02, 0.10 ], [ 0.30, -0.14 ], [ 0.02, -0.08 ],
        ]
        const leftWing = []
        for(let i = 0; i < wing.length; i += 3)
        {
            leftWing.push(
                [ -wing[i][0], wing[i][1] ],
                [ -wing[i + 2][0], wing[i + 2][1] ],
                [ -wing[i + 1][0], wing[i + 1][1] ]
            )
        }
        const body = [ [ -0.03, 0.22 ], [ 0.03, 0.22 ], [ 0, -0.24 ] ]
        const points = [ ...wing, ...leftWing, ...body ]
        const shades = points.map((_, i) => (i < wing.length * 2 ? 1.0 : 0.35))

        const geometry = new THREE.InstancedBufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([ x, z ]) => [ x, 0, z ]), 3))
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(points.flatMap(() => [ 0, 1, 0 ]), 3))
        geometry.setAttribute('aShade', new THREE.Float32BufferAttribute(shades, 1))
        geometry.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(homes), 3))
        geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3))
        geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(seeds), 1))
        geometry.instanceCount = Birds.COUNT

        const material = new MeshDefaultMaterial({
            side: THREE.DoubleSide,
            colorNode: attribute('aColor', 'vec3').mul(attribute('aShade', 'float')),
            hasWater: false,
            hasLightBounce: false,
            hasDropShadows: false
        })

        material.positionNode = Fn(() =>
        {
            const home = attribute('aHome', 'vec3')
            const seed = attribute('aSeed', 'float')
            const t = time.mul(0.22).add(seed)
            const radius = float(10.0)

            // Orbita suave e inclinacao natural do voo
            const yaw = atan(cos(t), sin(t).negate())
            const flap = sin(time.mul(6.5).add(seed)).mul(0.32).add(0.08)
            const x = positionLocal.x.mul(cos(flap))
            const z = positionLocal.z
            const wingY = abs(positionLocal.x).mul(sin(flap))

            const oriented = vec3(
                x.mul(cos(yaw)).add(z.mul(sin(yaw))),
                wingY,
                z.mul(cos(yaw)).sub(x.mul(sin(yaw)))
            )

            const path = vec3(
                sin(t).mul(radius),
                sin(t.mul(2.1)).mul(1.4),
                cos(t).mul(radius)
            )

            return home.add(path).add(oriented)
        })()

        this.mesh = new THREE.Mesh(geometry, material)
        this.mesh.frustumCulled = false
        this.game.scene.add(this.mesh)
    }
}
