import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { getGame } from '../gameInstance.js'

const BURSTS = 7
const SPARKS = 90
const LIFE = 1.6
const COLORS = [ '#ffb54a', '#ff5d8f', '#5ee7ff', '#b78bff', '#8dff7a', '#ffe66d', '#ffffff' ]

/**
 * Fogos do fim do voo de abertura (TimelineIgnition), em um draw call. É criado no começo do voo, para o
 * shader compilar antes da hora; `launch` dispara a salva e `dispose` libera a GPU.
 */
export class TimelineFireworks
{
    constructor()
    {
        this.game = getGame()
        this.dummy = new THREE.Object3D()
        this.sparks = []
        this.calls = []

        const material = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        })

        this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.11, 0), material, BURSTS * SPARKS)
        this.mesh.frustumCulled = false
        this.dummy.scale.setScalar(0)
        this.dummy.updateMatrix()

        const color = new THREE.Color()
        for(let i = 0; i < BURSTS * SPARKS; i++)
        {
            // Acima de 1 para o brilho (bloom) pegar
            color.set(COLORS[Math.floor(i / SPARKS) % COLORS.length]).multiplyScalar(2.5)
            this.mesh.setColorAt(i, color)
            this.mesh.setMatrixAt(i, this.dummy.matrix)
            this.sparks.push({ position: new THREE.Vector3(), velocity: new THREE.Vector3(), age: LIFE })
        }
        this.game.scene.add(this.mesh)

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 9)
    }

    // Salva em volta do ponto: um estouro a cada fração de segundo (durações do gsap, em 2x no jogo)
    launch(center)
    {
        for(let burst = 0; burst < BURSTS; burst++)
        {
            const angle = burst * 2.4
            const spread = burst ? 4 : 0
            const origin = new THREE.Vector3(center.x + Math.cos(angle) * spread, 4 + (burst % 3) * 1.5, center.z + Math.sin(angle) * spread)

            this.calls.push(gsap.delayedCall(burst * 0.55, () => this.burst(burst, origin)))
        }
    }

    burst(index, origin)
    {
        for(let i = 0; i < SPARKS; i++)
        {
            const spark = this.sparks[index * SPARKS + i]
            spark.position.copy(origin)
            spark.velocity.randomDirection().multiplyScalar(3.5 + Math.random() * 2.5)
            spark.age = Math.random() * 0.2
        }
    }

    update()
    {
        const delta = Math.min(0.05, this.game.ticker.delta || 0.016)
        const drag = Math.exp(- 1.6 * delta)

        this.sparks.forEach((spark, i) =>
        {
            if(spark.age >= LIFE)
                return

            spark.age += delta
            spark.velocity.multiplyScalar(drag)
            spark.velocity.y -= 3 * delta
            spark.position.addScaledVector(spark.velocity, delta)

            this.dummy.position.copy(spark.position)
            this.dummy.scale.setScalar(Math.max(0, 1 - spark.age / LIFE))
            this.dummy.updateMatrix()
            this.mesh.setMatrixAt(i, this.dummy.matrix)
            this.mesh.instanceMatrix.needsUpdate = true
        })
    }

    dispose()
    {
        if(!this.mesh)
            return

        this.calls.forEach(call => call.kill())
        this.game.ticker.events.off('tick', this.update)
        this.game.scene.remove(this.mesh)
        this.mesh.geometry.dispose()
        this.mesh.material.dispose()
        this.mesh.dispose()
        this.mesh = null
    }
}
