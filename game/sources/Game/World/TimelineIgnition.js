import * as THREE from 'three/webgpu'
import gsap from 'gsap'
import { getGame } from '../gameInstance.js'
import { Player } from '../Player.js'
import yearFacts from '../../data/yearFacts.js'
import { TimelineBeams } from './TimelineBeams.js'
import { TimelineFireworks } from './TimelineFireworks.js'
import { storageGet, storageSet } from '../utilities/storage.js'

const STORAGE_KEY = 'ignition'
// Segundos do gsap: o jogo o roda em 2x (Game/Time.js), então são ~9 s reais de estrada (~12 s no total)
const DURATION = 18
// Os 33 anos passam como um dia inteiro: amanhece em 1994 e anoitece em hoje (progresso de DayCycles)
const SKY_FROM = 0.8
const SKY_SPAN = 0.65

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
        this.game = getGame()
        this.active = false
    }

    // `grace` (ms): quem estava dirigindo não pula o voo sem querer logo no começo
    play(onEnd, { grace = 0 } = {})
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

        this.beams = new TimelineBeams(this.markers)
        this.fireworks = new TimelineFireworks()
        this.setOverlay()

        // Rover parado: sem direção por ~12 s, ele não pode seguir embalado para a água
        const body = this.game.physicalVehicle.chassis.physical.body
        body.setLinvel({ x: 0, y: 0, z: 0 }, true)
        body.setAngvel({ x: 0, y: 0, z: 0 }, true)

        // Sem direção durante o voo, nem com a tecla já segurada desde a tela de início
        this.game.player.state = Player.STATE_LOCKED
        this.game.inputs.filters.clear()
        this.game.inputs.filters.add('intro')

        const focus = this.game.view.focusPoint
        focus.isTracking = false

        const sky = this.game.dayCycles.scrub
        gsap.killTweensOf(sky)
        if(sky.strength === 0)
            sky.progress = SKY_FROM
        gsap.to(sky, { strength: 1, progress: SKY_FROM, duration: 1.8, ease: 'power1.inOut' })
        this.lampsOn = null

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
        // Os fogos no "agora" antes de voltar
        this.timeline.to({}, { duration: 5 })

        // Pular com tecla, toque ou botão. Atalhos do navegador (F5, Ctrl+R, Tab, zoom) e a
        // repetição de uma tecla já segurada passam direto
        const skippableAt = performance.now() + grace
        const skip = () => { if(performance.now() >= skippableAt) this.finish() }

        this.skipKey = (event) =>
        {
            if(event.repeat || event.ctrlKey || event.metaKey || event.altKey || /^(F\d+|Tab|Shift|Control|Alt|Meta|CapsLock)$/.test(event.key))
                return

            if(performance.now() >= skippableAt)
            {
                event.preventDefault()
                event.stopImmediatePropagation()
                skip()
            }
        }
        this.skipPointer = skip
        window.addEventListener('keydown', this.skipKey, true)
        window.addEventListener('pointerdown', this.skipPointer)

        // Botão que começou o jogo ainda apertado não conta: só um aperto novo
        let released = false
        this.pollGamepad = () =>
        {
            const pressed = [ ...(navigator.getGamepads?.() ?? []) ].some(pad => pad?.buttons.some(button => button.pressed))
            // Na carência, só vale o aperto que começar depois dela
            if(!pressed || performance.now() < skippableAt)
                released = !pressed
            else if(released)
                skip()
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

        const sky = (SKY_FROM + progress * SKY_SPAN) % 1
        this.game.dayCycles.scrub.progress = sky
        this.setLamps(sky > 0.25 && sky < 0.7)

        while(this.reached < index)
            this.reach(++this.reached)
    }

    // Os postes seguem o céu da cena (o evento 'night' segue o relógio real)
    setLamps(on)
    {
        if(on === this.lampsOn)
            return

        this.lampsOn = on
        this.game.world.poleLights?.setNight(on)
    }

    reach(index)
    {
        const marker = this.markers[index]
        const last = index === this.markers.length - 1

        this.road.light(marker)

        this.beams.rise(index, { width: last ? 2.6 : 0.35 })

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
            this.fireworks.launch(new THREE.Vector3(marker.rx, 0, marker.rz))
            this.game.world.confetti?.pop(new THREE.Vector3(marker.rx, 0, marker.rz))
            this.game.world.confetti?.pop(new THREE.Vector3(marker.x, 0, marker.z))
        }
    }

    setOverlay()
    {
        const element = document.createElement('div')
        element.className = 'timeline-ignition'
        element.innerHTML = '<div class="bar is-top"></div><div class="bar is-bottom"><div class="year" aria-hidden="true"></div><div class="fact" role="status"></div><div class="skip"></div></div>'
        element.querySelector('.skip').textContent = this.game.i18n.t('ignition.skip')
        document.body.append(element)
        document.documentElement.classList.add('is-ignition')
        this.game.domElement?.setAttribute('inert', '')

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
        window.removeEventListener('keydown', this.skipKey, true)
        window.removeEventListener('pointerdown', this.skipPointer)
        this.game.ticker.events.off('tick', this.pollGamepad)

        const { element } = this.overlay
        element.classList.remove('is-visible')
        document.documentElement.classList.remove('is-ignition')
        gsap.delayedCall(0.6, () => element.remove())

        // O céu volta à hora do jogo junto com a câmera
        const sky = this.game.dayCycles.scrub
        gsap.killTweensOf(sky)
        sky.delta = null // volta pelo lado mais curto
        gsap.to(sky, {
            strength: 0,
            duration: 2.4,
            ease: 'power1.inOut',
            onComplete: () => this.setLamps(this.game.dayCycles.intervalEvents.get('night').inInterval)
        })

        // Os marcos voltam a mostrar só o que o visitante já percorreu
        for(const marker of this.markers)
            this.road.light(marker, this.road.visited.has(marker.year))

        const beams = this.beams
        beams.items.forEach((beam, i) => { gsap.killTweensOf(beam); beams.fall(i) })
        gsap.delayedCall(0.8, () => beams.dispose())

        // Fogos já no ar terminam de cair; salvas pendentes são canceladas ao pular
        const fireworks = this.fireworks
        fireworks.calls.forEach(call => call.kill())
        gsap.delayedCall(3.5, () => fireworks.dispose())

        // Evitar que o mesmo gesto (pointerdown/keydown) clique um botao do HUD ou dispare acao logo no frame do pulo
        requestAnimationFrame(() =>
        {
            if(this.active)
                return
            if(this.game.loading?.done !== false)
                this.game.domElement?.removeAttribute('inert')
            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('wandering')
            if(this.game.player.state === Player.STATE_LOCKED)
                this.game.player.state = Player.STATE_DEFAULT
        })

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
