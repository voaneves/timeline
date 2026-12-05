import * as THREE from 'three/webgpu'
import { attribute, color, Fn, mix, texture, uv, vec4 } from 'three/tsl'
import { Game } from '../Game.js'
import gsap from 'gsap'
import { TimelineBeams } from './TimelineBeams.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'
import { computeMarkers, FORMATION, LAST_YEAR } from '../../data/timelineRoad.js'
import yearFacts from '../../data/yearFacts.js'
import { storageGetJson, storageSet } from '../utilities/storage.js'

const STORAGE_KEY = 'vn_timeline_years_v1'
// Raio medido a partir do eixo da estrada ao lado do marco: cobre a pista inteira e o acostamento (~4,2 m)
const PASS_RADIUS = 5
const COLS = 8
const CELL_W = 128
const CELL_H = 64

// Junta geometrias indexadas com os mesmos atributos (evita importar BufferGeometryUtils, que puxa o pacote `three`
// em vez de `three/webgpu` e duplica as classes no bundle de desenvolvimento)
const mergeGeometries = (geometries) =>
{
    const names = Object.keys(geometries[0].attributes)
    const merged = new THREE.BufferGeometry()
    const indices = []
    let offset = 0
    for(const geometry of geometries)
    {
        const index = geometry.index.array
        for(let i = 0; i < index.length; i++)
            indices.push(index[i] + offset)
        offset += geometry.attributes.position.count
    }
    for(const name of names)
    {
        const itemSize = geometries[0].attributes[name].itemSize
        const array = new Float32Array(offset * itemSize)
        let cursor = 0
        for(const geometry of geometries)
        {
            array.set(geometry.attributes[name].array, cursor)
            cursor += geometry.attributes[name].array.length
        }
        merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize))
    }
    merged.setIndex(indices)
    return merged
}

/**
 * Marcos de ano da estrada-anel (1994 → 2026). Todos os marcos são 2 malhas (postes + placas com atlas de
 * texto), para não pesar nas draw calls. Ao passar por um marco, a placa acende e, se houver um fato daquele
 * ano em data/yearFacts.js, ele aparece como notificação. Nenhum texto é inventado: sem fato, só o ano.
 */
export class TimelineRoad
{
    constructor()
    {
        this.game = Game.getInstance()
        this.group = new THREE.Group()
        this.game.scene.add(this.group)

        const { markers } = computeMarkers()
        this.markers = markers
        const stored = storageGetJson(STORAGE_KEY, [])
        const years = new Set(markers.map(m => m.year))
        this.visited = new Set(Array.isArray(stored) ? stored.filter(y => years.has(y)) : [])
        this.notified = new Set() // um toast por ano por sessão
        this.initialized = false
        this.formationSeen = false

        this.setAtlas()
        this.setMeshes()

        this.game.ticker.events.on('tick', () => this.update(), 12)
    }

    setAtlas()
    {
        const rows = Math.ceil(this.markers.length / COLS)
        const canvas = document.createElement('canvas')
        canvas.width = COLS * CELL_W
        canvas.height = THREE.MathUtils.ceilPowerOfTwo(rows * CELL_H)
        const ctx = canvas.getContext('2d')

        this.markers.forEach((marker, i) =>
        {
            const x = (i % COLS) * CELL_W
            const y = Math.floor(i / COLS) * CELL_H
            const isNow = marker.year === LAST_YEAR
            ctx.fillStyle = isNow ? '#d92d20' : '#14284b'
            ctx.fillRect(x, y, CELL_W, CELL_H)
            ctx.fillStyle = isNow ? '#ffffff' : '#7fb2ff'
            ctx.fillRect(x, y + CELL_H - 6, CELL_W, 6)
            ctx.fillStyle = '#ffffff'
            ctx.font = '700 40px Nunito, Arial, sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText(String(marker.year), x + CELL_W / 2, y + CELL_H / 2 - 2)
        })

        this.atlas = new THREE.CanvasTexture(canvas)
        this.atlas.colorSpace = THREE.SRGBColorSpace
        this.atlas.anisotropy = 4
        this.atlasSize = { w: canvas.width, h: canvas.height }
    }

    setMeshes()
    {
        const posts = []
        const plates = []
        const plateW = 1.5
        const plateH = 0.75
        const plateY = 1.75

        this.markers.forEach((marker, i) =>
        {
            const yaw = Math.atan2(marker.tx, marker.tz)
            const big = marker.year === LAST_YEAR ? 1.35 : 1

            const post = new THREE.BoxGeometry(0.14, plateY, 0.14)
            post.translate(0, plateY * 0.5, 0)
            post.rotateY(yaw)
            post.translate(marker.x, 0, marker.z)
            posts.push(post)

            // Duas faces costas com costas: lê-se o ano nos dois sentidos da estrada
            const u0 = ((i % COLS) * CELL_W) / this.atlasSize.w
            const u1 = u0 + CELL_W / this.atlasSize.w
            const v1 = 1 - (Math.floor(i / COLS) * CELL_H) / this.atlasSize.h
            const v0 = v1 - CELL_H / this.atlasSize.h
            for(const side of [ 0, Math.PI ])
            {
                const plate = new THREE.PlaneGeometry(plateW * big, plateH * big)
                const uvs = plate.attributes.uv
                for(let k = 0; k < uvs.count; k++)
                    uvs.setXY(k, uvs.getX(k) ? u1 : u0, uvs.getY(k) ? v1 : v0)
                plate.translate(0, plateY + plateH * big * 0.5, side ? -0.03 : 0.03)
                plate.rotateY(yaw + side + Math.PI)
                plate.translate(marker.x, 0, marker.z)
                const lit = new Float32Array(plate.attributes.position.count).fill(this.visited.has(marker.year) ? 1 : 0)
                plate.setAttribute('lit', new THREE.BufferAttribute(lit, 1))
                plates.push(plate)
            }
            marker.plateIndex = plates.length - 2
        })

        const postMaterial = new MeshDefaultMaterial({ colorNode: color('#dfe6ee'), hasWater: false, hasLightBounce: false })
        this.posts = new THREE.Mesh(mergeGeometries(posts), postMaterial)
        this.posts.castShadow = true
        this.posts.receiveShadow = true
        this.group.add(this.posts)

        const plateGeometry = mergeGeometries(plates)
        this.litAttribute = plateGeometry.attributes.lit
        this.verticesPerPlate = plates[0].attributes.position.count

        const plateMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.FrontSide })
        plateMaterial.outputNode = Fn(() =>
        {
            const base = texture(this.atlas, uv()).rgb
            // Apagada (ainda não visitada) = mais escura; acesa = cor cheia com leve brilho
            const shade = mix(0.55, 1.35, attribute('lit', 'float'))
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, base.mul(shade)), 1)
        })()
        this.plates = new THREE.Mesh(plateGeometry, plateMaterial)
        this.group.add(this.plates)

        for(const geometry of [ ...posts, ...plates ])
            geometry.dispose()
    }

    light(marker, on = true)
    {
        const start = marker.plateIndex * this.verticesPerPlate
        for(let k = 0; k < this.verticesPerPlate * 2; k++)
            this.litAttribute.setX(start + k, on ? 1 : 0)
        this.litAttribute.needsUpdate = true
    }

    // Ano aceso pela primeira vez: facho e confete. Com todos acesos, a estrada inteira se acende
    celebrate(marker)
    {
        const complete = this.visited.size === this.markers.length
        // O aviso não é movimento: vale também para quem pede menos animação
        if(complete)
        {
            this.game.notifications.show(
                /* html */`<div class="discovery">${this.game.i18n.t('timeline.complete')}</div>`,
                'discovery',
                6,
                null,
                'timeline-complete'
            )
        }

        if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            return

        this.beams ??= new TimelineBeams(this.markers)
        this.disposal?.kill()

        const index = this.markers.indexOf(marker)
        this.game.world.confetti?.pop(new THREE.Vector3(marker.x, 0, marker.z))

        if(complete)
        {
            // Onda de 1994 até hoje
            this.markers.forEach((other, i) =>
            {
                this.beams.rise(i, { delay: i * 0.12, width: 0.6 })
                this.beams.fall(i, 13)
                if(i === Math.floor(this.markers.length / 2) || i === this.markers.length - 1)
                    gsap.delayedCall(i * 0.12, () => this.game.world.confetti?.pop(new THREE.Vector3(other.x, 0, other.z)))
            })
        }
        else
        {
            this.beams.rise(index, { width: 0.9 })
            this.beams.fall(index, 8)
        }

        this.disposal = gsap.delayedCall(complete ? 15 : 10, () =>
        {
            this.beams.dispose()
            this.beams = null
        })
    }

    notify(marker)
    {
        const facts = yearFacts[marker.year]
        const i18n = this.game.i18n
        const isNow = marker.year === LAST_YEAR
        if(!facts && !isNow)
            return

        const lines = (facts ?? []).map(f => i18n.pick(f))
        if(isNow)
            lines.push(i18n.t('timeline.now'))
        const text = lines.join(' · ')
        const safe = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        this.game.notifications.show(
            /* html */`<div class="discovery"><strong>${marker.year}</strong> · ${safe}</div>`,
            'discovery',
            // Mais fatos, mais tempo de leitura
            3.2 + (lines.length - 1) * 1.6,
            null,
            `year-${marker.year}`
        )
    }

    update()
    {
        if(this.game.worldManager?.isUnderwater)
            return

        const position = this.game.player?.position
        if(!position)
            return

        if(!this.formationSeen && Math.hypot(position.x - FORMATION.x, position.z - FORMATION.z) < FORMATION.radius + 6)
        {
            this.formationSeen = true
            this.game.notifications.show(
                /* html */`<div class="discovery">${this.game.i18n.t('timeline.formationToast')}</div>`,
                'discovery',
                3,
                null,
                'chapter-formation'
            )
        }

        // Dispara só ao entrar no raio. No primeiro frame apenas registra onde o carro está, para o spawn
        // no Início não acender 1994 sozinho.
        const locked = this.game.player?.state === 2 // Player.STATE_LOCKED (respawn ou transição em curso)
        for(const marker of this.markers)
        {
            const dx = position.x - marker.rx
            const dz = position.z - marker.rz
            const inside = dx * dx + dz * dz <= PASS_RADIUS * PASS_RADIUS
            const entered = inside && !marker.inside
            marker.inside = inside
            if(!entered || !this.initialized || locked)
                continue

            if(!this.visited.has(marker.year))
            {
                this.visited.add(marker.year)
                this.light(marker)
                storageSet(STORAGE_KEY, JSON.stringify([ ...this.visited ]))
                this.celebrate(marker)
                this.game.map?.updateTimeline?.()
            }
            if(!this.notified.has(marker.year))
            {
                this.notified.add(marker.year)
                this.notify(marker)
            }
        }
        this.initialized = true
    }
}
