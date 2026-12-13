import { clamp } from 'three/src/math/MathUtils.js'
import * as THREE from 'three/webgpu'
import { Game } from './Game.js'
import { FORMATION, sampleRing } from '../data/timelineRoad.js'
import { seabedHeight } from '../data/underwaterLayout.js'
import { storageGetJson } from './utilities/storage.js'

export class Map
{
    constructor()
    {
        this.game = Game.getInstance()

        this.initiated = false
        this.modal = this.game.modals.items.get('map')
        this.element = this.modal.element.querySelector('.js-map-container')
        this.footerElement = this.element.querySelector('.map-footer')
        this.inspector = {
            element: this.element.querySelector('.js-map-inspector'),
            dot: this.element.querySelector('.js-map-inspector-dot'),
            name: this.element.querySelector('.js-map-inspector-name'),
            cta: this.element.querySelector('.js-map-inspector-cta'),
        }
        this.activeItem = null

        this.setTrigger()
        this.setInputs()

        this.setDiscovery()

        this.modal.events.on('open', () =>
        {
            if(!this.initiated)
                this.init()

            this.texture.update()
            this.updateProgress()
            this.clearHighlighted()

            requestAnimationFrame(() =>
            {
                this.layoutLabels()
                requestAnimationFrame(() => this.layoutLabels())
            })
        })

        this.modal.events.on('close', () =>
        {
            this.clearHighlighted()
        })

        this.game.i18n.events.on('change', () =>
        {
            if(!this.initiated)
                return

            // Nomes antes do layout, que mede os rótulos já traduzidos
            for(const item of [ ...this.locations.items, ...this.specialLocations ])
                item.syncText?.()

            this.updateProgress()
            if(this.modal.isOpen && !this._layoutRaf)
            {
                this._layoutRaf = requestAnimationFrame(() =>
                {
                    this._layoutRaf = null
                    this.layoutLabels()
                })
            }
        })

        this.game.viewport.events.on('change', () =>
        {
            if(this.initiated && this.modal.isOpen)
                this.layoutLabels()
        })

        this.game.viewport.events.on('throttleChange', () =>
        {
            if(this.initiated && this.modal.isOpen)
                this.layoutLabels()
        })
    }

    // Micro-notification when an area is discovered for the first time
    setDiscovery()
    {
        this.game.achievements.events.on('areaDiscovered', (id) =>
        {
            // Spawn inicial: nao e uma descoberta
            if(id === 'landing')
                return

            const key = `map.${id}`
            const name = this.game.i18n.t(key).replace(/<br\s*\/?>\s*/g, '')

            this.game.notifications.show(
                /* html */`<div class="discovery">${this.game.i18n.t('map.discoveredToast', { name })}</div>`,
                'discovery',
                2.5,
                null,
                `area-${id}`
            )

            this.game.hud?.refreshMeta?.()

            if(this.initiated)
                this.updateProgress()
        })
    }

    init()
    {
        this.initiated = true
        
        this.setLocations()
        this.setPlayer()
        this.setTexture()
        this.setProgress()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 14)
    }

    setLocations()
    {
        this.locations = {}
        this.locations.items = [
            { key: 'map.achievements', respawnName: 'achievements', offset: { x: 0, y: -0.01 } },
            { key: 'map.altar', respawnName: 'altar', offset: { x: 0, y: -0.02 } },
            { key: 'map.career', respawnName: 'career', offset: { x: 0, y: -0.03 } },
            { key: 'map.circuit', respawnName: 'circuit', offset: { x: -0.02, y: -0.02 }, labelClass: 'is-label-left' },
            { key: 'map.landing', respawnName: 'landing', offset: { x: 0.02, y: 0 } },
            { key: 'map.projects', respawnName: 'projects', offset: { x: 0, y: -0.01 }, labelClass: 'is-label-below' },
            { key: 'map.social', respawnName: 'social', offset: { x: 0, y: -0.02 } },
            { key: 'map.timeMachine', respawnName: 'timeMachine', offset: { x: 0, y: 0 }, labelClass: 'is-label-below' },
        ]

        for(const item of this.locations.items)
        {
            const respawn = this.game.respawns.getByName(item.respawnName)
            const mapPosition = this.worldToMap(respawn.position)

            // HTML
            const html = /* html */`
                <div class="pin"></div>
                <div class="name-container">
                    <div class="name">${this.game.i18n.t(item.key)}</div>
                </div>
            `

            const element = document.createElement('div')
            element.classList.add('location')
            if(item.labelClass)
                element.classList.add(item.labelClass)
            element.innerHTML = html
            element.style.left = `${(mapPosition.x + item.offset.x)* 100}%`
            element.style.top = `${(mapPosition.y + item.offset.y)* 100}%`
            element.style.zIndex = Math.round(mapPosition.y * 1000)

            this.element.append(element)
            item.element = element
            item.type = 'area'

            this.bindLocationEvents(item, async () =>
            {
                if(item.respawnName === 'circuit')
                {
                    try { await this.game.world?.areas?.ensureCircuit?.() }
                    catch(error) { console.error('Failed to load PassionParkArea:', error) }
                }

                if(this.game.worldManager?.isUnderwater)
                    this.game.worldManager.exitUnderwater(item.respawnName)
                else
                {
                    this.game.player.respawn(item.respawnName, () =>
                    {
                        this.game.view.focusPoint.isTracking = true
                    })
                }
            })
        }

        const surfaceTeleport = (position, yaw) => () =>
        {
            const move = () =>
            {
                this.game.physicalVehicle.moveTo(position, yaw)
                this.game.view.focusPoint.isTracking = true
            }
            if(this.game.worldManager?.isUnderwater)
                this.game.worldManager.exitUnderwater(null, move)
            else
                move()
        }

        // Pins especiais de transicao entre reinos, arena acrobatica e capsulas subaquaticas
        this.specialLocations = [
            {
                key: 'map.stunts',
                realm: 'surface',
                type: 'stunt',
                className: 'is-stunt-pin',
                position: new THREE.Vector3(44, 0, 14),
                onClick: surfaceTeleport(new THREE.Vector3(24.5, 2.2, 10), 0)
            },
            {
                key: 'map.underwater',
                realm: 'surface',
                type: 'underwater',
                className: 'is-underwater-pin is-label-right',
                position: new THREE.Vector3(-74.5, 0, 58.5),
                onClick: () => this.game.worldManager?.enterUnderwater()
            },
            {
                key: 'map.surfaceBeacon',
                realm: 'underwater',
                type: 'surface',
                className: 'is-surface-pin is-label-below',
                position: new THREE.Vector3(0, 0, 24),
                onClick: () => this.game.worldManager?.exitUnderwater()
            },
            {
                key: 'underwater.capsule.gitops.title',
                realm: 'underwater',
                type: 'underwater',
                className: 'is-underwater-pin',
                position: new THREE.Vector3(-32, 0, -10),
                onClick: () =>
                {
                    this.game.physicalVehicle.moveTo(new THREE.Vector3(-32, 3.0, -5), Math.PI)
                    this.game.view.focusPoint.isTracking = true
                }
            },
            {
                key: 'underwater.capsule.data.title',
                realm: 'underwater',
                type: 'underwater',
                className: 'is-underwater-pin is-label-below',
                position: new THREE.Vector3(32, 0, -12),
                onClick: () =>
                {
                    this.game.physicalVehicle.moveTo(new THREE.Vector3(32, 3.0, -7), Math.PI)
                    this.game.view.focusPoint.isTracking = true
                }
            },
            {
                key: 'underwater.capsule.webgpu.title',
                realm: 'underwater',
                type: 'underwater',
                className: 'is-underwater-pin',
                position: new THREE.Vector3(-28, 0, -48),
                onClick: () =>
                {
                    this.game.physicalVehicle.moveTo(new THREE.Vector3(-28, 3.0, -43), Math.PI)
                    this.game.view.focusPoint.isTracking = true
                }
            },
            {
                key: 'underwater.capsule.oss.title',
                realm: 'underwater',
                type: 'underwater',
                className: 'is-underwater-pin',
                position: new THREE.Vector3(28, 0, -48),
                onClick: () =>
                {
                    this.game.physicalVehicle.moveTo(new THREE.Vector3(28, 3.0, -43), Math.PI)
                    this.game.view.focusPoint.isTracking = true
                }
            },
        ]

        // Distritos do Parque das Paixões, capítulo Formação e pista de testes: teleportam para o ponto
        // mais próximo da estrada-anel, já alinhado ao sentido da narrativa
        const ring = sampleRing(12).points
        const onRing = (x, z) =>
        {
            let best = 0
            let bestD = Infinity
            for(let i = 0; i < ring.length - 1; i++)
            {
                const d = Math.hypot(ring[i][0] - x, ring[i][1] - z)
                if(d < bestD) { bestD = d; best = i }
            }
            const a = ring[best], b = ring[best + 1]
            // moveTo: frente do carro = (cos r, 0, -sin r)
            return { position: new THREE.Vector3(a[0], 2.2, a[1]), yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) }
        }
        const teleport = (x, z) => () =>
        {
            const target = onRing(x, z)
            surfaceTeleport(target.position, target.yaw)()
        }
        const districts = [
            [ 'map.district.agro', 24, -16, 'is-label-left', new THREE.Vector3(23.0, 2.2, -10.2), Math.PI * 0.5 ],
            [ 'map.district.tech', 54, -10, '', new THREE.Vector3(54.0, 2.2, -4.0), Math.PI * 0.5 ],
            [ 'map.district.business', 56, 22, 'is-label-below', new THREE.Vector3(51.2, 2.2, 28.5), 0.95 ],
            [ 'map.district.music', 28, 38, 'is-label-below', new THREE.Vector3(28.0, 2.2, 46.2), Math.PI * 0.5 ],
            [ 'map.district.gym', 16, 12, 'is-label-below', new THREE.Vector3(16.8, 2.2, 18.2), Math.PI * 0.5 ],
        ]
        for(const [ key, x, z, labelClass, spawnPos, spawnYaw ] of districts)
        {
            const moveDistrict = surfaceTeleport(spawnPos, spawnYaw)
            this.specialLocations.push({
                key,
                realm: 'surface',
                type: 'district',
                className: `is-district-pin ${labelClass}`,
                position: new THREE.Vector3(x, 0, z),
                onClick: async () =>
                {
                    try { await this.game.world?.areas?.ensureCircuit?.() }
                    catch(error) { console.error('Failed to load PassionParkArea:', error) }
                    moveDistrict()
                }
            })
        }
        const formationApproach = new THREE.Vector3(-50.5, 2.2, 34.5)
        const formationYaw = Math.atan2(-(28.8 - formationApproach.z), -51.2 - formationApproach.x)
        this.formationPin = {
            key: 'map.formation',
            realm: 'surface',
            type: 'chapter',
            className: 'is-chapter-pin is-label-below',
            position: new THREE.Vector3(FORMATION.x, 0, FORMATION.z),
            onClick: surfaceTeleport(formationApproach, formationYaw)
        }
        this.specialLocations.push(this.formationPin)
        this.specialLocations.push({
            key: 'map.testTrack',
            realm: 'surface',
            type: 'stunt',
            className: 'is-stunt-pin is-label-below',
            position: new THREE.Vector3(39, 0, -13),
            onClick: surfaceTeleport(new THREE.Vector3(39, 2.2, 5), Math.PI * 0.5)
        })

        // Subaquático: Jardim de Corais (sul, raso) e Abismo das Ruínas (norte, o ponto mais fundo)
        for(const [ key, x, z, labelClass ] of [ [ 'map.coralGarden', 6, 46, 'is-label-right' ], [ 'map.abyss', 0, -62, 'is-label-below' ] ])
        {
            this.specialLocations.push({
                key,
                realm: 'underwater',
                type: 'underwater',
                className: `is-underwater-pin ${labelClass}`,
                position: new THREE.Vector3(x, 0, z),
                onClick: () =>
                {
                    this.game.physicalVehicle.moveTo(new THREE.Vector3(x, seabedHeight(x, z) + 3.0, z + 5), Math.PI * 0.5)
                    this.game.view.focusPoint.isTracking = true
                }
            })
        }

        for(const item of this.specialLocations)
        {
            const mapPosition = this.worldToMap(item.position)
            const html = /* html */`
                <div class="pin"></div>
                <div class="name-container">
                    <div class="name">${this.game.i18n.t(item.key)}</div>
                </div>
            `
            const element = document.createElement('div')
            element.classList.add('location', ...item.className.split(/\s+/).filter(Boolean))
            element.innerHTML = html
            element.style.left = `${mapPosition.x * 100}%`
            element.style.top = `${mapPosition.y * 100}%`
            element.style.zIndex = Math.round(mapPosition.y * 1000)

            this.element.append(element)
            item.element = element

            this.bindLocationEvents(item, () => item.onClick())
        }
    }

    plainTitle(raw)
    {
        return String(raw || '').replace(/<br\s*\/?>\s*/gi, ' ').replace(/\s+/g, ' ').trim()
    }

    bindLocationEvents(item, onActivate)
    {
        const element = item.element
        const nameElement = element.querySelector('.name')

        element.setAttribute('tabindex', '0')
        element.setAttribute('role', 'button')

        const syncText = () =>
        {
            const raw = this.game.i18n.t(item.key)
            nameElement.innerHTML = raw
            element.setAttribute('aria-label', this.plainTitle(raw))
            if(this.activeItem === item)
                this.updateInspector(item)
        }

        item.syncText = syncText
        syncText()

        const trigger = () =>
        {
            if(this.game.worldManager?.transitioning)
                return
            this.clearHighlighted()
            this.game.modals.close()
            onActivate()
        }

        element.addEventListener('click', trigger)
        element.addEventListener('keydown', (event) =>
        {
            if(event.key === 'Enter' || event.key === ' ')
            {
                event.preventDefault()
                trigger()
            }
        })
        element.addEventListener('mouseenter', () => this.setHighlighted(item))
        element.addEventListener('focus', () => this.setHighlighted(item))
        element.addEventListener('mouseleave', () => this.clearHighlighted(item))
        element.addEventListener('blur', () => this.clearHighlighted(item))
    }

    setHighlighted(item)
    {
        if(this.activeItem && this.activeItem !== item)
            this.activeItem.element.classList.remove('is-highlighted')

        this.activeItem = item
        item.element.classList.add('is-highlighted')
        this.element.classList.add('has-active-pin')
        this.updateInspector(item)
    }

    clearHighlighted(item = null)
    {
        if(item && this.activeItem !== item)
            return

        if(this.activeItem)
            this.activeItem.element.classList.remove('is-highlighted')

        this.activeItem = null
        this.element.classList.remove('has-active-pin')
        if(this.inspector?.element)
            this.inspector.element.classList.remove('is-visible')
    }

    updateInspector(item)
    {
        if(!this.inspector?.element || !item)
            return

        const title = this.plainTitle(this.game.i18n.t(item.key))
        const ctaKey = item.key === 'map.underwater'
            ? 'map.inspector.dive'
            : (item.key === 'map.surfaceBeacon' ? 'map.inspector.surface' : 'map.inspector.go')

        this.inspector.name.textContent = title
        this.inspector.cta.textContent = this.game.i18n.t(ctaKey)

        const dot = this.inspector.dot
        dot.classList.remove('is-visited', 'is-stunt', 'is-underwater', 'is-surface', 'is-district', 'is-chapter')
        if(item.type === 'district')
            dot.classList.add('is-district')
        else if(item.type === 'chapter')
            dot.classList.add('is-chapter')
        else if(item.type === 'stunt')
            dot.classList.add('is-stunt')
        else if(item.type === 'underwater')
            dot.classList.add('is-underwater')
        else if(item.type === 'surface')
            dot.classList.add('is-surface')
        else if(item.element.classList.contains('is-visited'))
            dot.classList.add('is-visited')

        this.inspector.element.classList.add('is-visible')
    }

    layoutLabels()
    {
        if(!this.initiated || !this.modal.isOpen)
            return

        const containerRect = this.element.getBoundingClientRect()
        if(containerRect.width < 20 || containerRect.height < 20)
            return

        const padX = containerRect.width < 460 ? 8 : 12
        const discoveredRect = this.progress?.element?.getBoundingClientRect()
        const footerRect = this.footerElement?.getBoundingClientRect()
        const safeTop = discoveredRect && discoveredRect.height > 0
            ? Math.max(8, (discoveredRect.bottom - containerRect.top) + 6)
            : 44
        const safeBottom = footerRect && footerRect.height > 0
            ? Math.min(containerRect.height - 8, (footerRect.top - containerRect.top) - 6)
            : containerRect.height - 56

        const visibleItems = [
            ...this.locations.items,
            ...this.specialLocations
        ].filter((item) => item.element && item.element.style.display !== 'none')

        // Reset offsets & auto flip classes before measuring clean baseline rects
        for(const item of visibleItems)
        {
            const el = item.element
            const nc = el.querySelector('.name-container')
            el.classList.remove('is-auto-below', 'is-auto-above')
            nc.style.setProperty('--label-shift-x', '0px')
            nc.style.setProperty('--label-shift-y', '0px')
        }

        const measureBox = (item) =>
        {
            const el = item.element
            const nc = el.querySelector('.name-container')
            const nameEl = el.querySelector('.name')
            const rect = nameEl.getBoundingClientRect()
            const elRect = el.getBoundingClientRect()
            const w = rect.width
            const h = rect.height
            const hoverPadX = Math.ceil(w * 0.05) + 4
            const hoverPadY = Math.ceil(h * 0.05) + 3
            return {
                item,
                el,
                nc,
                isSide: el.classList.contains('is-label-right') || el.classList.contains('is-label-left'),
                isBelow: (el.classList.contains('is-label-below') || el.classList.contains('is-auto-below')) && !el.classList.contains('is-auto-above'),
                pinX: elRect.left - containerRect.left + elRect.width * 0.5,
                pinY: elRect.top - containerRect.top + elRect.height * 0.5,
                left: rect.left - containerRect.left,
                top: rect.top - containerRect.top,
                w,
                h,
                hoverPadX,
                hoverPadY,
                shiftX: 0,
                shiftY: 0,
            }
        }

        const clampBox = (box) =>
        {
            const minLeft = padX + box.hoverPadX
            const maxRight = containerRect.width - padX - box.hoverPadX
            const curLeft = box.left + box.shiftX
            const curRight = curLeft + box.w
            if(curLeft < minLeft)
                box.shiftX += (minLeft - curLeft)
            else if(curRight > maxRight)
                box.shiftX -= (curRight - maxRight)

            const minTop = safeTop + box.hoverPadY
            const maxBottom = safeBottom - box.hoverPadY
            const curTop = box.top + box.shiftY
            const curBottom = curTop + box.h
            if(curTop < minTop)
                box.shiftY += (minTop - curTop)
            else if(curBottom > maxBottom)
                box.shiftY -= (curBottom - maxBottom)
        }

        const flipVertical = (box) =>
        {
            if(box.isSide)
                return false

            const nextBelow = !box.isBelow
            box.el.classList.toggle('is-auto-below', nextBelow && !box.el.classList.contains('is-label-below'))
            box.el.classList.toggle('is-auto-above', !nextBelow && box.el.classList.contains('is-label-below'))

            // Also handle default above pins flipped below or vice versa
            if(box.el.classList.contains('is-label-below') && !nextBelow)
            {
                box.el.classList.add('is-auto-above')
                box.el.classList.remove('is-auto-below')
            }
            else if(!box.el.classList.contains('is-label-below') && nextBelow)
            {
                box.el.classList.add('is-auto-below')
                box.el.classList.remove('is-auto-above')
            }
            else
            {
                box.el.classList.remove('is-auto-below', 'is-auto-above')
            }

            box.nc.style.setProperty('--label-shift-x', '0px')
            box.nc.style.setProperty('--label-shift-y', '0px')
            // Medir força reflow, e a resolução de colisões vira o mesmo rótulo várias vezes
            box.measured[nextBelow] ??= measureBox(box.item)
            Object.assign(box, box.measured[nextBelow])
            clampBox(box)
            return true
        }

        // Pass 1: initial measure, edge flip & strict safe clamping
        const boxes = visibleItems.map((item) =>
        {
            const box = measureBox(item)
            box.measured = { [box.isBelow]: { ...box } }
            return box
        })
        for(const box of boxes)
        {
            if(!box.isSide)
            {
                const topClipped = !box.isBelow && (box.top - box.hoverPadY < safeTop)
                const botClipped = box.isBelow && (box.top + box.h + box.hoverPadY > safeBottom)
                if(topClipped || botClipped)
                    flipVertical(box)
            }
            clampBox(box)
        }

        // Pass 2: collision resolution between visible labels
        boxes.sort((a, b) => (a.pinY - b.pinY) || (a.pinX - b.pinX))
        const gapX = 6
        const gapY = 5

        const getOverlap = (a, b) =>
        {
            const aL = a.left + a.shiftX - gapX
            const aR = a.left + a.shiftX + a.w + gapX
            const aT = a.top + a.shiftY - gapY
            const aB = a.top + a.shiftY + a.h + gapY

            const bL = b.left + b.shiftX - gapX
            const bR = b.left + b.shiftX + b.w + gapX
            const bT = b.top + b.shiftY - gapY
            const bB = b.top + b.shiftY + b.h + gapY

            const ox = Math.min(aR, bR) - Math.max(aL, bL)
            const oy = Math.min(aB, bB) - Math.max(aT, bT)
            return ox > 0 && oy > 0 ? { ox, oy, area: ox * oy } : null
        }

        const totalOverlapArea = (target) =>
        {
            let total = 0
            for(const other of boxes)
            {
                if(other === target) continue
                const pairOv = getOverlap(target, other)
                if(pairOv) total += pairOv.area
            }
            return total
        }

        for(let pass = 0; pass < 12; pass++)
        {
            for(let i = 0; i < boxes.length; i++)
            {
                for(let j = i + 1; j < boxes.length; j++)
                {
                    const a = boxes[i]
                    const b = boxes[j]
                    let ov = getOverlap(a, b)
                    if(!ov)
                        continue

                    const tryFlip = (target) =>
                    {
                        if(target.isSide)
                            return false
                        const prevTotal = totalOverlapArea(target)
                        const snapshot = {
                            left: target.left,
                            top: target.top,
                            w: target.w,
                            h: target.h,
                            isBelow: target.isBelow,
                            shiftX: target.shiftX,
                            shiftY: target.shiftY,
                            hadBelow: target.el.classList.contains('is-auto-below'),
                            hadAbove: target.el.classList.contains('is-auto-above'),
                        }
                        flipVertical(target)
                        const flippedWithinSafe = (target.top - target.hoverPadY >= safeTop) && (target.top + target.h + target.hoverPadY <= safeBottom)
                        const nextTotal = flippedWithinSafe ? totalOverlapArea(target) : prevTotal
                        if(flippedWithinSafe && nextTotal < prevTotal)
                        {
                            ov = getOverlap(a, b)
                            return true
                        }
                        target.el.classList.toggle('is-auto-below', snapshot.hadBelow)
                        target.el.classList.toggle('is-auto-above', snapshot.hadAbove)
                        target.left = snapshot.left
                        target.top = snapshot.top
                        target.w = snapshot.w
                        target.h = snapshot.h
                        target.isBelow = snapshot.isBelow
                        target.shiftX = snapshot.shiftX
                        target.shiftY = snapshot.shiftY
                        return false
                    }

                    if(tryFlip(b) && !ov)
                        continue
                    if(ov && tryFlip(a) && !ov)
                        continue

                    // Separate horizontally or vertically within clamped bounds (transfer residual to sibling if wall-blocked)
                    if(ov.ox <= ov.oy * 2.2)
                    {
                        const aCx = a.left + a.shiftX + a.w * 0.5
                        const bCx = b.left + b.shiftX + b.w * 0.5
                        const dir = aCx <= bCx ? -1 : 1
                        const push = ov.ox * 0.52 + 1.5
                        const prevA = a.shiftX
                        const prevB = b.shiftX
                        a.shiftX += dir * push
                        b.shiftX -= dir * push
                        clampBox(a)
                        clampBox(b)
                        const remA = push - Math.abs(a.shiftX - prevA)
                        const remB = push - Math.abs(b.shiftX - prevB)
                        if(remA > 0.5) { b.shiftX -= dir * remA; clampBox(b) }
                        if(remB > 0.5) { a.shiftX += dir * remB; clampBox(a) }
                    }
                    else
                    {
                        const aCy = a.top + a.shiftY + a.h * 0.5
                        const bCy = b.top + b.shiftY + b.h * 0.5
                        const dir = aCy <= bCy ? -1 : 1
                        const push = ov.oy * 0.52 + 1.5
                        const prevA = a.shiftY
                        const prevB = b.shiftY
                        a.shiftY += dir * push
                        b.shiftY -= dir * push
                        clampBox(a)
                        clampBox(b)
                        const remA = push - Math.abs(a.shiftY - prevA)
                        const remB = push - Math.abs(b.shiftY - prevB)
                        if(remA > 0.5) { b.shiftY -= dir * remA; clampBox(b) }
                        if(remB > 0.5) { a.shiftY += dir * remB; clampBox(a) }
                    }
                }
            }
        }

        for(const box of boxes)
        {
            box.nc.style.setProperty('--label-shift-x', `${Math.round(box.shiftX)}px`)
            box.nc.style.setProperty('--label-shift-y', `${Math.round(box.shiftY)}px`)
        }
    }
    
    setProgress()
    {
        this.progress = {}
        this.progress.element = document.createElement('div')
        this.progress.element.classList.add('discovered')
        // No painel, não no contêiner: no celular fica acima dele, que corta o que sobra
        this.element.parentElement.append(this.progress.element)

        this.updateProgress()
    }

    updateTimeline()
    {
        if(this.initiated && this.modal.isOpen)
            this.updateProgress()
    }

    updateProgress()
    {
        const isUnderwater = !!this.game.worldManager?.isUnderwater

        for(const item of this.locations.items)
            item.element.style.display = isUnderwater ? 'none' : ''

        for(const item of this.specialLocations)
            item.element.style.display = (item.realm === (isUnderwater ? 'underwater' : 'surface')) ? '' : 'none'

        if(isUnderwater)
        {
            const uwGroup = this.game.achievements.groups.get('underwaterCapsules')
            const uwVisited = uwGroup && uwGroup.progress instanceof Set ? uwGroup.progress.size : 0
            this.progress.element.textContent = this.game.i18n.t('map.underwaterDiscovered', { count: uwVisited, total: 4 })
            return
        }

        const group = this.game.achievements.groups.get('areas')
        const visited = group && group.progress instanceof Set ? group.progress : new Set()
        // Conquista conta 13 areas (inclui a cabine escondida, sem pin); o mapa mostra so as com pin
        const count = this.locations.items.filter(item => visited.has(item.respawnName)).length
        let parkCount = 0
        const unlockedSet = this.game.world?.visualVehicle?.cargoTrophies?.unlocked
        if(unlockedSet instanceof Set)
        {
            parkCount = unlockedSet.size
        }
        else
        {
            const list = storageGetJson('vn_park_trophies_v1', [])
            if(Array.isArray(list))
                parkCount = list.length
        }

        const areasText = this.game.i18n.t('map.discovered', { count, total: this.locations.items.length })
        const trophiesText = this.game.i18n.t('map.parkTrophies', { count: parkCount })
        const road = this.game.world?.timelineRoad
        const yearsText = road ? ` · ${this.game.i18n.t('map.timelineProgress', { count: road.visited.size, total: road.markers.length })}` : ''
        this.progress.element.textContent = `${areasText} · ${trophiesText}${yearsText}`

        for(const item of this.locations.items)
            item.element.classList.toggle('is-visited', visited.has(item.respawnName))

        if(this.formationPin?.element)
            this.formationPin.element.classList.toggle('is-visited', !!this.game.world?.formationLandmark?.visited)

        this.game.hud?.refreshMeta?.()
    }

    setPlayer()
    {
        this.player = {}
        this.player.element = this.element.querySelector('.js-player')
        this.player.roundedPosition = { x: 0, y: 0 }
    }
    
    setTexture()
    {
        this.texture = {}
        this.texture.element = this.element.querySelector('.js-texture')
        this.texture.previousUrl = null

        this.texture.element.addEventListener('load', () =>
        {
            this.texture.element.classList.add('is-visible')
        })
        
        this.texture.update = () =>
        {
            const url = this.game.worldManager?.isUnderwater
                ? 'ui/map/map-underwater.webp'
                : (this.game.dayCycles.intervalEvents.get('night').inInterval ? 'ui/map/map-night.webp' : 'ui/map/map-day.webp')

            if(url !== this.texture.previousUrl)
            {
                this.texture.element.classList.remove('is-visible')
                this.texture.previousUrl = url
                this.texture.element.src = url
            }
        }
    }

    setTrigger()
    {
        const element = this.game.domElement.querySelector('.js-map-trigger')
        
        element.addEventListener('click', (event) =>
        {
            if(event.detail > 0)
                element.blur()
            if(this.game.worldManager?.transitioning)
                return
            this.game.modals.open('map')
        })

        const cinMapBtn = this.game.domElement.querySelector('.js-cin-map')
        if(cinMapBtn)
        {
            cinMapBtn.addEventListener('click', (event) =>
            {
                event.preventDefault()
                if(event.detail > 0)
                    cinMapBtn.blur()
                if(this.game.worldManager?.transitioning)
                    return
                this.game.modals.open('map')
            })
        }
    }

    setInputs()
    {
        // Inputs keyboard
        this.game.inputs.addActions([
            { name: 'map', categories: [ 'modal', 'menu', 'wandering', 'cinematic' ], keys: [ 'Keyboard.m', 'Keyboard.KeyM' ] },
        ])
        this.game.inputs.events.on('map', (action) =>
        {
            if(action.active)
            {
                if(this.game.worldManager?.transitioning)
                    return
                if(!this.modal.isOpen)
                    this.game.modals.open('map')
                else
                    this.game.modals.close()
            }
        })
    }

    worldToMap(coordinates)
    {
        let x = coordinates.x
        let y = typeof coordinates.z !== 'undefined' ? coordinates.z : coordinates.y

        x /= this.game.terrain.size
        y /= this.game.terrain.size

        x += 0.5
        y += 0.5

        x = clamp(x, 0, 1)
        y = clamp(y, 0, 1)

        return { x, y }
    }

    update()
    {
        if(!this.modal.isOpen)
            return

        const playerRoundedX = Math.round(this.game.player.position.x)
        const playerRoundedY = Math.round(this.game.player.position.z)

        if(playerRoundedX !== this.player.roundedPosition.x || playerRoundedY !== this.player.roundedPosition.y)
        {
            this.player.roundedPosition.x = playerRoundedX
            this.player.roundedPosition.y = playerRoundedY

            const playerCoordinates = this.worldToMap(this.player.roundedPosition)
            const x = Math.round(playerCoordinates.x * 1000) / 10
            const y = Math.round(playerCoordinates.y * 1000) / 10

            this.player.element.style.left = `${x}%`
            this.player.element.style.top = `${y}%`
            this.player.element.style.transform = `rotate(${-this.game.physicalVehicle.yRotation}rad)`
        }
    }
}