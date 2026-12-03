import * as THREE from 'three/webgpu'
import { abs, color, float, fract, Fn, mix, positionWorld, sin, smoothstep, uv, vec2, vec4 } from 'three/tsl'
import { Game } from '../Game.js'
import { MeshDefaultMaterial } from '../Materials/MeshDefaultMaterial.js'

/**
 * Circuito Visual de Acrobacias (Superficie):
 * - Rampas esculpidas com trilhos luminosos e lip suave (sem enroscar pneus)
 * - Boost Pads Turbo ciano/ouro no chao com onda de choque ao atravessar
 * - Aros aereos luminosos rotativos (Golden Ring of Fire, Neon Tabletop, Sunset Hoops)
 * - Detector de manobras aereas ao vivo (MEGA AIR, 180/360 SPIN, ARO AEREO)
 */
export class StuntPark
{
    constructor()
    {
        this.game = Game.getInstance()
        this.group = new THREE.Group()
        this.game.scene.add(this.group)

        this.turboPads = []
        this.ramps = []
        this.hoops = []
        this.bursts = []

        this.airTime = 0
        this.wasAirborne = false
        this.maxAirY = 0
        this.airSpin = 0
        this.lastYaw = null
        this.hoopCombo = 0
        this.toastTimer = null

        this.setMaterials()
        this.setDomToast()
        this.setAirAura()
        this.buildParkZones()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 11)
    }

    mat(hex)
    {
        return new MeshDefaultMaterial({ colorNode: color(hex), hasWater: false, hasLightBounce: false })
    }

    glowMat(hex, mult = 1.85)
    {
        const m = new THREE.MeshBasicNodeMaterial()
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(mult)), 1))()
        return m
    }

    alphaGlowMat(hex, opacity = 0.65, mult = 1.9)
    {
        const m = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(mult)), opacity))()
        return m
    }

    setMaterials()
    {
        this.mats = {
            steel: this.mat('#334155'),
            dark: this.mat('#1e293b'),
            graphite: this.mat('#1a2030'),
            lane: this.mat('#cbd5e1'),
            ivory: this.mat('#f1f5f9'),
            orange: this.mat('#f97316'),
            gold: this.glowMat('#facc15', 2.0),
            cyan: this.glowMat('#22d3ee', 2.1),
            magenta: this.glowMat('#e879f9', 2.0),
            orangeGlow: this.glowMat('#fb923c', 2.0),
        }

    }

    setDomToast()
    {
        this.toastEl = document.createElement('div')
        this.toastEl.className = 'stunt-toast'
        document.body.appendChild(this.toastEl)
    }

    showToast(text, accent = 'gold', durationMs = 1750)
    {
        clearTimeout(this.toastTimer)
        this.toastEl.textContent = text
        this.toastEl.dataset.accent = accent
        this.toastEl.classList.remove('is-active')
        void this.toastEl.offsetWidth
        this.toastEl.classList.add('is-active')
        this.toastTimer = setTimeout(() =>
        {
            this.toastEl.classList.remove('is-active')
        }, durationMs)
    }

    playSynthChord(freqs, dur = 0.35, wave = 'triangle', peak = 0.10)
    {
        this.game.audio?.playSynthChord(freqs, { duration: dur, wave, peak, stagger: 0.045 })
    }

    setAirAura()
    {
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(1.4, 1.85, 28),
            this.alphaGlowMat('#fb923c', 0.72, 2.2)
        )
        ring.rotation.x = -Math.PI * 0.5
        ring.visible = false
        this.group.add(ring)
        this.airAura = ring
    }

    spawnBurst(pos, hexColor = '#facc15')
    {
        if(!this.burstGeo)
            this.burstGeo = new THREE.RingGeometry(0.9, 1.35, 28)
        if(!this.burstMats)
            this.burstMats = new Map()

        let mat = this.burstMats.get(hexColor)
        if(!mat)
        {
            mat = this.alphaGlowMat(hexColor, 0.85, 2.2)
            this.burstMats.set(hexColor, mat)
        }

        const ring = new THREE.Mesh(this.burstGeo, mat)
        ring.rotation.x = -Math.PI * 0.5
        ring.position.set(pos.x, Math.max(0.18, pos.y), pos.z)
        this.group.add(ring)
        this.bursts.push({ ring, age: 0, maxAge: 1.1 })
    }

    // Setas turbo em coordenadas de MUNDO: a fase depende da distância percorrida ao longo do sentido de
    // tráfego (metros) e do afastamento da linha central, então pad e rampa na mesma linha formam um fluxo
    // contínuo, sem quebra na emenda. Material em cache por linha (sentido + ponto da linha central).
    chevronMat(dirX, dirZ, cx, cz)
    {
        const key = `${dirX.toFixed(3)}|${dirZ.toFixed(3)}|${(cx * Math.abs(dirZ)).toFixed(2)}|${(cz * Math.abs(dirX)).toFixed(2)}`
        this.chevronCache ??= new Map()
        if(this.chevronCache.has(key))
            return this.chevronCache.get(key)

        const period = 0.95 // metros entre chevrons
        const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide })
        mat.outputNode = Fn(() =>
        {
            const rel = positionWorld.xz.sub(vec2(cx, cz))
            const along = rel.x.mul(dirX).add(rel.y.mul(dirZ))
            const lateral = abs(rel.x.mul(dirZ).sub(rel.y.mul(dirX)))
            const f = fract(along.add(lateral.mul(0.55)).div(period).sub(this.game.ticker.elapsedScaledUniform.mul(1.1)))
            const stroke = smoothstep(0, 0.03, f).mul(smoothstep(0.15, 0.11, f))
            const trail = smoothstep(0.55, 0.15, f).mul(0.18)
            const edge = smoothstep(0.47, 0.4, abs(uv().x.sub(0.5)))
            const alpha = stroke.mul(mix(float(0.45), float(1), f.div(0.15))).add(trail).mul(edge).mul(0.9).min(1)
            alpha.lessThan(0.01).discard()
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#8be9f7').mul(1.35)), alpha)
        })()
        this.chevronCache.set(key, mat)
        return mat
    }

    // landing = true: rampa de pouso (trafego desce o declive; setas e catraca invertidas)
    addRamp(x, z, yaw, width = 3.8, length = 5.4, height = 1.65, railMat = this.mats.orangeGlow, landing = false)
    {
        const slopeAngle = Math.atan2(height, length)
        const slopeLen = Math.hypot(length, height)
        const halfT = 0.12
        const deckY = height * 0.5 - halfT * Math.cos(slopeAngle)
        const deckZ = halfT * Math.sin(slopeAngle)

        const model = new THREE.Group()
        model.position.set(x, 0, z)
        model.rotation.y = yaw

        // Corpo em cunha totalmente fechado por baixo/atras/laterais (impossivel enroscar sob a rampa)
        const wedgeShape = new THREE.Shape()
        wedgeShape.moveTo(-length * 0.495, 0)
        wedgeShape.lineTo(length * 0.495, 0)
        wedgeShape.lineTo(length * 0.495, Math.max(0.1, height - 0.04))
        wedgeShape.closePath()

        const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
            depth: width - 0.08,
            bevelEnabled: false,
        })
        wedgeGeo.translate(0, 0, -(width - 0.08) * 0.5)
        wedgeGeo.rotateY(-Math.PI * 0.5)
        const wedgeMesh = new THREE.Mesh(wedgeGeo, this.mats.steel)
        wedgeMesh.castShadow = true
        wedgeMesh.receiveShadow = true
        model.add(wedgeMesh)

        // Faixa traseira de alerta indicando parede solida de sentido unico
        const rearWarning = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.20, 0.06), railMat)
        rearWarning.position.set(0, height * 0.55, length * 0.5)
        model.add(rearWarning)

        // Rampa principal inclinada com entrada rente ao chao (top face y=0 na frente)
        const deck = new THREE.Mesh(new THREE.BoxGeometry(width, halfT * 2, slopeLen), this.mats.graphite)
        deck.position.set(0, deckY, deckZ)
        deck.rotation.x = -slopeAngle
        deck.castShadow = true
        deck.receiveShadow = true
        model.add(deck)

        // Linhas de pista finas + setas direcionais + friso de aço no topo + trilhos de aço com fio de luz
        for(const side of [ -1, 1 ])
        {
            const lane = new THREE.Mesh(new THREE.BoxGeometry(0.045, halfT * 2 + 0.012, slopeLen * 0.94), this.mats.lane)
            lane.position.set(side * width * 0.3, deckY, deckZ)
            lane.rotation.x = -slopeAngle
            model.add(lane)
        }

        const coping = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, width * 0.98, 16), this.mats.steel)
        coping.rotation.z = Math.PI * 0.5
        coping.position.set(0, height + 0.01, length * 0.5 - 0.04)
        model.add(coping)

        const travel = landing ? -1 : 1
        const arrowOverlay = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.5, slopeLen * 0.9), this.chevronMat(Math.sin(yaw) * travel, Math.cos(yaw) * travel, x, z))
        arrowOverlay.position.set(0, height * 0.5 + 0.02 * Math.cos(slopeAngle), 0)
        arrowOverlay.rotation.x = -Math.PI * 0.5 - slopeAngle
        model.add(arrowOverlay)

        for(const side of [ -1, 1 ])
        {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, slopeLen * 0.98), this.mats.steel)
            rail.position.set(side * (width * 0.5 + 0.06), deckY + 0.04, deckZ)
            rail.rotation.x = -slopeAngle
            model.add(rail)

            // Fio de luz de acento no topo do trilho (a cor identifica a rampa)
            const accent = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, slopeLen * 0.98), railMat)
            accent.position.set(side * (width * 0.5 + 0.06), deckY + 0.185, deckZ)
            accent.rotation.x = -slopeAngle
            model.add(accent)
        }

        const qDeck = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -slopeAngle)
        this.ramps.push({ x, z, width, length, height, landing, dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(landing ? -1 : 1) })
        const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)

        this.game.objects.add(
            { model, parent: this.group, updateMaterials: false },
            {
                type: 'fixed',
                position: new THREE.Vector3(x, 0, z),
                rotation: qYaw,
                enabled: true,
                friction: 0.45,
                restitution: 0.05,
                colliders: [
                    // Trilhos laterais solidos: a rampa so e acessivel pela boca baixa (sentido unico)
                    ...[ -1, 1 ].map(side => ({
                        shape: 'cuboid',
                        parameters: [ 0.08, 0.2, slopeLen * 0.5 ],
                        position: { x: side * (width * 0.5 + 0.06), y: deckY + 0.1, z: deckZ },
                        quaternion: qDeck,
                    })),
                    // Superficie inclinada principal (top face flush y=0 na entrada)
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.5, halfT, slopeLen * 0.5 ],
                        position: { x: 0, y: deckY, z: deckZ },
                        quaternion: qDeck,
                        category: 'floor'
                    },
                    // 3 blocos solidos inscritos sob a rampa fechando traseira e laterais sem sobresair do declive
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.49, height * 0.33, length * 0.15 ],
                        position: { x: 0, y: height * 0.33, z: length * 0.35 },
                    },
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.49, height * 0.18, length * 0.30 ],
                        position: { x: 0, y: height * 0.18, z: length * 0.20 },
                    },
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.49, height * 0.075, length * 0.41 ],
                        position: { x: 0, y: height * 0.075, z: length * 0.09 },
                    }
                ]
            }
        )
    }

    addFlatDeck(x, z, yaw, width, length, height, railMat = this.mats.cyan)
    {
        const model = new THREE.Group()
        model.position.set(x, 0, z)
        model.rotation.y = yaw

        const baseH = Math.max(0.2, height - 0.14)
        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, baseH, length - 0.08), this.mats.dark)
        baseMesh.position.set(0, baseH * 0.5, 0)
        baseMesh.castShadow = true
        baseMesh.receiveShadow = true
        model.add(baseMesh)

        const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.26, length), this.mats.graphite)
        deck.position.set(0, height - 0.13, 0)
        deck.castShadow = true
        deck.receiveShadow = true
        model.add(deck)

        for(const side of [ -1, 1 ])
        {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, length), this.mats.steel)
            rail.position.set(side * (width * 0.5 + 0.06), height - 0.09, 0)
            model.add(rail)

            const accent = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, length), railMat)
            accent.position.set(side * (width * 0.5 + 0.06), height + 0.055, 0)
            model.add(accent)
        }

        const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        this.game.objects.add(
            { model, parent: this.group, updateMaterials: false },
            {
                type: 'fixed',
                position: new THREE.Vector3(x, 0, z),
                rotation: qYaw,
                enabled: true,
                friction: 0.45,
                colliders: [
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.5, 0.13, length * 0.5 ],
                        position: { x: 0, y: height - 0.13, z: 0 },
                        category: 'floor'
                    },
                    // Bloco solido fechando toda a base sob o deck do tabletop
                    {
                        shape: 'cuboid',
                        parameters: [ width * 0.49, baseH * 0.5, length * 0.49 ],
                        position: { x: 0, y: baseH * 0.5, z: 0 },
                    }
                ]
            }
        )
    }

    addTurboPad(x, z, yaw, width = 3.2, length = 4.4)
    {
        const g = new THREE.Group()
        g.position.set(x, 0.06, z)
        g.rotation.y = yaw

        const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.3, 0.05, length + 0.3), this.mats.graphite)
        g.add(frame)

        const pad = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.62, length), this.chevronMat(Math.sin(yaw), Math.cos(yaw), x, z))
        pad.rotation.x = -Math.PI * 0.5
        pad.position.y = 0.035
        g.add(pad)

        this.group.add(g)
        const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).normalize()
        this.turboPads.push({ pos: new THREE.Vector3(x, 0, z), dir, cooldown: 0 })
    }

    addStuntHoop(x, y, z, yaw, radius = 2.6, hexColor = '#facc15', labelKey = 'stunt.turboHoop')
    {
        const mat = this.glowMat(hexColor, 2.1)
        const group = new THREE.Group()
        group.position.set(x, y, z)
        group.rotation.y = yaw

        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.20, 10, 32), mat)
        group.add(ring)

        // 4 marcadores estelares girando ao redor do aro
        const orbGeo = new THREE.OctahedronGeometry(0.28, 0)
        for(let i = 0; i < 4; i++)
        {
            const a = (i / 4) * Math.PI * 2
            const marker = new THREE.Mesh(orbGeo, mat)
            marker.position.set(Math.cos(a) * (radius + 0.42), Math.sin(a) * (radius + 0.42), 0)
            ring.add(marker)
        }

        this.group.add(group)
        this.hoops.push({ group, ring, pos: new THREE.Vector3(x, y, z), radius, hexColor, labelKey, cooldown: 0 })
    }

    buildParkZones()
    {
        // ====================================================================
        // 1. ARENA ACROBATICA DO LESTE (39, 0, 10) — Rampa Dupla + Ring of Fire
        // ====================================================================
        this.addTurboPad(28.2, 10.0, Math.PI * 0.5, 3.2, 4.0)
        this.addRamp(33.0, 10.0, Math.PI * 0.5, 4.0, 5.6, 1.75, this.mats.orangeGlow)
        this.addRamp(45.0, 10.0, -Math.PI * 0.5, 4.0, 5.6, 1.75, this.mats.gold, true) // pouso
        this.addStuntHoop(39.0, 4.4, 10.0, Math.PI * 0.5, 2.75, '#facc15', 'stunt.ringOfFire')

        // Aro lateral ciano para salto em diagonal (em frente aos distritos sul/norte)
        this.addTurboPad(39.0, 23.4, Math.PI, 3.2, 3.8)
        this.addRamp(39.0, 18.6, Math.PI, 3.8, 5.4, 1.60, this.mats.cyan)
        this.addStuntHoop(39.0, 3.9, 14.0, 0, 2.4, '#22d3ee', 'stunt.turboHoop')

        // ====================================================================
        // 2. PISTA DE TESTES (39, 0, -13) — tabletop entre Agro e Tech, fora do anel cronologico
        //    (antes ficava em (-59, -34), entre Carreira e Lab; ver docs/05-Mapas.md)
        // ====================================================================
        this.addTurboPad(39.0, -2.0, Math.PI, 3.2, 3.8)
        this.addRamp(39.0, -6.9, Math.PI, 3.8, 5.8, 1.75, this.mats.magenta)
        this.addFlatDeck(39.0, -13.0, 0, 3.8, 6.8, 1.75, this.mats.magenta)
        this.addRamp(39.0, -19.1, 0, 3.8, 5.8, 1.75, this.mats.cyan, true) // pouso
        this.addStuntHoop(39.0, 4.2, -13.0, 0, 2.45, '#e879f9', 'stunt.tabletopHoop')

        // ====================================================================
        // 3. SALTO POR DO SOL SUDOESTE (-33, 0, 17.5) — Rampa Seca + Duplo Aro
        // ====================================================================
        this.addTurboPad(-33.0, 22.6, Math.PI, 3.2, 3.8)
        this.addRamp(-33.0, 17.8, Math.PI, 3.8, 5.6, 1.65, this.mats.orangeGlow)
        this.addStuntHoop(-33.0, 3.7, 12.8, 0, 2.45, '#fb923c', 'stunt.coastalJump')
        this.addStuntHoop(-33.0, 4.2, 9.2, 0, 2.55, '#34cfc4', 'stunt.doubleHoop')
    }

    update()
    {
        if(this.game.worldManager?.isUnderwater)
        {
            if(this.airAura) this.airAura.visible = false
            return
        }

        const pv = this.game.physicalVehicle
        const playerPos = this.game.player?.position
        if(!pv || !playerPos) return

        const t = this.game.ticker.elapsedScaled
        const dt = Math.min(0.05, this.game.ticker.delta || 0.016)

        // Ondas de choque expansivas
        for(let i = this.bursts.length - 1; i >= 0; i--)
        {
            const b = this.bursts[i]
            b.age += dt
            const p = b.age / b.maxAge
            if(p >= 1)
            {
                this.group.remove(b.ring)
                this.bursts.splice(i, 1)
                continue
            }
            b.ring.scale.setScalar(1 + p * 8.5)
            b.ring.visible = p < 0.92
        }

        // Rampas de sentido unico (catraca): sobre o deck, anula a velocidade contra o sentido das setas.
        // Da para parar e acelerar de novo, mas nao descer nem atravessar no sentido contrario.
        {
            const body = pv.chassis?.physical?.body
            if(body && pv.wheels?.inContactCount > 0) // so com rodas no chao/deck (nunca em voo)
            {
                for(const r of this.ramps)
                {
                    const dx = playerPos.x - r.x, dz = playerPos.z - r.z
                    const lz = dx * r.dir.x + dz * r.dir.z                    // ao longo do sentido de trafego
                    const lx = dx * r.dir.z - dz * r.dir.x                    // lateral
                    if(Math.abs(lx) > r.width * 0.5 || Math.abs(lz) > r.length * 0.5)
                        continue
                    // Altura do deck sob o carro (sobe no sentido de trafego na decolagem, desce no pouso);
                    // o chassi fica ~1.1 acima do apoio: so age se estiver de fato sobre o deck
                    const t = lz / r.length + 0.5
                    const deckHeight = r.height * (r.landing ? 1 - t : t)
                    if(playerPos.y - deckHeight > 1.6 || deckHeight < 0.15)
                        continue
                    const v = body.linvel()
                    const along = v.x * r.dir.x + v.z * r.dir.z
                    if(along < 0)
                        body.setLinvel({ x: v.x - r.dir.x * along, y: Math.max(v.y, 0), z: v.z - r.dir.z * along }, true)
                    break
                }
            }
        }

        // Boost Turbo Pads direcionais no chao (dispara apenas alinhado com o sentido da rampa)
        for(const pad of this.turboPads)
        {
            if(pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt)
            if(pad.cooldown === 0 && Math.hypot(playerPos.x - pad.pos.x, playerPos.z - pad.pos.z) < 2.5 && playerPos.y < 1.8)
            {
                const alignedForward = pv.forward.dot(pad.dir) > 0.20 || pv.direction.dot(pad.dir) > 0.25
                if(!alignedForward)
                    continue

                pad.cooldown = 1.2
                const body = pv.chassis?.physical?.body
                if(body && pv.xzSpeed < 27)
                {
                    const impulse = pad.dir.clone().multiplyScalar(pv.chassis.mass * 9.5)
                    body.applyImpulse({ x: impulse.x, y: pv.chassis.mass * 0.9, z: impulse.z }, true)
                }
                this.spawnBurst(pad.pos, '#22d3ee')
                this.playSynthChord([ 440, 659.25, 880 ], 0.25, 'sawtooth', 0.075)
                this.showToast(this.game.i18n.t('stunt.turbo'), 'cyan', 950)
            }
        }

        // Aros aereos giratorios + pontuacao
        for(const h of this.hoops)
        {
            if(h.cooldown > 0) h.cooldown = Math.max(0, h.cooldown - dt)
            h.ring.rotation.z = t * 1.35
            if(h.cooldown === 0 && playerPos.distanceTo(h.pos) < h.radius + 1.05)
            {
                h.cooldown = 2.0
                this.hoopCombo++
                this.spawnBurst(h.pos, h.hexColor)
                this.game.world?.confetti?.pop(h.pos.clone())
                this.playSynthChord([ 523.25, 659.25, 783.99, 1046.5 ], 0.38, 'triangle', 0.12)
                const baseLabel = this.game.i18n.t(h.labelKey)
                this.showToast(this.hoopCombo > 1 ? `${baseLabel} x${this.hoopCombo}` : baseLabel, 'gold', 1500)
            }
        }

        // Detector ao vivo de manobras aereas (tempo no ar + rotacao yaw)
        const inAir = pv.wheels.inContactCount === 0 && playerPos.y > 1.22
        if(inAir)
        {
            if(!this.wasAirborne)
            {
                this.wasAirborne = true
                this.airTime = 0
                this.maxAirY = playerPos.y
                this.airSpin = 0
                this.lastYaw = pv.yRotation
            }
            this.airTime += dt
            this.maxAirY = Math.max(this.maxAirY, playerPos.y)
            if(this.lastYaw !== null)
            {
                let dYaw = pv.yRotation - this.lastYaw
                while(dYaw > Math.PI) dYaw -= Math.PI * 2
                while(dYaw < -Math.PI) dYaw += Math.PI * 2
                this.airSpin += dYaw
            }
            this.lastYaw = pv.yRotation

            if(this.airAura)
            {
                this.airAura.visible = this.airTime > 0.22
                this.airAura.position.set(playerPos.x, 0.14, playerPos.z)
                this.airAura.rotation.z = t * 4.5
                this.airAura.scale.setScalar(1 + Math.min(0.6, this.airTime * 0.35))
            }
        }
        else if(this.wasAirborne && pv.wheels.inContactCount >= 2)
        {
            if(this.airTime >= 0.48 && !this.ignoreNextJump)
            {
                const absSpin = Math.abs(this.airSpin)
                let label = this.game.i18n.t('stunt.cleanJump', { time: this.airTime.toFixed(1) })
                let pts = Math.round(this.airTime * 300)
                if(absSpin >= 4.4)
                {
                    pts += 800
                    label = this.game.i18n.t('stunt.spin360', { pts })
                }
                else if(absSpin >= 2.3)
                {
                    pts += 450
                    label = this.game.i18n.t('stunt.spin180', { pts })
                }
                else if(this.airTime >= 1.25 || this.maxAirY >= 3.8)
                {
                    pts += 500
                    label = this.game.i18n.t('stunt.megaAir', { time: this.airTime.toFixed(1), pts })
                }
                this.spawnBurst(playerPos, '#f97316')
                this.game.world?.confetti?.pop(playerPos.clone().setY(playerPos.y + 1.4))
                this.playSynthChord([ 440, 554.37, 659.25 ], 0.32, 'triangle', 0.11)
                this.showToast(label, 'gold', 1750)
            }
            this.ignoreNextJump = false
            this.wasAirborne = false
            this.airTime = 0
            this.hoopCombo = 0
            if(this.airAura) this.airAura.visible = false
        }
        else
        {
            if(this.airAura) this.airAura.visible = false
        }
    }
}
