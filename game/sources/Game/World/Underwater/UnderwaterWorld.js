import * as THREE from 'three/webgpu'
import { abs, color, float, Fn, frontFacing, max, min, mix, normalView, positionWorld, select, sin, smoothstep, texture, uniform, uv, vec2, vec4 } from 'three/tsl'
import { getGame } from '../../gameInstance.js'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import { KelpForest } from './KelpForest.js'
import { MarineLife } from './MarineLife.js'
import { storageGet } from '../../utilities/storage.js'
import { buildCapsules, buildCoralsAndArches, buildCrystalRuins, buildPearlClams, buildReturnBeacon, buildShipwreck, buildThermalVents, buildTrailAndAbyss } from './Biomes.js'
import { buildGuideArrow, buildRingCourse, resetCourse, updateCourse, UW_CIRCUIT_BEST_KEY } from './SlalomCourse.js'
import { ABYSS, seabedHeight } from '../../../data/underwaterLayout.js'

// Feixes de luz (V-19): fade vertical e da silhueta
const GODRAY_FADE_IN = 0.35 // era 0.25
const GODRAY_FADE_OUT = 0.4 // era 0.55 (smoothstep de 1.0 ate aqui)
const GODRAY_EDGE_SOFTNESS = 0.55 // novo: |normal.z| abaixo disso esmaece
const GODRAY_INTENSITY = 0.15 // era 0.13 (compensa o esmaecimento da silhueta)

/**
 * Mundo Subaquatico (Expedicao Abissal):
 * - Bacia 192x192m com solo arenoso, causticas TSL e parede contenida (r <= 72m)
 * - 4 biomas/marcos solidos: Habitat Submarino, Naufragio do Galeao, Fendas Hidrotermais (correntes ascendentes) e Ruinas de Cristal
 * - Deflexao hidrodinamica 3D solida contra todas as barreiras (arcos, corais, cascos, pilares, pedras)
 * - 5 Amêijoas Gigantes com Perolas, Sonar Ativo [F], Arraias & Aguas-Vivas e Slalom Turbo com Seta Guia
 */
export class UnderwaterWorld
{
    constructor()
    {
        this.game = getGame()
        this.active = false
        this.bodies = []
        this.obstacles = []
        this.updrafts = []
        this.pearls = []
        this.pearlsFound = 0
        this.turboTimer = 0
        this.bumpCooldown = 0
        this.sonarPingTimer = 0
        this.timeUniform = uniform(0)
        const storedBest = parseInt(storageGet(UW_CIRCUIT_BEST_KEY, ''), 10)
        this.bestMs = Number.isFinite(storedBest) && storedBest > 0 ? storedBest : Infinity

        this.group = new THREE.Group()
        this.group.visible = false
        this.game.scene.add(this.group)

        this.sounds = {
            checkpoint: this.game.audio.register({
                path: 'sounds/circuit/checkpoint/Win Score 1.mp3',
                autoplay: false,
                loop: false,
                volume: 0.45,
                antiSpam: 0.08,
                onPlay: (item, step) => { item.rate = 1 + step * 0.06 }
            }),
            finish: this.game.audio.register({
                path: 'sounds/circuit/finish/Big Win Fanfare 2.mp3',
                autoplay: false,
                loop: false,
                volume: 0.45
            }),
            capsule: this.game.audio.register({
                path: 'sounds/achievements/Money Reward 2.mp3',
                autoplay: false,
                loop: false,
                volume: 0.35
            })
        }

        this.setSeabed()
        this.setGodRays()
        this.setSurfaceFromBelow()
        buildCoralsAndArches(this)
        buildShipwreck(this)
        buildThermalVents(this)
        buildCrystalRuins(this)
        buildReturnBeacon(this)
        buildCapsules(this)
        buildPearlClams(this)
        buildTrailAndAbyss(this)
        buildRingCourse(this)
        this.setSonar()
        buildGuideArrow(this)

        this.kelpForest = new KelpForest(this.group)
        this.marineLife = new MarineLife(this.group)

        this.hud = {
            statusEl: document.querySelector('.js-uw-status'),
            metaEl: document.querySelector('.js-uw-meta'),
            sonarBtn: document.querySelector('.js-uw-sonar-btn'),
            lastStatus: '',
            lastMeta: '',
        }
        if(this.hud.sonarBtn)
        {
            this.hud.sonarBtn.addEventListener('click', (e) =>
            {
                e.stopPropagation()
                this.triggerSonar()
            })
        }
        this.game.i18n.events.on('change', () =>
        {
            this.hud.lastStatus = ''
            this.hud.lastMeta = ''
            if(this.active) this.updateHud()
        })

        window.addEventListener('keydown', (e) =>
        {
            if(this.active && e.code === 'KeyF' && this.game.inputs.filters.has('wandering'))
                this.triggerSonar()
        })

        this.game.ticker.events.on('tick', () =>
        {
            if(this.active) this.update()
        }, 10)
    }

    // Fonte única em data/underwaterLayout.js (rampa para o norte + Abismo das Ruínas)
    static sampleSeabedHeight(wx, wz)
    {
        return seabedHeight(wx, wz)
    }

    sampleSeabedHeightAt(wx, wz)
    {
        return UnderwaterWorld.sampleSeabedHeight(wx, wz)
    }

    // Helpers fisicos & colisao hidrodinamica solida
    addSolidCylinder(x, z, radius, yMin = -2, yMax = 12)
    {
        const halfH = Math.max(0.5, (yMax - yMin) * 0.5)
        const midY = (yMin + yMax) * 0.5
        const phys = this.game.physics.getPhysical({
            type: 'fixed',
            enabled: false,
            position: new THREE.Vector3(x, midY, z),
            colliders: [ { shape: 'cylinder', parameters: [ halfH, radius ], category: 'object' } ]
        })
        this.bodies.push(phys.body)
        this.obstacles.push({ type: 'cyl', x, z, r: radius, yMin, yMax })
    }

    addSolidSphere(x, y, z, radius)
    {
        const phys = this.game.physics.getPhysical({
            type: 'fixed',
            enabled: false,
            position: new THREE.Vector3(x, y, z),
            colliders: [ { shape: 'ball', parameters: [ radius ], category: 'object' } ]
        })
        this.bodies.push(phys.body)
        this.obstacles.push({ type: 'sphere', x, y, z, r: radius })
    }

    resolveObstacleCollisions(pos, vel, subRadius = 1.55)
    {
        let hit = false
        for(let iter = 0; iter < 2; iter++)
        {
            for(const ob of this.obstacles)
            {
                if(ob.type === 'cyl')
                {
                    if(pos.y + 1.1 < ob.yMin || pos.y - 1.1 > ob.yMax)
                        continue
                    const dx = pos.x - ob.x
                    const dz = pos.z - ob.z
                    const dist = Math.hypot(dx, dz)
                    const minDist = ob.r + subRadius
                    if(dist < minDist)
                    {
                        const nx = dist > 1e-4 ? dx / dist : 1
                        const nz = dist > 1e-4 ? dz / dist : 0
                        pos.x = ob.x + nx * minDist
                        pos.z = ob.z + nz * minDist
                        const vn = vel.x * nx + vel.z * nz
                        if(vn < 0)
                        {
                            vel.x -= nx * vn * 1.25
                            vel.z -= nz * vn * 1.25
                        }
                        hit = true
                    }
                }
                else
                {
                    const dx = pos.x - ob.x
                    const dy = pos.y - ob.y
                    const dz = pos.z - ob.z
                    const dist = Math.hypot(dx, dy, dz)
                    const minDist = ob.r + subRadius
                    if(dist < minDist)
                    {
                        const inv = dist > 1e-4 ? 1 / dist : 1
                        const nx = dist > 1e-4 ? dx * inv : 0
                        const ny = dist > 1e-4 ? dy * inv : 1
                        const nz = dist > 1e-4 ? dz * inv : 0
                        pos.x = ob.x + nx * minDist
                        pos.y = ob.y + ny * minDist
                        pos.z = ob.z + nz * minDist
                        const vn = vel.x * nx + vel.y * ny + vel.z * nz
                        if(vn < 0)
                        {
                            vel.x -= nx * vn * 1.25
                            vel.z -= nz * vn * 1.25
                        }
                        hit = true
                    }
                }
            }
        }
        return hit
    }

    onHullBump(pos)
    {
        if(this.bumpCooldown > 0) return
        this.bumpCooldown = 0.35
        this.playUwTone(115, 0.16, 'triangle', 0.11, 52)
        if(this.game.world?.confetti && pos)
            this.game.world.confetti.pop(pos.clone().setY(pos.y + 0.5))
    }

    sampleUpdraftAt(wx, wy, wz)
    {
        let lift = 0
        for(const v of this.updrafts)
        {
            const d = Math.hypot(wx - v.x, wz - v.z)
            if(d < v.radius && wy > v.baseY + 2.2 && wy < v.baseY + 10.5)
                lift = Math.max(lift, 4.4 * (1 - d / v.radius))
        }
        return lift
    }

    playUwTone(freq, duration = 0.25, wave = 'sine', peak = 0.11, endFreq = null)
    {
        this.game.audio?.playSynthTone({ freq, endFreq, duration, wave, peak })
    }

    mat(hex)
    {
        return new MeshDefaultMaterial({ colorNode: color(hex), hasWater: false, hasLightBounce: false })
    }

    glowMat(hex, mult = 1.8)
    {
        const m = new THREE.MeshBasicNodeMaterial()
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(mult)), 1))()
        return m
    }

    setSeabed()
    {
        const size = this.game.terrain.size
        const subdivs = 96
        const geo = new THREE.PlaneGeometry(size, size, subdivs, subdivs)
        geo.rotateX(-Math.PI * 0.5)

        const pos = geo.attributes.position
        const rowsCount = subdivs + 1
        const heights = new Float32Array(rowsCount * rowsCount)

        for(let i = 0; i < pos.count; i++)
        {
            const wx = pos.getX(i)
            const wz = pos.getZ(i)
            const y = UnderwaterWorld.sampleSeabedHeight(wx, wz)
            pos.setY(i, y)

            const indexX = Math.round(((wx / size) + 0.5) * subdivs)
            const indexZ = Math.round(((wz / size) + 0.5) * subdivs)
            heights[indexZ + indexX * rowsCount] = y
        }
        geo.computeVertexNormals()

        // Areia pálida tingida pela água (escurece nas fendas) + cáusticas em filamentos finos:
        // duas camadas de voronoi com distorção por perlin (quebra a grade), interseção nítida e
        // manchas grandes de luz/sombra que andam devagar — como a luz atravessando ondas.
        const sandLight = color('#cfe8dc')
        const sandDeep = color('#5aa8a8')
        const causticColor = color('#f2fff9')

        const colorNode = Fn(() =>
        {
            const t = this.timeUniform.mul(0.03)
            const xz = positionWorld.xz
            // perlin é RedFormat: duas amostras do canal R com UVs defasados formam a distorção 2D
            const warpUv = xz.mul(0.018).add(vec2(t.mul(0.6), t.mul(0.4)))
            const warp = vec2(texture(this.game.noises.perlin, warpUv).r, texture(this.game.noises.perlin, warpUv.add(vec2(0.37, 0.71))).r).sub(0.5).mul(2.4)
            const uvA = xz.mul(0.11).add(warp.mul(0.35)).add(vec2(t, t.mul(0.7)))
            const uvB = xz.mul(0.13).sub(warp.mul(0.3)).sub(vec2(t.mul(0.8), t.mul(1.1)))
            const vA = texture(this.game.noises.voronoi, uvA).r
            const vB = texture(this.game.noises.voronoi, uvB).r
            // Rede contínua de filamentos (bordas das células da camada A), modulada pela camada B
            const filaments = smoothstep(float(0.45), float(0.82), vA).pow(2.2).mul(mix(float(0.45), float(1.25), vB))

            const patches = smoothstep(float(0.3), float(0.75), texture(this.game.noises.perlin, xz.mul(0.006).add(vec2(t.mul(0.25), t.mul(-0.18)))).r)
            const light = mix(float(0.25), float(1), patches)

            const depthMix = smoothstep(float(-0.5), float(3.0), positionWorld.y)
            const baseSand = mix(sandDeep, sandLight, depthMix).mul(mix(float(0.78), float(1), patches))
            return baseSand.add(causticColor.mul(filaments.mul(light).mul(0.85)))
        })()

        const mat = new MeshDefaultMaterial({
            colorNode,
            hasWater: false,
            hasLightBounce: false,
            hasDropShadows: true,
        })

        const mesh = new THREE.Mesh(geo, mat)
        mesh.receiveShadow = true
        this.group.add(mesh)

        const physical = this.game.physics.getPhysical({
            type: 'fixed',
            enabled: false,
            friction: 0.25,
            restitution: 0.1,
            colliders: [
                { shape: 'heightfield', parameters: [ subdivs, subdivs, heights, { x: size, y: 1, z: size } ], category: 'floor' }
            ]
        })
        this.bodies.push(physical.body)
    }

    // Superfície vista de baixo: lâmina translúcida com ondulações luminosas (luz refratada)
    // e brilho maior perto do sol; o fog do mundo subaquático a dissolve na distância.
    setSurfaceFromBelow()
    {
        const surfaceY = 12.8 // superfície: o HUD mede -9 m com o submarino em y≈3.8
        // Duas faces: por baixo (frontFacing, normal para baixo) a lâmina completa; por cima (câmera de jogo)
        // só os reflexos, bem sutis, para sugerir a superfície sem cobrir a cena
        const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        mat.outputNode = Fn(() =>
        {
            const t = this.timeUniform.mul(0.05)
            const xz = positionWorld.xz
            const nA = texture(this.game.noises.voronoi, xz.mul(0.06).add(vec2(t, t.mul(0.6)))).r
            const nB = texture(this.game.noises.voronoi, xz.mul(0.075).sub(vec2(t.mul(0.7), t.mul(0.9)))).r
            const glints = smoothstep(float(0.74), float(0.97), max(nA, nB)).pow(2.5)
            const sun = smoothstep(float(70), float(0), xz.sub(vec2(30, -40)).length())
            const base = mix(color('#0f4f78'), color('#5fd2e8'), sun.mul(0.8))
            const c = base.add(color('#e8fdff').mul(glints.mul(mix(float(0.35), float(1.1), sun))))
            const alphaBelow = mix(float(0.55), float(0.9), sun)
            const alphaAbove = glints.mul(0.22)
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, c), select(frontFacing, alphaBelow, alphaAbove))
        })()
        const surface = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 1, 1), mat)
        surface.rotation.x = Math.PI * 0.5
        surface.position.y = surfaceY
        surface.renderOrder = -1
        this.group.add(surface)
    }

    setGodRays()
    {
        const rayMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        })
        rayMat.outputNode = Fn(() =>
        {
            const baseUv = uv()
            const vFade = smoothstep(float(0.0), float(GODRAY_FADE_IN), baseUv.y)
                .mul(smoothstep(float(1.0), float(GODRAY_FADE_OUT), baseUv.y))
            // Esmaece a silhueta do cilindro (normal de lado para a camera): sem borda dura nas laterais do feixe
            const edgeFade = smoothstep(float(0.0), float(GODRAY_EDGE_SOFTNESS), normalView.z.abs())
            // Feixes finos que cintilam com as ondas (dois ritmos defasados), bem sutis
            const shimmer = sin(baseUv.x.mul(Math.PI * 14).add(this.timeUniform.mul(0.45)))
                .mul(sin(baseUv.x.mul(Math.PI * 5.0).sub(this.timeUniform.mul(0.3))))
                .mul(0.5).add(0.5)
            const intensity = shimmer.pow(1.6).mul(vFade).mul(edgeFade).mul(GODRAY_INTENSITY)
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#c8f7ff').mul(1.4)), intensity)
        })()

        const raySpots = [
            [ 0, 20 ], [ -22, -6 ], [ 24, -8 ], [ -16, -34 ], [ 18, -36 ],
            [ -38, 12 ], [ 36, 14 ], [ 0, -52 ], [ -44, -26 ], [ 42, -26 ],
        ]

        const rayGeo = new THREE.CylinderGeometry(0.6, 3.0, 24, 20, 1, true)
        rayGeo.translate(0, 11, 0)

        for(const [ x, z ] of raySpots)
        {
            const m = new THREE.Mesh(rayGeo, rayMat)
            m.position.set(x, Math.min(-0.5, UnderwaterWorld.sampleSeabedHeight(x, z) - 1), z) // acompanha o fundo que desce para o norte
            m.rotation.z = 0.14
            m.rotation.x = 0.08
            this.group.add(m)
        }
    }

    setSonar()
    {
        // Onda de Sonar 3D expansiva (tecla F)
        const sonarMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        sonarMat.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#68e1fd').mul(2.1)), 0.72))()
        this.sonarMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.25, 42), sonarMat)
        this.sonarMesh.rotation.x = -Math.PI * 0.5
        this.sonarMesh.visible = false
        this.group.add(this.sonarMesh)
    }

    triggerSonar()
    {
        if(!this.active) return
        const p = this.game.player?.position
        if(!p) return
        this.sonarPingTimer = 1.8
        this.sonarMesh.visible = true
        this.sonarMesh.position.set(p.x, Math.max(0.4, p.y - 0.3), p.z)
        this.sonarMesh.scale.setScalar(1)
        this.playUwTone(1320, 0.55, 'sine', 0.14, 1180)
        setTimeout(() => { if(this.active) this.playUwTone(1320, 0.45, 'sine', 0.055, 1180) }, 220)
    }

    setActive(active)
    {
        this.active = !!active
        this.group.visible = this.active
        for(const body of this.bodies)
            body.setEnabled(this.active)

        if(this.active)
        {
            this.turboTimer = 0
            this.sonarPingTimer = 0
            if(this.sonarMesh) this.sonarMesh.visible = false
            resetCourse(this)
            this.updateHud()
        }
    }

    updateHud()
    {
        if(!this.hud?.statusEl || !this.hud?.metaEl) return

        const statusText = this.course.running
            ? this.game.i18n.t('hud.underwater.ring', {
                current: this.course.nextIndex + 1,
                total: this.course.rings.length,
                time: Math.max(0, this.game.ticker.elapsed - this.course.startTime).toFixed(1)
            })
            : this.game.i18n.t('hud.underwater.title')

        const capGroup = this.game.achievements.groups.get('underwaterCapsules')
        const capCount = capGroup && capGroup.progress instanceof Set ? capGroup.progress.size : 0
        const bestMs = this.bestMs
        const bestPart = Number.isFinite(bestMs)
            ? this.game.i18n.t('hud.underwater.best', { time: `${(bestMs / 1000).toFixed(2)}s` })
            : this.game.i18n.t('hud.underwater.noBest')
        const depthVal = Math.max(0.5, Math.round((13 - (this.game.player?.position?.y ?? 3)) * 2) / 2).toFixed(1)
        const depthPart = this.game.i18n.t('hud.underwater.depth', { depth: depthVal })
        const metaText = `${this.game.i18n.t('hud.underwater.capsules', { count: capCount, total: 4, pearls: this.pearlsFound })} · ${depthPart} · ${bestPart}`
        if(statusText !== this.hud.lastStatus)
        {
            this.hud.statusEl.textContent = statusText
            this.hud.lastStatus = statusText
        }
        if(metaText !== this.hud.lastMeta)
        {
            this.hud.metaEl.textContent = metaText
            this.hud.lastMeta = metaText
        }
    }

    // Perto do Abismo a luz cai e a nevoa fecha: de turquesa vai a quase preto
    updateAbyssLight()
    {
        const { lightIntensity, fogColorA, fogColorB, fogFarRatio } = this.game.dayCycles.properties
        if(!fogColorA.overrideValue)
            return

        const { x, z } = this.game.player.position
        const distance = Math.hypot(x - ABYSS.x, z - ABYSS.z)
        const depth = THREE.MathUtils.smoothstep(ABYSS.radius * 1.5 - distance, 0, ABYSS.radius * 1.5 - ABYSS.core)

        lightIntensity.overrideValue = THREE.MathUtils.lerp(1.45, 0.6, depth)
        fogColorA.overrideValue.set('#2a9db3').lerp(this.abyssFogA, depth)
        fogColorB.overrideValue.set('#06294a').lerp(this.abyssFogB, depth)
        fogFarRatio.overrideValue = THREE.MathUtils.lerp(0.62, 0.5, depth)
    }

    update()
    {
        this.abyssFogA ??= new THREE.Color('#0c3a58')
        this.abyssFogB ??= new THREE.Color('#020b1c')

        const t = this.game.ticker.elapsedScaled
        const dt = Math.min(0.05, this.game.ticker.delta || 0.016)
        this.timeUniform.value = t

        if(this.bumpCooldown > 0) this.bumpCooldown = Math.max(0, this.bumpCooldown - dt)
        if(this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt)

        this.kelpForest.update()
        this.marineLife.update()
        this.updateAbyssLight()

        if(this.returnHalo)
        {
            this.returnHalo.position.y = this.beaconBaseY + 6.5 + Math.sin(t * 2.0) * 0.35
            this.returnHalo.rotation.z = t * 0.65
        }

        for(const c of this.capsules)
        {
            c.orb.position.y = c.baseY + Math.sin(t * 1.6 + c.phase) * 0.28
            c.orb.rotation.y = t * 0.8 + c.phase
        }

        // Sonar ativo expansivo + destaque nos alvos
        if(this.sonarPingTimer > 0)
        {
            this.sonarPingTimer = Math.max(0, this.sonarPingTimer - dt)
            const p = 1 - this.sonarPingTimer / 1.8
            this.sonarMesh.scale.setScalar(1 + p * 54)
            this.sonarMesh.visible = this.sonarPingTimer > 0.04
        }
        if(this.hud?.sonarBtn)
        {
            const isCooling = this.sonarPingTimer > 0
            if(isCooling !== this.hud.wasCooling)
            {
                this.hud.sonarBtn.classList.toggle('is-cooling', isCooling)
                this.hud.wasCooling = isCooling
            }
        }

        // 5 Amêijoas Gigantes com Pérolas
        const playerPos = this.game.player.position
        for(const cl of this.pearls)
        {
            if(!cl.collected && playerPos.distanceTo(cl.pos) < 4.6)
            {
                cl.collected = true
                this.pearlsFound++
                this.sounds.capsule.play()
                if(this.game.world?.confetti)
                    this.game.world.confetti.pop(cl.pos.clone().setY(cl.pos.y + 1.2))
                this.game.notifications?.show(
                    /* html */`<div class="discovery">${this.game.i18n.t('underwater.pearl.found', { count: this.pearlsFound })}</div>`,
                    'discovery',
                    3.6,
                    null,
                    `uw-pearl-${this.pearlsFound}`
                )
            }
            const targetOpen = cl.collected ? 0.95 : (playerPos.distanceTo(cl.pos) < 8.5 ? 0.45 : 0.12)
            cl.openRatio += (targetOpen - cl.openRatio) * Math.min(1, dt * 6)
            cl.upperPivot.rotation.x = -cl.openRatio
            cl.pearl.visible = !cl.collected
            if(!cl.collected)
                cl.pearl.scale.setScalar(this.sonarPingTimer > 0 ? 1.35 + Math.sin(t * 8) * 0.18 : 1.0)
        }

        updateCourse(this, t, playerPos)

        this.updateHud()
    }
}
