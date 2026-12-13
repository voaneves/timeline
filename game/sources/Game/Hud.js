import { clamp } from 'three/src/math/MathUtils.js'
import { AREA_IDS } from '../data/areas.js'
import { FORMATION } from '../data/timelineRoad.js'
import { Game } from './Game.js'
import { storageGetJson } from './utilities/storage.js'

const CARDINALS = [
    [ 0, 'N', true ],
    [ 45, 'NE', false ],
    [ 90, 'E', true ],
    [ 135, 'SE', false ],
    [ 180, 'S', true ],
    [ 225, 'SW', false ],
    [ 270, 'W', true ],
    [ 315, 'NW', false ],
]

const STEP_PX = 26 // 15 deg = 26px => 360 deg = 624px
const CYCLE_PX = 24 * STEP_PX // 624px
const DIAL_CIRC = 2 * Math.PI * 52 // ~326.726
const DIAL_ARC = DIAL_CIRC * (240 / 360) // ~217.817

/**
 * HUD imersiva estilo AAA 2025/2026:
 * - Bússola tática superior com POIs projetados e marco mais próximo
 * - Telemetria de setor chanfrada (ciclo solar, área atual, 5 troféus, progresso)
 * - Velocímetro cinético SVG + tração das 4 rodas + barra turbo segmentada + profundidade subaquática
 * - Vinheta cinética reativa ao Turbo / Alta Velocidade / Ar
 */
export class Hud
{
    constructor()
    {
        this.game = Game.getInstance()
        this.dom = this.game.domElement

        this.el = {
            vignette: this.dom.querySelector('.js-aaa-vignette'),
            compass: this.dom.querySelector('.js-aaa-compass'),
            compassTrack: this.dom.querySelector('.js-compass-track'),
            compassPois: this.dom.querySelector('.js-compass-pois'),
            compassDeg: this.dom.querySelector('.js-compass-deg'),
            compassNearest: this.dom.querySelector('.js-compass-nearest'),

            sectorRoot: this.dom.querySelector('.js-zone-hud'),
            sectorCycle: this.dom.querySelector('.js-zone-cycle'),
            sectorName: this.dom.querySelector('.js-zone-name'),
            sectorProgress: this.dom.querySelector('.js-zone-progress'),
            trophyPips: [ ...this.dom.querySelectorAll('.js-trophy-pip') ],

            speedo: this.dom.querySelector('.js-aaa-speedo'),
            speedoArc: this.dom.querySelector('.js-speedo-arc'),
            speedoState: this.dom.querySelector('.js-speedo-state'),
            speedoVal: this.dom.querySelector('.js-speedo-val'),
            speedoUnit: this.dom.querySelector('.js-speedo-unit'),
            speedoKeys: this.dom.querySelector('.js-speedo-keys'),
            wheelPips: [ ...this.dom.querySelectorAll('.js-wheel-pip') ],
            boostSegs: [ ...this.dom.querySelectorAll('.js-boost-seg') ],
            depthFill: this.dom.querySelector('.js-depth-fill'),
            depthVal: this.dom.querySelector('.js-depth-val'),
            minimap: this.dom.querySelector('.js-aaa-minimap'),
            minimapInner: this.dom.querySelector('.js-minimap-inner'),
            minimapImg: this.dom.querySelector('.js-minimap-img'),
            minimapPlayer: this.dom.querySelector('.js-minimap-player'),
        }

        this.smoothedSpeed = 0
        this.smoothedBoostFx = 0
        this.airTime = 0
        this.lastMetaCheck = -Infinity
        this.currentSectorKey = 'hud.zone.island'
        this.currentSectorAccent = '#34cfc4'
        this.poiPool = []
        this.cache = {}
        this.compassFrameW = this.el.compassTrack?.parentElement?.clientWidth || 380
        requestAnimationFrame(() =>
        {
            if(this.el.compassTrack?.parentElement?.clientWidth)
                this.compassFrameW = this.el.compassTrack.parentElement.clientWidth
        })

        if(this.el.speedoArc)
            this.el.speedoArc.style.strokeDasharray = `${DIAL_ARC.toFixed(1)} ${DIAL_CIRC.toFixed(1)}`

        this.buildCompassTrack()
        this.buildPoiList()
        this.bindEvents()
        this.refreshMeta()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 14)
    }

    buildCompassTrack()
    {
        if(!this.el.compassTrack)
            return

        const frag = document.createDocumentFragment()
        // 720 graus para rolagem continua sem salto
        for(let deg = -180; deg <= 540; deg += 15)
        {
            const norm = ((deg % 360) + 360) % 360
            const cardinal = CARDINALS.find(([ d ]) => d === norm)
            const tick = document.createElement('span')
            tick.className = 'compass-tick'
            if(cardinal)
            {
                tick.classList.add(cardinal[2] ? 'is-major' : 'is-minor')
                if(norm === 0)
                    tick.classList.add('is-north')
                tick.textContent = cardinal[1]
            }
            else
            {
                tick.classList.add('is-pip')
            }
            frag.append(tick)
        }
        this.el.compassTrack.append(frag)
    }

    buildPoiList()
    {
        const getPos = (name, fallback) => this.game.respawns?.getByName(name)?.position || fallback

        this.surfacePois = [
            { key: 'map.career', pos: getPos('career', { x: 0, z: 0 }), color: '#68e1fd' },
            { key: 'map.formation', pos: { x: FORMATION.x, z: FORMATION.z }, color: '#2b6fd6' },
            { key: 'map.projects', pos: getPos('projects', { x: 0, z: 0 }), color: '#ff8a3d' },
            { key: 'map.social', pos: getPos('social', { x: 0, z: 0 }), color: '#f472b6' },
            { key: 'map.circuit', pos: getPos('circuit', { x: 35, z: 12 }), color: '#ffd166' },
            { key: 'map.stunts', pos: { x: 39, z: 10 }, color: '#fb923c' },
            { key: 'map.altar', pos: getPos('altar', { x: 0, z: -58 }), color: '#fde047' },
            { key: 'map.achievements', pos: getPos('achievements', { x: 0, z: 0 }), color: '#d5ff95' },
            { key: 'map.underwater', pos: { x: -74.5, z: 58.5 }, color: '#34cfc4' },
        ]

        this.underwaterPois = [
            { key: 'map.surfaceBeacon', pos: { x: 0, z: 24 }, color: '#ffd166' },
            { key: 'underwater.capsule.gitops.title', pos: { x: -32, z: -10 }, color: '#34cfc4' },
            { key: 'underwater.capsule.data.title', pos: { x: 32, z: -12 }, color: '#34cfc4' },
            { key: 'underwater.capsule.webgpu.title', pos: { x: -28, z: -48 }, color: '#34cfc4' },
            { key: 'underwater.capsule.oss.title', pos: { x: 28, z: -48 }, color: '#34cfc4' },
        ]

        if(this.el.compassPois)
        {
            const maxPois = Math.max(this.surfacePois.length, this.underwaterPois.length)
            for(let i = 0; i < maxPois; i++)
            {
                const dot = document.createElement('span')
                dot.className = 'compass-poi'
                dot.style.display = 'none'
                this.el.compassPois.append(dot)
                this.poiPool.push(dot)
            }
        }
    }

    bindEvents()
    {
        if(this.el.sectorRoot)
        {
            this.el.sectorRoot.addEventListener('click', (event) =>
            {
                event.preventDefault()
                if(event.detail > 0)
                    this.el.sectorRoot.blur()
                this.game.modals.open('map')
            })
        }

        const refreshAll = () =>
        {
            this.cache = {}
            this.updateSectorAndCycle()
        }
        this.game.i18n.events.on('change', refreshAll)
        this.game.achievements.events.on('areaDiscovered', refreshAll)
        this.game.worldManager?.events?.on('realmChange', refreshAll)
        this.game.viewport.events.on('change', () =>
        {
            const w = this.el.compassTrack?.parentElement?.clientWidth
            if(w)
                this.compassFrameW = w
        })
    }

    refreshMeta()
    {
        // Nome do setor
        if(this.el.sectorName)
        {
            const cleanName = this.game.i18n.t(this.currentSectorKey).replace(/<br\s*\/?>\s*/g, ' ')
            if(cleanName !== this.cache.sectorName)
            {
                this.el.sectorName.textContent = cleanName
                this.cache.sectorName = cleanName
            }
        }

        if(this.el.sectorRoot && this.currentSectorAccent !== this.cache.sectorAccent)
        {
            this.el.sectorRoot.style.setProperty('--sector-accent', this.currentSectorAccent)
            this.cache.sectorAccent = this.currentSectorAccent
        }

        // Progresso de areas
        if(this.el.sectorProgress)
        {
            const group = this.game.achievements.groups.get('areas')
            const visited = group && group.progress instanceof Set ? group.progress : new Set()
            const pinKeys = AREA_IDS
            const count = pinKeys.filter(k => visited.has(k)).length
            const progText = `${count} / ${pinKeys.length}`
            if(progText !== this.cache.sectorProgress)
            {
                this.el.sectorProgress.textContent = progText
                this.cache.sectorProgress = progText
            }
        }

        // 5 Trofeus do Parque das Paixoes
        if(this.el.trophyPips.length)
        {
            let count = 0
            const unlockedSet = this.game.world?.visualVehicle?.cargoTrophies?.unlocked
            if(unlockedSet instanceof Set)
            {
                count = unlockedSet.size
            }
            else
            {
                const list = storageGetJson('vn_park_trophies_v1', [])
                if(Array.isArray(list))
                    count = list.length
            }

            if(count !== this.cache.trophyCount)
            {
                this.cache.trophyCount = count
                for(let i = 0; i < this.el.trophyPips.length; i++)
                    this.el.trophyPips[i].classList.toggle('is-lit', i < count)
            }
        }

        // Dica de teclas no velocimetro
        if(this.el.speedoKeys)
        {
            const isUw = !!this.game.worldManager?.isUnderwater
            const keysText = this.game.i18n.t(isUw ? 'hud.keys.underwater' : 'hud.keys.surface')
            if(keysText !== this.cache.keysText)
            {
                this.el.speedoKeys.textContent = keysText
                this.cache.keysText = keysText
            }
        }
    }

    getCycleLabel()
    {
        const isUw = !!this.game.worldManager?.isUnderwater
        if(isUw)
            return `🌊 ${this.game.i18n.t('hud.cycle.abyss')}`

        const p = this.game.dayCycles?.progress ?? 0
        if(p >= 0.22 && p < 0.34)
            return `🌇 ${this.game.i18n.t('hud.cycle.dusk')}`
        if(p >= 0.34 && p < 0.72)
            return `🌙 ${this.game.i18n.t('hud.cycle.night')}`
        if(p >= 0.72 && p < 0.88)
            return `🌅 ${this.game.i18n.t('hud.cycle.dawn')}`
        return `☀ ${this.game.i18n.t('hud.cycle.day')}`
    }

    updateSectorAndCycle()
    {
        const isUw = !!this.game.worldManager?.isUnderwater

        // Ciclo solar
        if(this.el.sectorCycle)
        {
            const cycleLabel = this.getCycleLabel()
            if(cycleLabel !== this.cache.cycleLabel)
            {
                this.el.sectorCycle.textContent = cycleLabel
                this.cache.cycleLabel = cycleLabel
            }
        }

        if(isUw)
        {
            if(this.currentSectorKey !== 'hud.underwater.title' || this.currentSectorAccent !== '#34cfc4')
            {
                this.currentSectorKey = 'hud.underwater.title'
                this.currentSectorAccent = '#34cfc4'
            }
            this.refreshMeta()
            return
        }

        const pos = this.game.player?.position
        const areas = this.game.world?.areas
        let nextKey = 'hud.zone.island'
        let nextAccent = '#34cfc4'

        if(pos)
        {
            if(Math.hypot(pos.x - 39, pos.z - 10) < 15)
            {
                nextKey = 'map.stunts'
                nextAccent = '#fb923c'
            }
            else if(Math.hypot(pos.x + 74.5, pos.z - 58.5) < 15)
            {
                nextKey = 'map.underwater'
                nextAccent = '#34cfc4'
            }
            else if(Math.hypot(pos.x - FORMATION.x, pos.z - FORMATION.z) < 12)
            {
                nextKey = 'map.formation'
                nextAccent = '#2b6fd6'
            }
            else if(areas)
            {
                const checks = [
                    [ 'career', 'map.career', '#68e1fd' ],
                    [ 'projects', 'map.projects', '#ff8a3d' ],
                    [ 'social', 'map.social', '#f472b6' ],
                    [ 'altar', 'map.altar', '#fde047' ],
                    [ 'achievements', 'map.achievements', '#d5ff95' ],
                    [ 'timeMachine', 'map.timeMachine', '#38bdf8' ],
                    [ 'landing', 'map.landing', '#34cfc4' ],
                    [ 'circuit', 'map.circuit', '#ffd166' ],
                ]
                for(const [ prop, key, accent ] of checks)
                {
                    // O ponto de chegada pode ficar logo fora da zona da área
                    const arrival = this.game.respawns?.getByName(prop)?.position
                    if(areas[prop]?.isIn || (arrival && Math.hypot(pos.x - arrival.x, pos.z - arrival.z) < 4))
                    {
                        nextKey = key
                        nextAccent = accent
                        break
                    }
                }
            }

            if(nextKey === 'hud.zone.island' && pos.x > 10 && pos.x < 72 && pos.z > -32 && pos.z < 52)
            {
                nextKey = 'map.circuit'
                nextAccent = '#ffd166'
            }
        }

        if(nextKey !== this.currentSectorKey || nextAccent !== this.currentSectorAccent)
        {
            this.currentSectorKey = nextKey
            this.currentSectorAccent = nextAccent
        }
        this.refreshMeta()
    }

    updateCompass()
    {
        if(!this.el.compass || !this.game.physicalVehicle || !this.game.player?.position)
            return

        const fwd = this.game.physicalVehicle.forward
        const headingRad = Math.atan2(fwd.x, -fwd.z)
        const headingDeg = ((headingRad * 180 / Math.PI) % 360 + 360) % 360

        if(this.el.compassTrack)
        {
            // -180..540 com centro 0deg no indice 12 (12 * 26px = 312px)
            const px = -(12 * STEP_PX + (headingDeg / 360) * CYCLE_PX)
            const transform = `translate3d(${px.toFixed(1)}px, 0, 0)`
            if(transform !== this.cache.compassTransform)
            {
                this.el.compassTrack.style.transform = transform
                this.cache.compassTransform = transform
            }
        }

        if(this.el.compassDeg)
        {
            const degStr = `${String(Math.round(headingDeg) % 360).padStart(3, '0')}°`
            if(degStr !== this.cache.degStr)
            {
                this.el.compassDeg.textContent = degStr
                this.cache.degStr = degStr
            }
        }

        const isUw = !!this.game.worldManager?.isUnderwater
        const list = isUw ? this.underwaterPois : this.surfacePois
        const px = this.game.player.position.x
        const pz = this.game.player.position.z
        const frameW = this.compassFrameW || 380

        let nearest = null
        let nearestDist = Infinity

        for(let i = 0; i < this.poiPool.length; i++)
        {
            const dot = this.poiPool[i]
            const poi = list[i]
            if(!poi)
            {
                if(dot._vis !== false)
                {
                    dot.style.display = 'none'
                    dot._vis = false
                }
                continue
            }

            const dx = poi.pos.x - px
            const dz = poi.pos.z - pz
            const dist = Math.hypot(dx, dz)
            if(dist < nearestDist)
            {
                nearestDist = dist
                nearest = poi
            }

            const targetDeg = ((Math.atan2(dx, -dz) * 180 / Math.PI) % 360 + 360) % 360
            let delta = targetDeg - headingDeg
            if(delta > 180) delta -= 360
            if(delta < -180) delta += 360

            if(Math.abs(delta) <= 84 && dist > 6)
            {
                const xOffset = Math.round(((delta / 84) * (frameW * 0.48)) * 10) / 10
                if(dot._vis !== true)
                {
                    dot.style.display = 'block'
                    dot._vis = true
                }
                if(dot._x !== xOffset)
                {
                    dot.style.transform = `translate3d(${xOffset}px, 0, 0)`
                    dot._x = xOffset
                }
                if(dot._color !== poi.color)
                {
                    dot.style.background = poi.color
                    dot.style.boxShadow = `0 0 8px ${poi.color}`
                    dot._color = poi.color
                }
            }
            else if(dot._vis !== false)
            {
                dot.style.display = 'none'
                dot._vis = false
            }
        }

        if(this.el.compassNearest && nearest)
        {
            const label = this.game.i18n.t(nearest.key)
                .replace(/<br\s*\/?>\s*/g, ' ')
                .replace(/^Cápsula:\s*|^Capsule:\s*/i, '')
                .toUpperCase()
            const nearestText = `${label} · ${Math.round(nearestDist)}m`
            if(nearestText !== this.cache.nearestText)
            {
                this.el.compassNearest.textContent = nearestText
                this.cache.nearestText = nearestText
            }
        }
    }

    updateSpeedo(dt)
    {
        const pv = this.game.physicalVehicle
        const player = this.game.player
        if(!pv || !player || !this.el.speedo)
            return

        const isUw = !!this.game.worldManager?.isUnderwater
        const rawSpeed = pv.xzSpeed || 0
        this.smoothedSpeed += (rawSpeed - this.smoothedSpeed) * Math.min(1, dt * 12)

        const topRef = isUw ? 20 : 32
        const speedRatio = clamp(this.smoothedSpeed / topRef, 0, 1)
        const displayVal = isUw
            ? Math.round(this.smoothedSpeed * 1.94)
            : Math.round(this.smoothedSpeed * 3.6)

        if(this.el.speedoVal && displayVal !== this.cache.speedVal)
        {
            this.el.speedoVal.textContent = String(displayVal)
            this.cache.speedVal = displayVal
        }

        const unitKey = isUw ? 'hud.speed.knots' : 'hud.speed.unit'
        const unitText = this.game.i18n.t(unitKey)
        if(this.el.speedoUnit && unitText !== this.cache.unitText)
        {
            this.el.speedoUnit.textContent = unitText
            this.cache.unitText = unitText
        }

        if(this.el.speedoArc)
        {
            const offsetStr = (DIAL_ARC * (1 - speedRatio)).toFixed(1)
            if(offsetStr !== this.cache.arcOffset)
            {
                this.el.speedoArc.style.strokeDashoffset = offsetStr
                this.cache.arcOffset = offsetStr
            }
        }

        const uwTurbo = this.game.world?.underwaterWorld?.turboTimer || 0
        const isBoosting = (player.boosting > 0.1 || uwTurbo > 0) && this.smoothedSpeed > 1.5
        const isAir = !isUw && pv.wheels.inContactCount === 0 && player.position.y > 1.25
        if(isAir)
            this.airTime += dt
        else
            this.airTime = 0

        const isFast = speedRatio > 0.56
        const isAirActive = isAir && this.airTime > 0.18
        if(isFast !== this.cache.isFast) { this.el.speedo.classList.toggle('is-fast', isFast); this.cache.isFast = isFast }
        if(isBoosting !== this.cache.isBoost) { this.el.speedo.classList.toggle('is-boost', isBoosting); this.cache.isBoost = isBoosting }
        if(isAirActive !== this.cache.isAir) { this.el.speedo.classList.toggle('is-air', isAirActive); this.cache.isAir = isAirActive }
        if(isUw !== this.cache.isSub) { this.el.speedo.classList.toggle('is-sub', isUw); this.cache.isSub = isUw }

        // Estado chip
        if(this.el.speedoState)
        {
            let stateText = this.game.i18n.t(isUw ? 'hud.state.sub' : 'hud.state.drive')
            if(isAirActive)
                stateText = `${this.game.i18n.t('hud.state.air')} ${this.airTime.toFixed(1)}s`
            else if(isBoosting)
                stateText = `⚡ ${this.game.i18n.t('hud.state.boost')}`

            if(stateText !== this.cache.stateText)
            {
                this.el.speedoState.textContent = stateText
                this.cache.stateText = stateText
            }
        }

        // 4 Rodas (tracao)
        let wheelMask = 0
        if(!isUw)
        {
            for(let i = 0; i < this.el.wheelPips.length; i++)
            {
                if(pv.wheels.items[i]?.inContact)
                    wheelMask |= (1 << i)
            }
        }
        if(wheelMask !== this.cache.wheelMask)
        {
            this.cache.wheelMask = wheelMask
            for(let i = 0; i < this.el.wheelPips.length; i++)
                this.el.wheelPips[i].classList.toggle('is-on', (wheelMask & (1 << i)) !== 0)
        }

        // Barra turbo segmentada (12 segmentos)
        const energyLevel = isBoosting
            ? 1
            : clamp(speedRatio * 0.85 + (player.boosting > 0.1 ? 0.25 : 0), 0.08, 1)
        const litSegs = Math.round(energyLevel * this.el.boostSegs.length)
        if(litSegs !== this.cache.litSegs || isBoosting !== this.cache.wasBoosting)
        {
            this.cache.litSegs = litSegs
            this.cache.wasBoosting = isBoosting
            for(let i = 0; i < this.el.boostSegs.length; i++)
                this.el.boostSegs[i].classList.toggle('is-lit', i < litSegs)
        }

        // Medidor vertical de profundidade subaquatica (sincronizado com UnderwaterWorld)
        if(isUw && this.el.depthVal && this.el.depthFill)
        {
            const rawDepth = clamp(13 - player.position.y, 0.5, 26)
            const depthVal = Math.max(0.5, Math.round(rawDepth * 2) / 2)
            const depthText = `-${depthVal.toFixed(1)}m`
            if(depthText !== this.cache.depthText)
            {
                this.el.depthVal.textContent = depthText
                this.cache.depthText = depthText
            }
            const pctStr = `${clamp((rawDepth / 25) * 100, 8, 100).toFixed(0)}%`
            if(pctStr !== this.cache.depthPct)
            {
                this.el.depthFill.style.height = pctStr
                this.cache.depthPct = pctStr
            }
        }

        // Vinheta cinetica nas bordas
        if(this.el.vignette)
        {
            const targetFx = isBoosting
                ? clamp(0.45 + speedRatio * 0.55, 0, 1)
                : clamp((speedRatio - 0.52) * 1.15, 0, 0.7)
            this.smoothedBoostFx += (targetFx - this.smoothedBoostFx) * Math.min(1, dt * 8)
            const fxStr = this.smoothedBoostFx < 0.002 ? '0' : this.smoothedBoostFx.toFixed(3)
            if(fxStr !== this.cache.boostFx)
            {
                this.el.vignette.style.setProperty('--boost-fx', fxStr)
                this.cache.boostFx = fxStr
            }
        }
    }

    update()
    {
        const dt = Math.min(0.05, this.game.ticker.delta || 0.016)
        const now = this.game.ticker.elapsed

        if(now - this.lastMetaCheck >= 0.2)
        {
            this.lastMetaCheck = now
            this.updateSectorAndCycle()
        }

        this.updateCompass()
        this.updateSpeedo(dt)
        this.updateMinimap()
    }

    // Minimapa circular: a textura do mapa (192 m) desliza sob o carro; mostra ~MINIMAP_RADIUS m ao redor
    updateMinimap()
    {
        const { minimap, minimapInner, minimapImg, minimapPlayer } = this.el
        if(!minimap || !minimapImg)
            return

        const isUnderwater = !!this.game.worldManager?.isUnderwater
        const isNight = !!this.game.dayCycles?.intervalEvents?.get('night')?.inInterval
        const url = isUnderwater ? 'ui/map/map-underwater.webp' : (isNight ? 'ui/map/map-night.webp' : 'ui/map/map-day.webp')
        if(url !== this.minimapUrl)
        {
            this.minimapUrl = url
            minimapImg.src = url
        }

        // Tamanho em cache (ler clientWidth todo frame força reflow depois das escritas do velocímetro)
        if(this.minimapSize === undefined)
        {
            const measure = () => { this.minimapSize = minimap.clientWidth }
            measure()
            this.game.viewport?.events?.on?.('change', measure)
        }
        let size = this.minimapSize
        if(!size)
        {
            // Oculto (touch, tela pequena, intro): remede de vez em quando, sem tocar no DOM
            if(this.game.ticker.elapsed - (this.minimapProbe || 0) > 1)
            {
                this.minimapProbe = this.game.ticker.elapsed
                this.minimapSize = minimap.clientWidth
            }
            return
        }

        const radius = 42
        const mapPx = size * 0.5 * (192 / radius)
        const position = this.game.physicalVehicle?.position
        if(!position)
            return

        const left = size * 0.5 - (position.x / 192 + 0.5) * mapPx
        const top = size * 0.5 - (position.z / 192 + 0.5) * mapPx
        if(mapPx !== this.minimapPx)
        {
            this.minimapPx = mapPx
            minimapInner.style.width = `${mapPx}px`
            minimapInner.style.height = `${mapPx}px`
        }
        const transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
        if(transform !== this.minimapTransform)
        {
            this.minimapTransform = transform
            minimapInner.style.transform = transform
        }

        const forward = this.game.physicalVehicle.forward
        if(forward)
        {
            const rotation = `translate(-50%, -50%) rotate(${Math.atan2(forward.x, -forward.z).toFixed(2)}rad)`
            if(rotation !== this.minimapRotation)
            {
                this.minimapRotation = rotation
                minimapPlayer.style.transform = rotation
            }
        }
    }
}
