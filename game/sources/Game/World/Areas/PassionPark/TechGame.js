import * as THREE from 'three/webgpu'
import { color, Fn, sin, uv, vec4 } from 'three/tsl'
import { InteractivePoints } from '../../../InteractivePoints.js'
import { MeshDefaultMaterial } from '../../../Materials/MeshDefaultMaterial.js'

const _push = new THREE.Vector3()
const _tgtPos = new THREE.Vector3()
const _mid = new THREE.Vector3()
const _beamDir = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)

/**
 * Minijogo Hub Tech & Engenharia: metodos mesclados no prototype de PassionParkArea (this = a area).
 */
export const techMethods = {
    // ========================================================================
    // 2. HUB TECH & ENGENHARIA (54, 0, -10) — Marquise, Fibras & Holo Core
    // ========================================================================
    setTechArena()
    {
        const cx = 54
        const cz = -10

        const standbyMat = this.glowMat('#facc15', 1.6)
        const onlineMat = this.glowMat('#22d3ee', 2.2)

        // Terraco High-Tech em ardósia escura com borda luminosa
        const pad = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 8.2), this.palette.steel)
        pad.position.set(cx, 0.04, cz)
        pad.receiveShadow = true
        this.parkGroup.add(pad)
        const padRim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.05, 8.4), this.palette.dark)
        padRim.position.set(cx, 0.025, cz)
        this.parkGroup.add(padRim)

        // Marquise Arquitetonica em Arco de Aco & Vidro sobre a estacao central
        const canopy = new THREE.Group()
        for(const sx of [ -2.7, 2.7 ])
        {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), this.palette.dark)
            col.position.set(sx, 1.6, -0.8)
            canopy.add(col)
        }
        const roofFrame = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.14, 3.0), this.palette.steel)
        roofFrame.position.set(0, 3.25, -0.7)
        canopy.add(roofFrame)
        const roofGlass = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.3), this.palette.techGlass)
        roofGlass.position.set(0, 3.29, -0.7)
        canopy.add(roofGlass)
        this.addStatic(canopy, cx, 0.08, cz, [
            { shape: 'cuboid', parameters: [ 0.16, 1.6, 0.16 ], position: { x: -2.7, y: 1.6, z: -0.8 } },
            { shape: 'cuboid', parameters: [ 0.16, 1.6, 0.16 ], position: { x:  2.7, y: 1.6, z: -0.8 } },
        ])

        // Holo Data Core giratorio acima da marquise
        const holoOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), standbyMat)
        holoOrb.position.set(cx, 4.35, cz - 0.7)
        this.parkGroup.add(holoOrb)

        // Estacao Dev central
        const desk = new THREE.Group()
        const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.09, 1.0), this.palette.wood)
        top.position.y = 0.88
        desk.add(top)
        for(const lx of [ -0.96, 0.96 ])
        {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.82), this.palette.dark)
            leg.position.set(lx, 0.44, 0)
            desk.add(leg)
        }
        const monitor = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.76, 0.06), this.palette.dark)
        monitor.position.set(0, 1.40, -0.22)
        desk.add(monitor)
        const screenMat = new THREE.MeshBasicNodeMaterial()
        screenMat.outputNode = Fn(() =>
        {
            const line = sin(uv().y.mul(36.0)).mul(0.5).add(0.5)
            return vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color('#38bdf8').mul(line.mul(0.75).add(0.45)).mul(1.5)), 1)
        })()
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.64), screenMat)
        screen.position.set(0, 1.40, -0.185)
        desk.add(screen)
        this.addStatic(desk, cx - 0.4, 0.08, cz - 0.8, [
            { shape: 'cuboid', parameters: [ 1.1, 0.85, 0.52 ], position: { x: 0, y: 0.85, z: 0 } }
        ])

        // Antena de telemetria rotativa
        const dishGroup = new THREE.Group()
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.7, 10), this.palette.silver)
        mast.position.y = 0.85
        dishGroup.add(mast)
        const dishHead = new THREE.Group()
        dishHead.position.y = 1.75
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.15, 0.42, 16), this.palette.ivory)
        bowl.rotation.x = Math.PI * 0.32
        dishHead.add(bowl)
        dishGroup.add(dishHead)
        this.addStatic(dishGroup, cx + 1.6, 0.08, cz - 0.9, [
            { shape: 'cuboid', parameters: [ 0.55, 1.1, 0.55 ], position: { x: 0, y: 1.1, z: 0 } }
        ])

        // 4 Torres de servidor + trilhas de fibra optica no chao que acendem em ciano
        const nodeCoords = [
            [ cx - 4.1, cz - 3.6 ],
            [ cx + 4.1, cz - 3.6 ],
            [ cx - 4.1, cz + 3.6 ],
            [ cx + 4.1, cz + 3.6 ],
        ]
        const nodes = []
        for(const [ nx, nz ] of nodeCoords)
        {
            const tower = new THREE.Group()
            const rack = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.35, 0.9), this.palette.dark)
            rack.position.y = 1.17
            tower.add(rack)
            const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.10, 0.92), standbyMat)
            stripe.position.y = 1.45
            tower.add(stripe)
            const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.68), standbyMat)
            beacon.position.y = 2.48
            tower.add(beacon)

            this.addStatic(tower, nx, 0, nz, [
                { shape: 'cuboid', parameters: [ 0.55, 1.2, 0.48 ], position: { x: 0, y: 1.2, z: 0 } }
            ])

            // Conduto de fibra optica ligando torre ao centro
            const dx = nx - cx
            const dz = nz - cz
            const len = Math.hypot(dx, dz)
            const conduit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, len), standbyMat)
            conduit.position.set(cx + dx * 0.5, 0.095, cz + dz * 0.5)
            conduit.rotation.y = Math.atan2(dx, dz)
            this.parkGroup.add(conduit)

            nodes.push({ pos: new THREE.Vector3(nx, 0, nz), beacon, stripe, conduit, online: false })
        }

        const holoCenter = new THREE.Vector3(cx, 4.35, cz - 0.7)
        const targetMat = this.glowMat('#38bdf8', 2.6)

        // 2 Feixes laser vermelhos de Firewall varrendo a arena durante o Overclock
        const laserMat = this.glowMat('#ef4444', 2.4)
        const sweepers = [ 0, Math.PI ].map((offset) =>
        {
            const pivot = new THREE.Group()
            pivot.position.set(cx, 0.62, cz - 0.7)
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 6.2), laserMat)
            bar.position.z = 3.2
            pivot.add(bar)
            pivot.visible = false
            this.parkGroup.add(pivot)
            return { mesh: pivot, offset }
        })

        // Feixe vivo conectando o Holo Core ao no-alvo atual
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), targetMat)
        beam.visible = false
        this.parkGroup.add(beam)

        // 2 Orbs Glitch nos flancos para Ondas 2 e 3
        const glitchMat = this.glowMat('#e879f9', 2.3)
        const glitchCoords = [ [ cx - 2.6, cz + 2.9 ], [ cx + 2.6, cz + 2.9 ] ]
        const glitches = glitchCoords.map(([ gx, gz ]) =>
        {
            const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glitchMat)
            mesh.position.set(gx, 0.9, gz)
            mesh.visible = false
            this.parkGroup.add(mesh)
            return { pos: new THREE.Vector3(gx, 0.9, gz), mesh }
        })

        this.tech = {
            dishHead, holoOrb, holoCenter, nodes, sweepers, beam, glitches,
            onlineCount: 0, standbyMat, onlineMat, targetMat
        }

        this.game.interactivePoints.create(
            new THREE.Vector3(cx, 1.5, cz + 1.3),
            () => this.game.i18n.t('prompt.park.techReboot'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                if(this.active?.id === 'tech') return
                this.startTechGame()
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'surface'
        )
    },

    startTechGame()
    {
        this.tech.onlineCount = 0
        this.tech.holoOrb.material = this.tech.standbyMat
        for(const n of this.tech.nodes)
        {
            n.online = false
            n.beacon.material = this.tech.standbyMat
            n.stripe.material = this.tech.standbyMat
            n.conduit.material = this.tech.standbyMat
        }
        for(const sw of this.tech.sweepers) sw.mesh.visible = true
        this.game.dayCycles?.override?.start({ progress: 0.86, fogNearRatio: 0.72, fogFarRatio: 1.25 }, 0.8)
        this.skyOverrideActive = true

        const t = (key, params) => this.game.i18n.t(key, params)
        this.startGameCommon({
            id: 'tech',
            icon: '⚡',
            title: t('park.tech.title'),
            scoreLabel: t('park.arcade.wave'),
            comboLabel: t('park.arcade.combo'),
            center: new THREE.Vector3(54, 0, -10),
            timeLeft: 28,
            score: 0,
            wave: 1,
            waveStep: 0,
            waveTargets: [ 4, 5, 6 ],
            sweeperAngle: 0,
            zapCooldown: 0,
            targetType: 'node',
            targetIdx: 0,
            hint: t('park.tech.hint')
        })
        this.pickNextTechTarget()
    },

    pickNextTechTarget()
    {
        if(!this.active || this.active.id !== 'tech') return
        const poolCount = this.active.wave >= 2 ? 6 : 4
        let nextIdx = (this.active.targetIdx + 1 + Math.floor(Math.random() * (poolCount - 1))) % poolCount
        this.active.targetIdx = nextIdx
        this.active.targetType = nextIdx < 4 ? 'node' : 'glitch'

        for(let i = 0; i < this.tech.nodes.length; i++)
        {
            const n = this.tech.nodes[i]
            const isTarget = this.active.targetType === 'node' && i === nextIdx
            const m = isTarget ? this.tech.targetMat : (n.online ? this.tech.onlineMat : this.tech.standbyMat)
            n.beacon.material = m
            n.stripe.material = m
            n.conduit.material = m
        }
        for(let g = 0; g < this.tech.glitches.length; g++)
        {
            this.tech.glitches[g].mesh.visible = (this.active.targetType === 'glitch' && nextIdx - 4 === g)
        }
    },

    updateTech(t, dt, playerPos, arrowTarget)
    {
        if(this.tech)
        {
            this.tech.dishHead.rotation.y = Math.sin(t * 0.55) * 0.85
            this.tech.holoOrb.rotation.y = t * (this.active?.id === 'tech' ? 3.2 : (this.tech.onlineCount === 4 ? 2.1 : 0.75))
            this.tech.holoOrb.rotation.x = Math.sin(t * 0.9) * 0.35
            this.tech.holoOrb.position.y = 4.35 + Math.sin(t * 2.0) * 0.16

            const isTechPlay = this.active?.id === 'tech' && this.active.phase === 'playing'
            if(isTechPlay)
            {
                const a = this.active
                a.timeLeft = Math.max(0, a.timeLeft - dt)
                if(a.zapCooldown > 0) a.zapCooldown = Math.max(0, a.zapCooldown - dt)

                const speed = a.wave === 1 ? 0.55 : (a.wave === 2 ? 0.85 : 1.15)
                a.sweeperAngle += dt * speed

                // Atualizar lasers vermelhos & checar colisao
                for(const sw of this.tech.sweepers)
                {
                    const ang = a.sweeperAngle + sw.offset
                    sw.mesh.rotation.y = ang
                    if(a.zapCooldown === 0)
                    {
                        const dirX = Math.sin(ang)
                        const dirZ = Math.cos(ang)
                        const relX = playerPos.x - 54
                        const relZ = playerPos.z - (-10 - 0.7)
                        const proj = relX * dirX + relZ * dirZ
                        const perp = Math.abs(relX * dirZ - relZ * dirX)
                        if(proj > 0.9 && proj < 6.4 && perp < 1.15)
                        {
                            a.zapCooldown = 1.4
                            a.combo = 1
                            a.timeLeft = Math.max(0, a.timeLeft - 2.0)
                            this.hud.playErrorBuzz()
                            this.hud.showToast(this.game.i18n.t('park.tech.firewall'), 'danger', 1100)
                            const body = this.game.physicalVehicle?.chassis?.physical?.body
                            if(body)
                            {
                                const push = _push.set(relX, 0.25, relZ).normalize().multiplyScalar(this.game.physicalVehicle.chassis.mass * 3.8)
                                body.applyImpulse({ x: push.x, y: push.y, z: push.z }, true)
                            }
                        }
                    }
                }

                // Alvo ativo & laser ciano do Holo Core
                const tgtPos = a.targetType === 'node'
                    ? _tgtPos.copy(this.tech.nodes[a.targetIdx].pos).setY(2.5)
                    : _tgtPos.copy(this.tech.glitches[a.targetIdx - 4].pos)
                arrowTarget = tgtPos

                const mid = _mid.copy(this.tech.holoCenter).add(tgtPos).multiplyScalar(0.5)
                const beamLen = this.tech.holoCenter.distanceTo(tgtPos)
                this.tech.beam.visible = true
                this.tech.beam.position.copy(mid)
                this.tech.beam.scale.set(1, beamLen, 1)
                this.tech.beam.quaternion.setFromUnitVectors(_up, _beamDir.copy(tgtPos).sub(this.tech.holoCenter).normalize())

                for(const g of this.tech.glitches)
                    if(g.mesh.visible) g.mesh.rotation.y = t * 4.0

                if(Math.hypot(playerPos.x - tgtPos.x, playerPos.z - tgtPos.z) < 2.8)
                {
                    if(a.targetType === 'node')
                        this.tech.nodes[a.targetIdx].online = true
                    const pts = 250 * a.combo
                    a.score += pts
                    a.combo = Math.min(4, a.combo + 1)
                    a.comboTimer = 5.0
                    a.waveStep++
                    this.hud.playComboHit(a.combo)
                    this.game.world?.confetti?.pop(tgtPos)

                    const need = a.waveTargets[a.wave - 1]
                    if(a.waveStep >= need)
                    {
                        if(a.wave >= 3)
                        {
                            a.score += Math.round(a.timeLeft * 40)
                            this.tech.holoOrb.material = this.tech.onlineMat
                            this.finishGame({
                                id: 'tech',
                                title: this.game.i18n.t('park.tech.title'),
                                score: a.score,
                                scoreText: `${a.score} pts`,
                                medal: 'gold',
                                color: '#22d3ee',
                                fxPos: this.tech.holoCenter.clone(),
                                summaryText: this.game.i18n.t('park.tech.wonSummary')
                            })
                            return false // aborta o update inteiro, como o return original
                        }
                        a.wave++
                        a.waveStep = 0
                        a.timeLeft += 8
                        this.hud.showToast(this.game.i18n.t('park.tech.nextWave', { wave: a.wave }), 'cyan', 1300)
                    }
                    else
                    {
                        this.hud.showToast(this.game.i18n.t('park.tech.nodeConnected', { pts }), 'gold', 900)
                    }
                    this.pickNextTechTarget()
                }

                this.hud.updateHud({
                    timeText: `${Math.ceil(a.timeLeft)}s`,
                    timeWarn: a.timeLeft < 10,
                    timeCrit: a.timeLeft < 5,
                    scoreText: `W${a.wave}/3 · ${a.score}`,
                    comboText: `x${a.combo}`,
                    comboHot: a.combo >= 3
                })

                if(a.timeLeft <= 0)
                {
                    const medal = a.wave >= 3 ? 'silver' : (a.wave >= 2 || a.score >= 1000 ? 'bronze' : 'none')
                    this.finishGame({
                        id: 'tech',
                        title: this.game.i18n.t('park.tech.title'),
                        score: a.score,
                        scoreText: `${a.score} pts`,
                        medal,
                        color: '#22d3ee',
                        fxPos: this.tech.holoCenter.clone(),
                        summaryText: this.game.i18n.t('park.tech.waveSummary', { wave: a.wave })
                    })
                }
            }
            else if(!this.active)
            {
                for(const n of this.tech.nodes)
                {
                    if(!n.online && Math.hypot(playerPos.x - n.pos.x, playerPos.z - n.pos.z) < 3.2)
                    {
                        n.online = true
                        n.beacon.material = this.tech.onlineMat
                        n.stripe.material = this.tech.onlineMat
                        n.conduit.material = this.tech.onlineMat
                        this.tech.onlineCount++
                        this.sounds.step.play(this.tech.onlineCount)
                        if(this.tech.onlineCount === 4)
                        {
                            this.tech.holoOrb.material = this.tech.onlineMat
                            this.unlockChallenge('tech', n.pos.clone().setY(2.8))
                        }
                    }
                }
            }
        }

        return arrowTarget
    },
}
