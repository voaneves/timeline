import * as THREE from 'three/webgpu'
import { color, float, uv } from 'three/tsl'
import gsap from 'gsap'
import { Game } from '../Game.js'
import { Player } from '../Player.js'
import yearFacts from '../../data/yearFacts.js'
import { storageGet, storageSet } from '../utilities/storage.js'

const STORAGE_KEY = 'ignition'
// Segundos do gsap: o jogo o roda em 2x (Game/Time.js), então são ~9 s reais
const DURATION = 18
const BEAM_HEIGHT = 11

/**
 * Abertura da primeira visita: a câmera percorre a estrada-anel de 1994 até hoje, cada marco acende um
 * facho e o ano conta na tela com os fatos de data/yearFacts.js. Move só o ponto de foco da câmera, então
 * grama, sombras e recorte de cena acompanham. Qualquer tecla, clique ou botão do controle pula.
 */
export class TimelineIgnition
{
    static shouldPlay()
    {
        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            return false

        if(/ignition/i.test(location.hash))
            return true

        return !/skip/i.test(location.hash) && !storageGet(STORAGE_KEY)
    }

    constructor()
    {
        this.game = Game.getInstance()
        this.active = false
    }

    play(onEnd)
    {
        const road = this.game.world.timelineRoad
        if(this.active || !road)
        {
            onEnd?.()
            return
        }

        this.active = true
        this.onEnd = onEnd
        this.road = road
        this.markers = road.markers
        this.reached = -1

        const points = this.markers.map(marker => new THREE.Vector3(marker.rx, 0, marker.rz))
        this.curve = new THREE.CatmullRomCurve3(points)

        this.setBeams()
        this.setOverlay()

        // Sem direção durante o voo, nem com a tecla já segurada desde a tela de início
        this.game.player.state = Player.STATE_LOCKED
        this.game.inputs.filters.clear()
        this.game.inputs.filters.add('intro')

        const focus = this.game.view.focusPoint
        focus.isTracking = false

        const start = focus.position.clone()
        const state = { approach: 0, travel: 0 }

        this.timeline = gsap.timeline({ onComplete: () => this.finish() })
        this.timeline.to(state, {
            approach: 1,
            duration: 1.8,
            ease: 'power2.inOut',
            onUpdate: () => { focus.position.lerpVectors(start, points[0], state.approach) }
        })
        this.timeline.to(state, {
            travel: 1,
            duration: DURATION,
            ease: 'sine.inOut',
            onUpdate: () => this.travel(state.travel)
        })
        // Um respiro no "agora" antes de voltar
        this.timeline.to({}, { duration: 2 })

        // Pular com tecla, toque ou botão. Atalhos do navegador (F5, Ctrl+R, Tab, zoom) e a
        // repetição de uma tecla já segurada passam direto
        this.skipKey = (event) =>
        {
            if(event.repeat || event.ctrlKey || event.metaKey || event.altKey || /^(F\d+|Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(event.key))
                return

            this.finish()
        }
        this.skipPointer = () => this.finish()
        window.addEventListener('keydown', this.skipKey)
        window.addEventListener('pointerdown', this.skipPointer)

        // Botão que começou o jogo ainda apertado não conta: só um aperto novo
        let released = false
        this.pollGamepad = () =>
        {
            const pressed = [ ...(navigator.getGamepads?.() ?? []) ].some(pad => pad?.buttons.some(button => button.pressed))
            if(!pressed)
                released = true
            else if(released)
                this.finish()
        }
        this.game.ticker.events.on('tick', this.pollGamepad, 9)
    }

    travel(progress)
    {
        const total = this.markers.length - 1
        const t = progress * total
        const index = Math.min(total, Math.floor(t + 0.35))

        // getPoint (e não getPointAt): o parâmetro anda por marco, cada ano tem o mesmo tempo de tela
        this.curve.getPoint(progress, this.game.view.focusPoint.position)
        this.game.view.focusPoint.position.y = 0

        while(this.reached < index)
            this.reach(++this.reached)
    }

    reach(index)
    {
        const marker = this.markers[index]
        const last = index === this.markers.length - 1

        this.road.light(marker)

        const beam = this.beams.items[index]
        gsap.to(beam, { height: 1, duration: 0.5, ease: 'back.out(3)', onUpdate: () => this.updateBeam(index) })
        gsap.to(beam, { width: last ? 2.6 : 0.35, duration: 1.4, delay: 0.3, ease: 'power2.out', onUpdate: () => this.updateBeam(index) })

        this.overlay.year.textContent = marker.year
        gsap.fromTo(this.overlay.year, { scale: 1.12 }, { scale: 1, duration: 0.25, overwrite: true })

        const facts = yearFacts[marker.year]
        if(facts || last)
        {
            const text = last
                ? this.game.i18n.t('timeline.now')
                : facts.map(fact => this.game.i18n.pick(fact)).join(' · ')
            // O leitor de tela precisa do ano junto do fato (o número grande é só visual)
            const year = document.createElement('span')
            year.className = 'sr-year'
            year.textContent = `${marker.year}: `
            this.overlay.fact.replaceChildren(year, text)
        }

        if(last)
        {
            this.game.world.confetti?.pop(new THREE.Vector3(marker.rx, 0, marker.rz))
            this.game.world.confetti?.pop(new THREE.Vector3(marker.x, 0, marker.z))
        }
    }

    setBeams()
    {
        const geometry = new THREE.CylinderGeometry(0.45, 0.45, BEAM_HEIGHT, 10, 1, true)
        geometry.translate(0, BEAM_HEIGHT * 0.5, 0)

        const material = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        })
        material.colorNode = color('#ffb54a').mul(float(2.2))
        material.opacityNode = uv().y.oneMinus().pow(2).mul(0.75)

        const mesh = new THREE.InstancedMesh(geometry, material, this.markers.length)
        mesh.frustumCulled = false
        this.game.scene.add(mesh)

        this.beams = { mesh, dummy: new THREE.Object3D(), items: this.markers.map(() => ({ height: 0, width: 1 })) }
        this.markers.forEach((marker, i) => this.updateBeam(i))
    }

    updateBeam(index)
    {
        if(!this.beams)
            return

        const { mesh, dummy, items } = this.beams
        const marker = this.markers[index]
        const { height, width } = items[index]
        dummy.position.set(marker.x, 0, marker.z)
        dummy.scale.set(height ? width : 0, height, height ? width : 0)
        dummy.updateMatrix()
        mesh.setMatrixAt(index, dummy.matrix)
        mesh.instanceMatrix.needsUpdate = true
    }

    setOverlay()
    {
        const element = document.createElement('div')
        element.className = 'timeline-ignition'
        element.innerHTML = '<div class="bar is-top"></div><div class="bar is-bottom"><div class="year" aria-hidden="true"></div><div class="fact" role="status"></div><div class="skip"></div></div>'
        element.querySelector('.skip').textContent = this.game.i18n.t('ignition.skip')
        document.body.append(element)
        document.documentElement.classList.add('is-ignition')

        this.overlay = { element, year: element.querySelector('.year'), fact: element.querySelector('.fact') }
        requestAnimationFrame(() => element.classList.add('is-visible'))
    }

    finish()
    {
        if(!this.active)
            return

        this.active = false
        storageSet(STORAGE_KEY, 1)

        this.timeline.kill()
        window.removeEventListener('keydown', this.skipKey)
        window.removeEventListener('pointerdown', this.skipPointer)
        this.game.ticker.events.off('tick', this.pollGamepad)

        const { element } = this.overlay
        element.classList.remove('is-visible')
        document.documentElement.classList.remove('is-ignition')
        gsap.delayedCall(0.6, () => element.remove())

        // Os marcos voltam a mostrar só o que o visitante já percorreu
        for(const marker of this.markers)
            this.road.light(marker, this.road.visited.has(marker.year))

        const { mesh, items } = this.beams
        items.forEach((beam, i) =>
        {
            gsap.to(beam, { height: 0, duration: 0.7, ease: 'power2.in', overwrite: true, onUpdate: () => this.updateBeam(i) })
        })
        gsap.delayedCall(0.8, () =>
        {
            this.game.scene.remove(mesh)
            mesh.geometry.dispose()
            mesh.material.dispose()
            mesh.dispose()
            this.beams = null
        })

        this.game.inputs.filters.clear()
        this.game.inputs.filters.add('wandering')
        if(this.game.player.state === Player.STATE_LOCKED)
            this.game.player.state = Player.STATE_DEFAULT

        // Mergulho de volta ao rover
        const focus = this.game.view.focusPoint
        const from = focus.position.clone()
        const state = { back: 0 }
        gsap.to(state, {
            back: 1,
            duration: 1.1,
            ease: 'power3.inOut',
            onUpdate: () =>
            {
                // Quem já saiu dirigindo retoma a câmera na hora
                if(!focus.isTracking)
                    focus.position.lerpVectors(from, focus.trackedPosition, state.back)
            },
            onComplete: () =>
            {
                focus.isTracking = true
                this.onEnd?.()
            }
        })
    }
}
