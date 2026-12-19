import * as THREE from 'three/webgpu'
import { color, Fn, texture, uv, vec4 } from 'three/tsl'
import { getGame } from '../gameInstance.js'
import { InteractivePoints } from '../InteractivePoints.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'
import { storageGet, storageSet } from '../utilities/storage.js'

const STORAGE_KEY = 'vn_formation_visited_v1'
// Deslocado ~4m a oeste do centro dos rochedos de basalto para sentar em areia limpa e plana
const MONUMENT_POS = { x: -51.2, z: 28.8 }

/**
 * Marco dedicado do capítulo Formação (UNICAMP, KRONES AG, IBM Data Science) na praça sul.
 * Resolve P1-2: substitui a curva vazia por um monumento 3D + ponto interativo + modal bilíngue.
 */
export class FormationLandmark
{
    constructor()
    {
        this.game = getGame()
        this.visited = storageGet(STORAGE_KEY) === '1'
        this.group = new THREE.Group()
        this.group.position.set(MONUMENT_POS.x, 0, MONUMENT_POS.z)
        this.game.scene.add(this.group)

        this.setMonument()
        this.setSign()
        this.setInteractivePoint()
        this.bindModalAction()
    }

    setMonument()
    {
        const stoneMat = new MeshDefaultMaterial({ colorNode: color('#dde6f0'), hasWater: false, hasLightBounce: false })
        const accentMat = new THREE.MeshBasicNodeMaterial()
        accentMat.outputNode = vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#3b9eff').mul(1.8)), 1)

        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.34, 24), stoneMat)
        plinth.position.y = 0.17
        plinth.receiveShadow = true
        plinth.castShadow = true
        this.group.add(plinth)

        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.045, 8, 32), accentMat)
        ring.rotation.x = Math.PI * 0.5
        ring.position.y = 0.36
        this.group.add(ring)

        // 3 marcos ascendentes: UNICAMP, KRONES AG, IBM Data Science
        const steles = [
            [ -0.78, -0.35, 1.45, '#ff8a3d' ],
            [  0.00,  0.15, 2.05, '#2b6fd6' ],
            [  0.78, -0.35, 2.65, '#34cfc4' ],
        ]

        for(const [ sx, sz, height, hex ] of steles)
        {
            const stele = new THREE.Mesh(new THREE.BoxGeometry(0.46, height, 0.38), stoneMat)
            stele.position.set(sx, 0.34 + height * 0.5, sz)
            stele.castShadow = true
            stele.receiveShadow = true
            this.group.add(stele)

            const capMat = new THREE.MeshBasicNodeMaterial()
            capMat.outputNode = vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(1.6)), 1)
            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.12, 0.42), capMat)
            cap.position.set(sx, 0.34 + height + 0.06, sz)
            this.group.add(cap)
        }

        // Collider fisico para impedir que o rover atravesse o pedestal/estelas
        this.game.objects.add(null, {
            type: 'fixed',
            position: new THREE.Vector3(MONUMENT_POS.x, 1.5, MONUMENT_POS.z),
            colliders: [ { shape: 'cylinder', parameters: [ 1.5, 1.65 ] } ],
        })
    }

    setSign()
    {
        const canvas = document.createElement('canvas')
        canvas.width = 512
        canvas.height = 160
        const ctx = canvas.getContext('2d')

        this.signTexture = new THREE.CanvasTexture(canvas)
        this.signTexture.colorSpace = THREE.SRGBColorSpace
        this.signTexture.minFilter = THREE.LinearFilter
        this.signTexture.magFilter = THREE.LinearFilter

        const paint = () =>
        {
            const isEn = this.game.i18n.lang === 'en'
            const title = isEn ? 'EDUCATION' : 'FORMAÇÃO'
            const sub = isEn ? 'UNICAMP · KRONES · IBM' : 'UNICAMP · KRONES · IBM'

            ctx.fillStyle = '#091a30'
            ctx.fillRect(0, 0, canvas.width, canvas.height)
            ctx.strokeStyle = '#3b9eff'
            ctx.lineWidth = 8
            ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8)

            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillStyle = '#ffffff'
            ctx.font = '900 50px Nunito, Arial, sans-serif'
            ctx.fillText(title, canvas.width / 2, 62)

            ctx.fillStyle = '#8beeff'
            ctx.font = '700 26px Nunito, Arial, sans-serif'
            ctx.fillText(sub, canvas.width / 2, 118)
            this.signTexture.needsUpdate = true
        }

        paint()
        this.game.i18n.events.on('change', paint)

        const signMat = new THREE.MeshBasicNodeMaterial({ side: THREE.FrontSide })
        signMat.outputNode = Fn(() =>
        {
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, texture(this.signTexture, uv()).rgb), 1)
        })()

        const signGeo = new THREE.PlaneGeometry(2.6, 0.82)
        const signGroup = new THREE.Group()
        signGroup.position.set(0, 3.55, 0)
        // Alinhada a camera isometrica (theta = PI/4): leitura frontal e traseira sem espelhamento
        signGroup.rotation.y = Math.PI * 0.25

        const signFront = new THREE.Mesh(signGeo, signMat)
        signFront.position.z = 0.03
        const signBack = new THREE.Mesh(signGeo, signMat)
        signBack.position.z = -0.03
        signBack.rotation.y = Math.PI

        signGroup.add(signFront, signBack)
        this.group.add(signGroup)
    }

    setInteractivePoint()
    {
        this.interactivePoint = this.game.interactivePoints.create(
            new THREE.Vector3(-50.8, 1.2, 32.8),
            () => this.game.i18n.t('prompt.formation'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                this.markVisited()
                this.game.modals.open('formation')
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ])
        )
    }

    markVisited()
    {
        if(!this.visited)
        {
            this.visited = true
            storageSet(STORAGE_KEY, '1')
            this.game.audio?.playSynthChord?.([ 392, 493.88, 587.33 ], { duration: 0.32, peak: 0.07, wave: 'sine' })
            this.game.map?.updateProgress?.()
        }
    }

    bindModalAction()
    {
        const btn = document.querySelector('.js-formation-go-career')
        if(!btn)
            return

        btn.addEventListener('click', (event) =>
        {
            event.preventDefault()
            if(this.game.worldManager?.transitioning)
                return
            this.game.modals.close()
            this.game.player.respawn('career', () =>
            {
                this.game.view.focusPoint.isTracking = true
            })
        })
    }
}
