import * as THREE from 'three/webgpu'
import { getGame } from '../gameInstance.js'
import { cos, float, Fn, fract, fwidth, max, min, mix, positionWorld, sin, smoothstep, vec3, vec4 } from 'three/tsl'

export class Grid
{
    constructor()
    {
        this.game = getGame()

        this.setVisual()
    }

    // Fundo da intro: mapa topográfico escuro (curvas de nível) em vez da grade quadriculada.
    // Mantém o recorte circular da revelação (reveal.distance).
    setVisual()
    {
        const material = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })
        material.outputNode = Fn(() =>
        {
            const rel = positionWorld.xz.sub(this.game.reveal.position2Uniform)
            const dist = rel.length()
            dist.lessThan(this.game.reveal.distance).discard()

            // "Altitude" sintética: anéis suaves deformados por ondas de baixa frequência
            const h = dist.mul(0.5)
                .add(sin(rel.x.mul(0.21)).mul(cos(rel.y.mul(0.17))).mul(1.4))
                .add(sin(rel.x.mul(0.07).add(rel.y.mul(0.09))).mul(2.2))

            const contour = (scale, width) =>
            {
                const v = h.div(scale)
                const d = min(fract(v), fract(v).oneMinus())
                return smoothstep(fwidth(v).mul(width), float(0), d)
            }

            const fade = smoothstep(float(48), float(8), dist)
            const background = mix(vec3(0.006, 0.005, 0.009), vec3(0.018, 0.014, 0.024), fade)
            const minor = vec3(0.07, 0.06, 0.09).mul(contour(1, 1.2))
            const major = vec3(0.32, 0.18, 0.62).mul(contour(5, 1.6)).mul(0.5)

            return vec4(background.add(max(minor, major).mul(fade)), 1)
        })()

        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), material)
        this.mesh.position.y = 0
        this.mesh.rotation.x = - Math.PI * 0.5

        const defaultRespawn = this.game.respawns.getDefault()
        this.mesh.position.x = defaultRespawn.position.x
        this.mesh.position.z = defaultRespawn.position.z
        
        this.game.scene.add(this.mesh)
    }

    show()
    {
        this.game.scene.add(this.mesh)
    }

    destroy()
    {
        this.mesh.material.dispose()
        this.mesh.geometry.dispose()
        this.mesh.removeFromParent()
    }
}