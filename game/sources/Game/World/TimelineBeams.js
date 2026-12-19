import * as THREE from 'three/webgpu'
import { color, float, uv } from 'three/tsl'
import gsap from 'gsap'
import { getGame } from '../gameInstance.js'

const BEAM_HEIGHT = 11
const BEAM_OPACITY = 0.5 // era 0.75: o facho aditivo ofuscava as placas de ano

/**
 * Fachos de luz sobre os marcos de ano, em um draw call. Usados pela abertura (TimelineIgnition) e pela
 * estrada (TimelineRoad). Cada facho tem altura (0 a 1) e largura animáveis; `dispose` libera a GPU.
 */
export class TimelineBeams
{
    constructor(markers)
    {
        this.game = getGame()
        this.markers = markers
        this.items = markers.map(() => ({ height: 0, width: 1 }))
        this.dummy = new THREE.Object3D()

        const geometry = new THREE.CylinderGeometry(0.45, 0.45, BEAM_HEIGHT, 10, 1, true)
        geometry.translate(0, BEAM_HEIGHT * 0.5, 0)

        const material = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        })
        material.colorNode = color('#ffb54a').mul(float(2.2))
        material.opacityNode = uv().y.oneMinus().pow(2).mul(BEAM_OPACITY)

        this.mesh = new THREE.InstancedMesh(geometry, material, markers.length)
        this.mesh.frustumCulled = false
        this.game.scene.add(this.mesh)

        markers.forEach((marker, i) => this.update(i))
    }

    update(index)
    {
        if(!this.mesh)
            return

        const marker = this.markers[index]
        const { height, width } = this.items[index]
        this.dummy.position.set(marker.x, 0, marker.z)
        this.dummy.scale.set(height ? width : 0, height, height ? width : 0)
        this.dummy.updateMatrix()
        this.mesh.setMatrixAt(index, this.dummy.matrix)
        this.mesh.instanceMatrix.needsUpdate = true
    }

    // Sobe com um estalo e assenta num fio de luz (durações em segundos do gsap, que o jogo roda em 2x)
    rise(index, { delay = 0, width = 0.35, settle = 1.4 } = {})
    {
        const beam = this.items[index]
        gsap.killTweensOf(beam)
        beam.width = 1
        gsap.to(beam, { height: 1, duration: 0.5, delay, ease: 'back.out(3)', onUpdate: () => this.update(index) })
        gsap.to(beam, { width, duration: settle, delay: delay + 0.3, ease: 'power2.out', onUpdate: () => this.update(index) })
    }

    fall(index, delay = 0)
    {
        gsap.to(this.items[index], { height: 0, duration: 0.7, delay, ease: 'power2.in', onUpdate: () => this.update(index) })
    }

    dispose()
    {
        if(!this.mesh)
            return

        this.items.forEach(beam => gsap.killTweensOf(beam))
        this.game.scene.remove(this.mesh)
        this.mesh.geometry.dispose()
        this.mesh.material.dispose()
        this.mesh.dispose()
        this.mesh = null
    }
}
