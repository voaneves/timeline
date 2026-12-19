import * as THREE from 'three/webgpu'
import { color, float, Fn, luminance, max, mix, positionGeometry, step, texture, uniform, uv, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { clamp } from '../../utilities/maths.js'
import { Area } from './Area.js'
import timelineChapters from '../../../data/timeline.js'
import { storageGetJson, storageSet } from '../../utilities/storage.js'
import { sanitizeVisitedChapters } from '../../utilities/chapters.js'

const TIMELINE_CHAPTERS_KEY = 'vn_timeline_chapters_v1'

// Anos exibidos no display de 7 segmentos, distribuidos linearmente ao longo da pista.
// Cada pedra nasce no ano de inicio do seu capitulo e para no ano de fim (ver layoutStones).
// Placas das pedras da Carreira (fracoes da altura da textura): V-15
const SIGN_TITLE_Y = 0.32 // era 0.36
const SIGN_SUBTITLE_Y = 0.78 // era 0.74
const SIGN_SUBTITLE_SIZE = 0.19 // era 0.21
const SIGN_SUBTITLE_BG = '#002400' // fundo do subtitulo (canal verde baixo)

const YEAR_TIMELINE = [ 1994, 2005, 2011, 2012, 2014, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2024, 2026 ]

export class CareerArea extends Area
{
    constructor(references)
    {
        super(references)

        // Depuração
        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '💼 Career',
                expanded: false,
            })
        }

        this.setSounds()
        this.setYears()
        this.setLines()
        this.layoutStones()
        this.setEditorialCard()
        this.setAchievement()
    }

    setEditorialCard()
    {
        const saved = storageGetJson(TIMELINE_CHAPTERS_KEY, [])
        const visited = sanitizeVisitedChapters(saved, timelineChapters.length)

        const element = document.querySelector('.js-timeline-card')

        this.editorialCard = {
            element,
            activeIndex: -1,
            visible: false,
            visited,
            completedToastShown: visited.size >= timelineChapters.length,
            setVisible: () => {},
        }

        if(!element)
            return

        const i18n = this.game.i18n
        const total = timelineChapters.length

        // Estrutura criada uma unica vez: render() so troca textos e classes, preservando o foco
        // de quem navega pelo teclado. O aria-live fica apenas no titulo (nao rele os botoes).
        element.removeAttribute('aria-live')
        element.innerHTML = /* html */`
            <span class="tl-year js-tl-year" aria-hidden="true"></span>
            <span class="tl-sheen" aria-hidden="true"></span>
            <div class="tl-head">
                <span class="tl-period js-tl-period"></span>
                <span class="tl-counter js-tl-counter"></span>
            </div>
            <div class="tl-live" aria-live="polite" aria-atomic="true">
                <div class="tl-title js-tl-title"></div>
                <div class="tl-subtitle js-tl-subtitle"></div>
            </div>
            <ul class="tl-highlights js-tl-highlights"></ul>
            <div class="tl-foot">
                <nav class="tl-nav js-tl-nav">
                    <button type="button" class="tl-nav-btn js-tl-prev"><span aria-hidden="true">‹</span></button>
                    <div class="tl-rail">
                        <span class="tl-rail-track" aria-hidden="true"></span>
                        <span class="tl-rail-fill" aria-hidden="true"></span>
                        <span class="tl-rail-head" aria-hidden="true"></span>
                        ${timelineChapters.map((ch, i) => `<button type="button" class="tl-dot js-tl-dot" data-chapter="${i}" style="--i: ${i / (timelineChapters.length - 1)}"></button>`).join('')}
                    </div>
                    <button type="button" class="tl-nav-btn js-tl-next"><span aria-hidden="true">›</span></button>
                </nav>
                <span class="tl-hint js-tl-hint"></span>
            </div>
        `

        const refs = {
            period: element.querySelector('.js-tl-period'),
            counter: element.querySelector('.js-tl-counter'),
            title: element.querySelector('.js-tl-title'),
            subtitle: element.querySelector('.js-tl-subtitle'),
            highlights: element.querySelector('.js-tl-highlights'),
            nav: element.querySelector('.js-tl-nav'),
            prev: element.querySelector('.js-tl-prev'),
            next: element.querySelector('.js-tl-next'),
            dots: [ ...element.querySelectorAll('.js-tl-dot') ],
            hint: element.querySelector('.js-tl-hint'),
            year: element.querySelector('.js-tl-year'),
        }

        // Oculto = fora da ordem de tabulacao e da arvore de acessibilidade
        element.inert = true

        // Playhead do trilho: capitulo ativo + fracao percorrida da pedra dele (chamado a cada frame)
        let lastProgress = -1
        let lastYear = 0
        this.editorialCard.sync = (index, travel) =>
        {
            const range = this.chapterRanges?.[index]
            const fraction = range ? clamp((travel - range.start) / range.size, 0, 1) : 0
            const progress = clamp((index + fraction) / (total - 1), 0, 1)

            if(Math.abs(progress - lastProgress) > 0.002)
            {
                lastProgress = progress
                element.style.setProperty('--tl-progress', progress.toFixed(4))
            }

            // Segue o display 7 segmentos, mas nunca sai do periodo do capitulo exibido
            const chapter = timelineChapters[index]
            const year = clamp(this.year.current, chapter.from, chapter.to ?? Infinity)
            if(year !== lastYear)
            {
                lastYear = year
                refs.year.textContent = year
            }
        }

        // Reinicia a animacao de entrada (cascata) sempre que o capitulo muda
        let lastRendered = -1
        const replayEnter = () =>
        {
            element.classList.remove('is-entering')
            void element.offsetWidth
            element.classList.add('is-entering')
        }

        this.editorialCard.setVisible = (visible) =>
        {
            if(visible === this.editorialCard.visible)
                return

            this.editorialCard.visible = visible
            element.classList.toggle('is-visible', visible)
            element.inert = !visible
        }

        this.editorialCard.markVisited = (index) =>
        {
            if(index < 0 || index >= total)
                return

            if(!visited.has(index))
            {
                visited.add(index)
                storageSet(TIMELINE_CHAPTERS_KEY, JSON.stringify([ ...visited ].sort((a, b) => a - b)))
                this.game.menu?.updateTelemetry?.()

                // Primeira visita: nota da escala pentatonica que sobe a cada capitulo (o ultimo ganha o acorde final)
                if(visited.size < total)
                {
                    const pentatonic = [ 392, 440, 523.25, 587.33, 659.25, 783.99 ]
                    this.game.audio?.playSynthChord?.([ pentatonic[index % pentatonic.length] ], { duration: 0.28, peak: 0.05, wave: 'sine' })
                }
            }

            if(visited.size >= total && !this.editorialCard.completedToastShown)
            {
                this.editorialCard.completedToastShown = true
                const pos = this.game.player?.position
                if(pos && this.game.world?.confetti)
                    this.game.world.confetti.pop(pos.clone().setY(pos.y + 2))
                this.game.audio?.playSynthChord([ 523.25, 659.25, 783.99, 1046.5 ], { duration: 0.4, peak: 0.1 })
                this.game.notifications?.show(
                    /* html */`<div class="discovery">${i18n.t('career.allChaptersToast')}</div>`,
                    'discovery',
                    4.2,
                    null,
                    'timeline-complete'
                )
            }
        }

        this.editorialCard.jumpToChapter = (index) =>
        {
            const idx = clamp(index, 0, total - 1)
            const range = this.chapterRanges?.[idx]
            if(!range)
                return

            // Primeiro ponto da pedra em que ela e o capitulo ativo (pedras sobrepostas cedem a vez)
            let travel = range.start + 0.3
            for(let t = range.start; t <= range.start + range.size; t += 0.05)
            {
                if(this.chapterAt(t) === idx)
                {
                    travel = Math.min(t + 0.3, range.start + range.size)
                    break
                }
            }

            const respawn = this.game.respawns?.getByName('career')
            const basePos = respawn?.position || this.game.player.position
            const rot = respawn?.rotation ?? (-Math.PI * 0.5)

            this.game.physicalVehicle.moveTo(
                new THREE.Vector3(basePos.x, Math.max(0.6, basePos.y), this.year.originZ - travel),
                rot
            )
            this.game.view.focusPoint.isTracking = true
            this.game.audio.groups.get('click')?.play(true)
        }

        this.editorialCard.render = (index) =>
        {
            const chapter = timelineChapters[clamp(index, 0, total - 1)]
            if(!chapter)
                return

            element.style.setProperty('--chapter-accent', chapter.accent)
            element.setAttribute('aria-label', i18n.t('career.badge'))
            refs.nav.setAttribute('aria-label', i18n.t('career.badge'))

            refs.period.textContent = i18n.pick(chapter.period)
            refs.counter.textContent = i18n.t('career.chapter', {
                current: String(index + 1).padStart(2, '0'),
                total: String(total).padStart(2, '0'),
            })

            if(index !== lastRendered)
            {
                lastRendered = index
                replayEnter()
            }
            // "Tema · Onde": o trecho apos o ponto vira um sobretitulo menor, sem "·" orfao na quebra
            const [ headline, ...where ] = i18n.pick(chapter.title).split(' · ')
            refs.title.textContent = headline
            if(where.length)
            {
                const sub = document.createElement('span')
                sub.className = 'tl-title-where'
                sub.textContent = ` ${where.join(' · ')}`
                refs.title.append(sub)
            }
            refs.subtitle.textContent = i18n.pick(chapter.subtitle)
            refs.highlights.replaceChildren(...i18n.pick(chapter.highlights).map(text =>
            {
                const li = document.createElement('li')
                li.textContent = text
                return li
            }))

            // Botao que vai ficar desabilitado com foco: move o foco antes, para o teclado nao cair no body
            const focused = document.activeElement
            const willDisable = (focused === refs.prev && index <= 0) || (focused === refs.next && index >= total - 1)

            refs.prev.disabled = index <= 0
            refs.next.disabled = index >= total - 1
            refs.prev.setAttribute('aria-label', i18n.t('career.prevChapter'))
            refs.next.setAttribute('aria-label', i18n.t('career.nextChapter'))

            if(willDisable)
                refs.dots[index]?.focus()

            refs.dots.forEach((dot, i) =>
            {
                const ch = timelineChapters[i]
                const isVisited = visited.has(i)
                const label = `${i18n.pick(ch.period)} · ${i18n.pick(ch.title)}${isVisited && i !== index ? ` · ${i18n.t('career.visited')}` : ''}`
                dot.classList.toggle('is-visited', isVisited)
                dot.classList.toggle('is-active', i === index)
                dot.setAttribute('aria-label', label)
                dot.title = label
                if(i === index)
                    dot.setAttribute('aria-current', 'step')
                else
                    dot.removeAttribute('aria-current')
            })

            // A dica so aparece ate o visitante entender o gesto (2 capitulos vistos)
            refs.hint.textContent = i18n.t('career.driveHint')
            refs.hint.hidden = visited.size >= 2
        }

        element.addEventListener('click', (event) =>
        {
            const button = event.target.closest('button')
            if(!button || button.disabled)
                return

            event.preventDefault()

            if(button === refs.prev)
                this.editorialCard.jumpToChapter(this.editorialCard.activeIndex - 1)
            else if(button === refs.next)
                this.editorialCard.jumpToChapter(this.editorialCard.activeIndex + 1)
            else if(button.dataset.chapter !== undefined)
                this.editorialCard.jumpToChapter(parseInt(button.dataset.chapter, 10))

            // Clique de mouse/toque devolve o teclado ao carro (Espaco nao re-aciona o botao);
            // ativacao por teclado (detail === 0) mantem o foco para navegar em sequencia.
            if(event.detail > 0)
                button.blur()
        })

        // Enter/Espaco num botao do card acionam o botao, nao o pulo/interacao do carro.
        // Qualquer outra tecla de jogo (setas, WASD...) devolve o foco ao carro e segue para o jogo.
        element.addEventListener('keydown', (event) =>
        {
            if(!event.target.closest('button'))
                return

            if(event.key === 'Enter' || event.key === ' ')
                event.stopPropagation()
            else if(event.key !== 'Tab' && event.key !== 'Shift' && !event.ctrlKey && !event.metaKey && !event.altKey)
                event.target.blur()
        })

        i18n.events.on('change', () =>
        {
            if(this.editorialCard.activeIndex >= 0)
                this.editorialCard.render(this.editorialCard.activeIndex)
        })

        this.events.on('boundingOut', () =>
        {
            this.editorialCard.setVisible(false)
        })
    }

    setSounds()
    {
        this.sounds = {}
        this.sounds.stoneOut = this.game.audio.register({
            path: 'sounds/stoneSlides/stoneSlideOut.mp3',
            autoplay: false,
            loop: false,
            volume: 0.3,
            antiSpam: 0.1,
            positions: new THREE.Vector3(),
            distanceFade: 14,
            onPlay: (item, line) =>
            {
                item.positions[0].copy(line.origin)
                item.rate = 1.2 + line.index * 0.1
            }
        })
        this.sounds.stoneIn = this.game.audio.register({
            path: 'sounds/stoneSlides/stoneSlideIn.mp3',
            autoplay: false,
            loop: false,
            volume: 0.2,
            rate: 0.8,
            antiSpam: 0.1,
            positions: new THREE.Vector3(),
            distanceFade: 14,
            onPlay: (item, line) =>
            {
                item.positions[0].copy(line.origin)
                // item.rate = 0.9 + Math.random() * 0.2
            }
        })
    }

    setLines()
    {
        this.lines = {}
        this.lines.items = []
        this.lines.activeElevation = 2.5
        this.lines.padding = 0.25
        
        const lineGroups = this.references.items.get('line')

        const colors = {
            blue: uniform(color('#3b9eff')),
            orange: uniform(color('#ff8a3d')),
            purple: uniform(color('#34cfc4')),
            green: uniform(color('#7ed957'))
        }

        const signPainters = []
        const fitFontSize = (ctx, text, targetPx, maxWidthPx) =>
        {
            let size = targetPx
            while(size > 18)
            {
                ctx.font = `700 ${size}px Arial, Helvetica, sans-serif`
                if(ctx.measureText(text).width <= maxWidthPx)
                    break
                size--
            }
            return size
        }

        for(const group of lineGroups)
        {
            const line = {}
            line.group = group
            line.size = parseFloat(line.group.userData.size)
            line.hasEnd = line.group.userData.hasEnd
            line.color = line.group.userData.color
            const baseTexture = this.game.resources[`${line.group.userData.texture}Texture`]
            const chapter = timelineChapters.find(ch => ch.stone === line.group.userData.texture)

            if(chapter?.sign && baseTexture)
            {
                const canvas = document.createElement('canvas')
                canvas.width = baseTexture.image?.width || 1024
                canvas.height = baseTexture.image?.height || 240
                const ctx = canvas.getContext('2d')
                const canvasTex = new THREE.CanvasTexture(canvas)
                canvasTex.flipY = false
                canvasTex.minFilter = THREE.LinearFilter
                canvasTex.magFilter = THREE.LinearFilter
                canvasTex.generateMipmaps = false
                canvasTex.wrapS = THREE.ClampToEdgeWrapping
                canvasTex.wrapT = THREE.ClampToEdgeWrapping

                const paintSign = () =>
                {
                    const [ line1 = '', line2 = '' ] = this.game.i18n.pick(chapter.sign)
                    const W = canvas.width
                    const H = canvas.height
                    const maxWidth = W * 0.84
                    const size1 = fitFontSize(ctx, line1, Math.round(H * 0.34), maxWidth)
                    const size2 = fitFontSize(ctx, line2, Math.round(H * SIGN_SUBTITLE_SIZE), maxWidth)
                    const y1 = Math.round(H * SIGN_TITLE_Y)
                    const y2 = Math.round(H * SIGN_SUBTITLE_Y)
                    const strokeWidth = Math.max(6, Math.round(H * 0.045))

                    ctx.fillStyle = '#000000'
                    ctx.fillRect(0, 0, W, H)
                    ctx.textAlign = 'center'
                    ctx.textBaseline = 'middle'
                    ctx.lineJoin = 'round'

                    // Fundo sutil do subtitulo: canal verde baixo (>= 0.1) vira a cor de mascara opaca no shader
                    ctx.font = `700 ${size2}px Arial, Helvetica, sans-serif`
                    const bandW = Math.min(W * 0.96, ctx.measureText(line2).width + H * 0.16)
                    const bandH = size2 * 1.35
                    ctx.fillStyle = SIGN_SUBTITLE_BG
                    ctx.fillRect((W - bandW) / 2, y2 - bandH / 2, bandW, bandH)

                    for(const l of [ { text: line1, size: size1, y: y1 }, { text: line2, size: size2, y: y2 } ])
                    {
                        ctx.font = `700 ${l.size}px Arial, Helvetica, sans-serif`
                        ctx.strokeStyle = '#00ff00'
                        ctx.lineWidth = strokeWidth
                        ctx.strokeText(l.text, W / 2, l.y)
                        ctx.fillStyle = '#ff0000'
                        ctx.fillText(l.text, W / 2, l.y)
                    }
                    canvasTex.needsUpdate = true
                }

                paintSign()
                signPainters.push(paintSign)
                line.texture = canvasTex
            }
            else
            {
                line.texture = baseTexture
            }

            line.stone = line.group.children.find(child => child.name.startsWith('stone'))
            line.stone.position.y = 0
            
            line.origin = line.group.position.clone()
            
            line.isIn = false
            line.isUp = false
            line.elevationTarget = 0
            line.offsetTarget = 0
            line.labelReveal = uniform(0)

            {
                line.textMesh = line.stone.children.find(child => child.name.startsWith('careerText'))

                const material = new THREE.MeshLambertNodeMaterial({
                    transparent: true,
                    depthWrite: false,
                    side: THREE.DoubleSide,
                })
                
                const baseColor = colors[line.color]

                material.outputNode = Fn(() =>
                {
                    const baseUv = uv().toVar()

                    step(baseUv.x, line.labelReveal).lessThan(0.5).discard()

                    const textureColor = texture(line.texture, baseUv)

                    const alpha = step(0.1, max(textureColor.r, textureColor.g))

                    const emissiveColor = baseColor.div(luminance(baseColor)).mul(1.7)

                    const maskColor = color('#251f2b')
                    const finalColor = mix(maskColor, emissiveColor, textureColor.r)
                    
                    return vec4(finalColor, alpha)
                })()

                // Malha
                line.textMesh.castShadow = false
                line.textMesh.receiveShadow = false
                line.textMesh.material = material
            }

            this.lines.items.push(line)
        }

        this.lines.items.sort((a, b) => b.origin.z - a.origin.z)

        let i = 0
        for(const line of this.lines.items)
        {
            line.index = i++
        }

        if(signPainters.length)
        {
            this.game.i18n.events.on('change', () =>
            {
                for(const paint of signPainters)
                    paint()
            })
        }

        // Depuração
        if(this.game.debug.active)
        {
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.blue.value, 'blue')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.orange.value, 'orange')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.purple.value, 'purple')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.green.value, 'green')
        }
    }

    // Reposiciona as pedras do GLB pela cronologia de data/timeline.js.
    // Cada pedra liga-se ao capitulo pela textura do rotulo (chapter.stone); faixas laterais (lane)
    // acomodam periodos que se sobrepoem.
    layoutStones()
    {
        const unit = this.year.size / YEAR_TIMELINE.length
        const yearIndex = (year) =>
        {
            let index = 0
            for(let i = 0; i < YEAR_TIMELINE.length; i++)
                if(YEAR_TIMELINE[i] <= year)
                    index = i
            return index
        }

        const lanes = {}
        for(const line of this.lines.items)
            lanes[line.group.userData.texture] = line.origin.x
        const laneX = {
            a: lanes.careerHetic,
            b: lanes.careerIRLTeacher,
            c: lanes.careerFreelancer,
        }

        // Capitulos que comecam no mesmo ano sao escalonados em 1 passo do display: a pedra ativa e a
        // iniciada mais recentemente, entao sem isso o segundo so apareceria quando o primeiro acabasse.
        const starts = []
        timelineChapters.forEach((chapter, i) =>
        {
            const base = yearIndex(chapter.from) * unit + 0.15
            const twins = timelineChapters.slice(0, i).filter(other => other.from === chapter.from).length
            starts[i] = base + twins * unit
        })

        this.chapterRanges = []

        for(const line of this.lines.items)
        {
            const chapterIndex = timelineChapters.findIndex(ch => ch.stone === line.group.userData.texture)
            line.chapterIndex = chapterIndex

            if(chapterIndex === -1)
                continue

            const chapter = timelineChapters[chapterIndex]
            const start = starts[chapterIndex]
            const end = chapter.to === null
                ? this.year.size
                : (yearIndex(chapter.to) + 1) * unit - 0.15

            line.start = start
            line.size = Math.max(0.5, end - start)
            line.hasEnd = chapter.to !== null

            line.group.position.z = this.year.originZ - start
            if(laneX[chapter.lane] !== undefined)
                line.group.position.x = laneX[chapter.lane]
            line.origin.copy(line.group.position)

            this.chapterRanges[chapterIndex] = { start, size: line.size }
        }

        this.lines.items.sort((a, b) => b.origin.z - a.origin.z)
        this.lines.items.forEach((line, i) => { line.index = i })

        timelineChapters.forEach((chapter, i) =>
        {
            if(!this.chapterRanges[i])
                console.warn(`[career] capitulo "${chapter.id}" sem pedra (stone: ${chapter.stone}): ponto do trilho inativo`)
        })

        // Mesma janela "isIn" usada em update(), em funcao da distancia percorrida na pista
        this.chapterAt = (travel) =>
        {
            let best = -1
            for(let i = 0; i < this.chapterRanges.length; i++)
            {
                const range = this.chapterRanges[i]
                if(!range)
                    continue
                const delta = travel - range.start
                if(delta > - this.lines.padding && delta < range.size + this.lines.padding * 2)
                    if(best === -1 || range.start > this.chapterRanges[best].start)
                        best = i
            }
            return best
        }
    }

    setYears()
    {
        this.year = {}
        this.year.group = this.references.items.get('year')[0]
        this.year.originZ = this.year.group.position.z
        this.year.size = 17
        this.year.offsetTarget = 0
        this.year.timeline = YEAR_TIMELINE
        this.year.start = this.year.timeline[0]
        this.year.current = this.year.start

        //    Índices dos dígitos
        //
        //      --- 0 ---
        //    |           |
        //    5           1
        //    |           |
        //      --- 6 --- 
        //    |           |
        //    4           2
        //    |           |
        //      --- 3 ---

        const a = 255

        const digitData = new Uint8Array([
            a, a, a, a, a, a, 0, // 0
            0, a, a, 0, 0, 0, 0, // 1
            a, a, 0, a, a, 0, a, // 2
            a, a, a, a, 0, 0, a, // 3
            0, a, a, 0, 0, a, a, // 4
            a, 0, a, a, 0, a, a, // 5
            a, 0, a, a, a, a, a, // 6
            a, a, a, 0, 0, 0, 0, // 7
            a, a, a, a, a, a, a, // 8
            a, a, a, a, 0, a, a, // 9
        ])

        this.year.digitsTexture = new THREE.DataTexture(
            digitData,
            7,
            10,
            THREE.RedFormat,
            THREE.UnsignedByteType,
            THREE.UVMapping,
            THREE.ClampToEdgeWrapping,
            THREE.ClampToEdgeWrapping,
            THREE.NearestFilter,
            THREE.NearestFilter
        )
        this.year.digitsTexture.generateMipmaps = false
        this.year.digitsTexture.needsUpdate = true

        this.year.digits = []

        const digitMeshes = this.year.group.children
            .filter(child => child.name.startsWith('digit'))
            .sort((a, b) => a.position.x - b.position.x)

        for(const mesh of digitMeshes)
        {
            const digit = {}
            digit.mesh = mesh
            digit.indexUniform = uniform(0)
            
            const material = new THREE.MeshBasicNodeMaterial()
            material.outputNode = vec4(1.7)

            material.positionNode = Fn(() =>
            {
                const barUv = uv(1).toVar()

                const uvY = digit.indexUniform.div(10).add(float(0.5).div(10))
                barUv.y.assign(uvY)

                const barActive = texture(this.year.digitsTexture, barUv).r

                const newPosition = positionGeometry.toVar()
                newPosition.y.subAssign(barActive.oneMinus())

                return newPosition
            })()

            digit.mesh.material = material

            this.year.digits.push(digit)
        }

        this.year.updateDigits = (year = 2025) =>
        {
            const yearString = `${year}`
            let i = 0
            for(const digit of this.year.digits)
            {
                digit.indexUniform.value = parseInt(yearString[i])
                i++
            }
        }

        this.year.updateDigits(this.year.current)

        // // Test mesh
        // const mesh = new THREE.Mesh(
        //     new THREE.PlaneGeometry(2, 2),
        //     new THREE.MeshBasicMaterial({ map: this.year.digitsTexture, side: THREE.DoubleSide })
        // )
        // mesh.position.y = 4
        // mesh.position.z = -30
        // mesh.position.x = -10
        // this.game.scene.add(mesh)
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'career')
        })
    }

    update()
    {
        // Linhas
        for(const line of this.lines.items)
        {
            const delta = line.origin.z - this.game.player.position.z

            // Está dentro
            if(delta > - this.lines.padding && delta < line.size + this.lines.padding * 2)
            {
                if(!line.isIn)
                {
                    line.isIn = true
                    gsap.to(line.labelReveal, { value: 1, duration: 1, delay: 0.3, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Está fora
            else
            {
                if(line.isIn)
                {
                    line.isIn = false
                    gsap.to(line.labelReveal, { value: 0, duration: 1, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Elevação
            if(line.isIn)
            {
                if(!line.isUp)
                {
                    line.isUp = true
                    this.sounds.stoneOut.play(line)
                }
            }
            else
            {
                if(delta > line.size)
                {
                    if(line.hasEnd)
                    {
                        if(line.isUp)
                        {
                            line.isUp = false
                            gsap.delayedCall(0.3, () =>
                            {
                                this.sounds.stoneIn.play(line)
                            })
                        }
                    }
                }
                else
                {
                    if(line.isUp)
                    {
                        line.isUp = false
                        gsap.delayedCall(0.3, () =>
                        {
                            this.sounds.stoneIn.play(line)
                        })
                    }
                }
            }

            line.elevationTarget = line.isUp ? this.lines.activeElevation : 0
            line.stone.position.y += (line.elevationTarget - line.stone.position.y) * this.game.ticker.deltaScaled * 3

            // Posição
            if(line.isIn)
            {
                if(line.stone.position.y > 1)
                    line.offsetTarget = - clamp(delta, 0, line.size)
            }
            else
            {
                // Fim
                if(delta > line.size)
                    line.offsetTarget = - line.size
                // Início
                else
                    line.offsetTarget = 0
            }

            line.stone.position.z += (line.offsetTarget - line.stone.position.z) * this.game.ticker.deltaScaled * 10
        }

        // Ano
        const delta = this.year.originZ - this.game.player.position.z

        if(delta > this.year.size)
            this.year.offsetTarget = this.year.size
        else if(delta < 0)
            this.year.offsetTarget = 0
        else
            this.year.offsetTarget = delta

        const finalPositionZ = this.year.originZ - this.year.offsetTarget
        this.year.group.position.z += (finalPositionZ - this.year.group.position.z) * this.game.ticker.deltaScaled * 10

        const t = Math.min(Math.max(this.year.offsetTarget / this.year.size, 0), 1)
        const yearIndex = Math.min(this.year.timeline.length - 1, Math.floor(t * this.year.timeline.length))
        const yearCurrent = this.year.timeline[yearIndex]

        if(yearCurrent !== this.year.current)
        {
            this.year.current = yearCurrent
            this.year.updateDigits(this.year.current)
        }

        // Editorial card sync (alinhado diretamente ao ano do display 7 segmentos)
        if(this.editorialCard?.element)
        {
            const anyStoneUp = this.lines.items.some(l => l.isIn)

            // Capitulo = pedra ativa iniciada mais recentemente (mesma janela isIn das pedras)
            const idx = anyStoneUp && this.isIn && !this.game.worldManager?.isUnderwater
                ? this.chapterAt(delta)
                : -1

            if(idx >= 0)
            {
                // Visivel (sem inert) antes de renderizar, para o aria-live anunciar o primeiro capitulo
                const wasVisible = this.editorialCard.visible
                this.editorialCard.setVisible(true)
                if(idx !== this.editorialCard.activeIndex || !wasVisible)
                {
                    this.editorialCard.activeIndex = idx
                    this.editorialCard.markVisited(idx)
                    this.editorialCard.render(idx)
                }
                this.editorialCard.sync(idx, delta)
            }
            else
            {
                this.editorialCard.setVisible(false)
            }
        }
    }
}