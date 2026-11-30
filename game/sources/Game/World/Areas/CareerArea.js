import * as THREE from 'three/webgpu'
import { Game } from '../../Game.js'
import { color, float, Fn, luminance, max, mix, positionGeometry, step, texture, uniform, uv, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { clamp } from 'three/src/math/MathUtils.js'
import { Area } from './Area.js'
import timelineChapters from '../../../data/timeline.js'
import { storageGetJson, storageSet } from '../../utilities/storage.js'

const TIMELINE_CHAPTERS_KEY = 'vn_timeline_chapters_v1'
const CHAPTER_T = [ 1.5 / 14, 4.0 / 14, 6.0 / 14, 8.0 / 14, 10.5 / 14, 13.0 / 14 ]

export class CareerArea extends Area
{
    constructor(references)
    {
        super(references)

        // Debug
        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '💼 Career',
                expanded: false,
            })
        }

        this.setSounds()
        this.setLines()
        this.setYears()
        this.setEditorialCard()
        this.setAchievement()
    }

    setEditorialCard()
    {
        const saved = storageGetJson(TIMELINE_CHAPTERS_KEY, [])
        const visited = new Set(
            Array.isArray(saved)
                ? saved.filter(n => Number.isInteger(n) && n >= 0 && n < timelineChapters.length)
                : []
        )

        this.editorialCard = {
            element: document.querySelector('.js-timeline-card'),
            activeIndex: -1,
            visible: false,
            visited,
            completedToastShown: visited.size >= timelineChapters.length,
        }

        if(!this.editorialCard.element)
            return

        this.editorialCard.markVisited = (index) =>
        {
            if(index < 0 || index >= timelineChapters.length)
                return

            if(!visited.has(index))
            {
                visited.add(index)
                storageSet(TIMELINE_CHAPTERS_KEY, JSON.stringify([ ...visited ].sort((a, b) => a - b)))
                this.game.menu?.updateTelemetry?.()
            }

            if(visited.size >= timelineChapters.length && !this.editorialCard.completedToastShown)
            {
                this.editorialCard.completedToastShown = true
                const pos = this.game.player?.position
                if(pos && this.game.world?.confetti)
                    this.game.world.confetti.pop(pos.clone().setY(pos.y + 2))
                this.game.audio?.playSynthChord([ 523.25, 659.25, 783.99, 1046.5 ], { duration: 0.4, peak: 0.1 })
                this.game.notifications?.show(
                    /* html */`<div class="discovery">${this.game.i18n.t('career.allChaptersToast')}</div>`,
                    'discovery',
                    4.2,
                    null,
                    'timeline-complete'
                )
            }
        }

        this.editorialCard.jumpToChapter = (index) =>
        {
            const idx = clamp(index, 0, timelineChapters.length - 1)
            const targetZ = this.year.originZ - CHAPTER_T[idx] * this.year.size
            const respawn = this.game.respawns?.getByName('career')
            const basePos = respawn?.position || this.game.player.position
            const rot = respawn?.rotation ?? (-Math.PI * 0.5)

            this.game.physicalVehicle.moveTo(
                new THREE.Vector3(basePos.x, Math.max(0.6, basePos.y), targetZ),
                rot
            )
            this.game.view.focusPoint.isTracking = true
            this.game.audio.groups.get('click')?.play(true)
        }

        this.editorialCard.render = (index) =>
        {
            const chapter = timelineChapters[clamp(index, 0, timelineChapters.length - 1)]
            if(!chapter)
                return

            const total = timelineChapters.length
            const dotsHtml = timelineChapters
                .map((ch, i) =>
                {
                    const cls = [
                        'tl-dot',
                        'js-tl-dot',
                        visited.has(i) ? 'is-visited' : '',
                        i === index ? 'is-active' : '',
                    ].filter(Boolean).join(' ')
                    const label = `${ch.period} · ${this.game.i18n.pick(ch.title)}`
                    return `<button type="button" class="${cls}" data-chapter="${i}" aria-label="${label}" title="${label}"></button>`
                })
                .join('')
            const itemsHtml = this.game.i18n.pick(chapter.highlights)
                .map(text => `<li>${text}</li>`)
                .join('')

            this.editorialCard.element.style.setProperty('--chapter-accent', chapter.accent)
            this.editorialCard.element.innerHTML = /* html */`
                <div class="tl-head">
                    <span class="tl-period">${chapter.period}</span>
                    <span class="tl-counter">${this.game.i18n.t('career.chapter', { current: index + 1, total })} · ${this.game.i18n.t('career.progress', { count: visited.size })}</span>
                </div>
                <div class="tl-title">${this.game.i18n.pick(chapter.title)}</div>
                <div class="tl-subtitle">${this.game.i18n.pick(chapter.subtitle)}</div>
                <ul class="tl-highlights">${itemsHtml}</ul>
                <div class="tl-foot">
                    <div class="tl-nav">
                        <button type="button" class="tl-nav-btn js-tl-prev" ${index <= 0 ? 'disabled' : ''} aria-label="${this.game.i18n.t('career.prevChapter')}">‹</button>
                        <div class="tl-dots">${dotsHtml}</div>
                        <button type="button" class="tl-nav-btn js-tl-next" ${index >= total - 1 ? 'disabled' : ''} aria-label="${this.game.i18n.t('career.nextChapter')}">›</button>
                    </div>
                    <span class="tl-hint">${this.game.i18n.t('career.driveHint')}</span>
                </div>
            `
        }

        this.editorialCard.element.addEventListener('click', (event) =>
        {
            const prevBtn = event.target.closest('.js-tl-prev')
            if(prevBtn)
            {
                event.preventDefault()
                this.editorialCard.jumpToChapter(this.editorialCard.activeIndex - 1)
                return
            }

            const nextBtn = event.target.closest('.js-tl-next')
            if(nextBtn)
            {
                event.preventDefault()
                this.editorialCard.jumpToChapter(this.editorialCard.activeIndex + 1)
                return
            }

            const dotBtn = event.target.closest('.js-tl-dot[data-chapter]')
            if(dotBtn)
            {
                event.preventDefault()
                const idx = parseInt(dotBtn.dataset.chapter, 10)
                if(!Number.isNaN(idx))
                    this.editorialCard.jumpToChapter(idx)
            }
        })

        this.game.i18n.events.on('change', () =>
        {
            if(this.editorialCard.visible && this.editorialCard.activeIndex >= 0)
                this.editorialCard.render(this.editorialCard.activeIndex)
        })

        this.events.on('boundingOut', () =>
        {
            this.editorialCard.visible = false
            this.editorialCard.element.classList.remove('is-visible')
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

        for(const group of lineGroups)
        {
            const line = {}
            line.group = group
            line.size = parseFloat(line.group.userData.size)
            line.hasEnd = line.group.userData.hasEnd
            line.color = line.group.userData.color
            line.texture = this.game.resources[`${line.group.userData.texture}Texture`]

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

                // Mesh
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

        // Debug
        if(this.game.debug.active)
        {
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.blue.value, 'blue')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.orange.value, 'orange')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.purple.value, 'purple')
            this.game.debug.addThreeColorBinding(this.debugPanel, colors.green.value, 'green')
        }
    }

    setYears()
    {
        this.year = {}
        this.year.group = this.references.items.get('year')[0]
        this.year.originZ = this.year.group.position.z
        this.year.size = 17
        this.year.offsetTarget = 0
        this.year.timeline = [ 1994, 2005, 2011, 2012, 2014, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026 ]
        this.year.start = this.year.timeline[0]
        this.year.current = this.year.start

        //    Digit indexes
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
        // Lines
        for(const line of this.lines.items)
        {
            const delta = line.origin.z - this.game.player.position.z

            // Is in
            if(delta > - this.lines.padding && delta < line.size + this.lines.padding * 2)
            {
                if(!line.isIn)
                {
                    line.isIn = true
                    gsap.to(line.labelReveal, { value: 1, duration: 1, delay: 0.3, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Is out
            else
            {
                if(line.isIn)
                {
                    line.isIn = false
                    gsap.to(line.labelReveal, { value: 0, duration: 1, overwrite: true, ease: 'power2.inOut' })
                }
            }

            // Elevation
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

            // Position
            if(line.isIn)
            {
                if(line.stone.position.y > 1)
                    line.offsetTarget = - clamp(delta, 0, line.size)
            }
            else
            {
                // End
                if(delta > line.size)
                    line.offsetTarget = - line.size
                // Start
                else
                    line.offsetTarget = 0
            }

            line.stone.position.z += (line.offsetTarget - line.stone.position.z) * this.game.ticker.deltaScaled * 10
        }

        // Year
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

            if(anyStoneUp && this.isIn && !this.game.worldManager?.isUnderwater)
            {
                const y = this.year.current
                const idx = y <= 2011 ? 0 : y <= 2016 ? 1 : y <= 2018 ? 2 : y <= 2021 ? 3 : y <= 2024 ? 4 : 5
                if(idx !== this.editorialCard.activeIndex || !this.editorialCard.visible)
                {
                    this.editorialCard.activeIndex = idx
                    this.editorialCard.markVisited(idx)
                    this.editorialCard.render(idx)
                }
                if(!this.editorialCard.visible)
                {
                    this.editorialCard.visible = true
                    this.editorialCard.element.classList.add('is-visible')
                }
            }
            else if(this.editorialCard.visible)
            {
                this.editorialCard.visible = false
                this.editorialCard.element.classList.remove('is-visible')
            }
        }
    }
}