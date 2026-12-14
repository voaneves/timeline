import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../../InteractivePoints.js'

/**
 * Minijogo Praca Negocios & Estrategia: metodos mesclados no prototype de PassionParkArea (this = a area).
 */
export const bizMethods = {
    // ========================================================================
    // 3. PRACA NEGOCIOS & ESTRATEGIA (56, 0, 22) — Travertino, Skyline & Marcos
    // ========================================================================
    setBusinessArena()
    {
        const cx = 56
        const cz = 22

        // Praca circular executiva em travertino com anel dourado
        const plazaOuter = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.2, 0.08, 32), this.palette.travertine)
        plazaOuter.position.set(cx, 0.04, cz)
        plazaOuter.receiveShadow = true
        this.parkGroup.add(plazaOuter)

        const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.07, 8, 36), this.palette.agroGold)
        plazaRing.rotation.x = Math.PI * 0.5
        plazaRing.position.set(cx, 0.085, cz)
        this.parkGroup.add(plazaRing)

        // 6 Balizadores luminosos modernos ao redor da praca
        for(let i = 0; i < 6; i++)
        {
            const a = (i / 6) * Math.PI * 2 + 0.25
            const bx = cx + Math.cos(a) * 6.5
            const bz = cz + Math.sin(a) * 6.5
            const bol = new THREE.Group()
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.85, 10), this.palette.dark)
            post.position.y = 0.42
            bol.add(post)
            const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), this.palette.warmBulb)
            lamp.position.y = 0.90
            bol.add(lamp)
            this.addStatic(bol, bx, 0, bz, [
                { shape: 'cylinder', parameters: [ 0.45, 0.16 ], position: { x: 0, y: 0.45, z: 0 } }
            ])
        }

        // Mini Skyline em Vidro Azul & Ouro ao fundo da praca
        const skyline = new THREE.Group()
        const towerSpecs = [
            { x: -1.5, h: 2.8, w: 0.9, mat: this.palette.techGlass },
            { x:  0.0, h: 4.1, w: 1.05, mat: this.palette.ivory },
            { x:  1.4, h: 3.3, w: 0.9, mat: this.palette.techGlass },
        ]
        for(const ts of towerSpecs)
        {
            const b = new THREE.Mesh(new THREE.BoxGeometry(ts.w, ts.h, ts.w * 0.85), ts.mat)
            b.position.set(ts.x, ts.h * 0.5 + 0.18, 0)
            skyline.add(b)
            const cap = new THREE.Mesh(new THREE.BoxGeometry(ts.w * 1.05, 0.12, ts.w * 0.9), this.palette.agroGold)
            cap.position.set(ts.x, ts.h + 0.24, 0)
            skyline.add(cap)
        }
        const skyBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.5), this.palette.steel)
        skyBase.position.y = 0.09
        skyline.add(skyBase)
        skyline.rotation.y = -0.35
        this.addStatic(skyline, cx + 1.4, 0.08, cz - 2.6, [
            { shape: 'cuboid', parameters: [ 2.2, 1.6, 0.8 ], position: { x: 0, y: 1.6, z: 0 } }
        ])

        // Grafico 3D de barras que crescem conforme os marcos sao coletados
        const chart = new THREE.Group()
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.26, 1.7), this.palette.stone)
        plinth.position.y = 0.13
        chart.add(plinth)

        const barHeights = [ 0.9, 1.35, 1.8, 2.3, 2.85 ]
        const barMats = [ this.palette.navy, this.palette.navy, this.palette.teal, this.palette.teal, this.palette.agroGold ]
        const bars = []
        for(let i = 0; i < barHeights.length; i++)
        {
            const h = barHeights[i]
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.56, h, 0.56), barMats[i])
            bar.position.set(-1.5 + i * 0.75, 0.26, 0)
            bar.scale.y = 0.25
            chart.add(bar)
            bars.push({ mesh: bar, fullH: h, scaleY: 0.25, targetScaleY: 0.25 })
        }

        const arrowMat = this.glowMat('#ffe066', 2.0)
        const arrow = new THREE.Group()
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.18), arrowMat)
        shaft.rotation.z = -Math.PI * 0.32
        arrow.add(shaft)
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 8), arrowMat)
        tip.rotation.z = -Math.PI * 0.32
        tip.position.set(0.42, 0.28, 0)
        arrow.add(tip)
        arrow.position.set(1.45, 3.2, 0)
        chart.add(arrow)
        chart.rotation.y = -0.35
        this.addStatic(chart, cx - 0.6, 0.08, cz + 0.4, [
            { shape: 'cuboid', parameters: [ 2.3, 1.4, 0.85 ], position: { x: 0, y: 1.4, z: 0 } }
        ])

        // Pedestal + Maleta Executiva
        const stand = new THREE.Group()
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.8, 12), this.palette.stone)
        base.position.y = 0.4
        stand.add(base)
        const brief = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.28), this.palette.leather)
        brief.position.y = 1.12
        stand.add(brief)
        this.addStatic(stand, cx - 2.9, 0.08, cz + 1.8, [
            { shape: 'cuboid', parameters: [ 0.52, 0.72, 0.52 ], position: { x: 0, y: 0.72, z: 0 } }
        ])

        // 5 Moedas douradas de marco ao redor da praca
        const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16)
        coinGeo.rotateX(Math.PI * 0.5)
        const coinMat = this.palette.goldGlow
        const coins = []
        for(let i = 0; i < 5; i++)
        {
            const a = (i / 5) * Math.PI * 2 + 0.4
            const rx = cx + Math.cos(a) * 4.9
            const rz = cz + Math.sin(a) * 4.9
            const mesh = new THREE.Mesh(coinGeo, coinMat)
            mesh.position.set(rx, 0.85, rz)
            this.parkGroup.add(mesh)
            coins.push({ mesh, pos: new THREE.Vector3(rx, 0.85, rz), collected: false, phase: i * 1.1 })
        }

        // Rampa de Salto Bull Market na borda SE + Orbe Unicornio Aereo ($250M!)
        const rampGroup = new THREE.Group()
        const rampSlope = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 4.4), this.palette.goldGlow)
        rampSlope.position.set(0, 0.62, 0)
        rampSlope.rotation.x = -0.29
        rampGroup.add(rampSlope)
        const rampArrow = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 3.6), this.glowMat('#38bdf8', 2.0))
        rampArrow.position.set(0, 0.65, 0)
        rampArrow.rotation.x = -0.29
        rampArrow.visible = false
        rampGroup.add(rampArrow)
        rampGroup.rotation.y = Math.PI * 0.72
        this.addStatic(rampGroup, cx + 6.4, 0, cz + 5.2, [
            { shape: 'cuboid', parameters: [ 1.6, 0.14, 2.2 ], position: { x: 0, y: 0.62, z: 0 }, rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.29) }
        ])

        const unicornOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 0), this.glowMat('#e879f9', 2.4))
        const unicornPos = new THREE.Vector3(cx + 5.1, 2.45, cz + 3.9)
        unicornOrb.position.copy(unicornPos)
        unicornOrb.visible = false
        this.parkGroup.add(unicornOrb)

        // 6 Orbs IPO dourados + 1 Diamante para coleta em velocidade
        const ipoGeo = new THREE.OctahedronGeometry(0.45, 0)
        const ipoMat = this.glowMat('#fde047', 1.9)
        const ipos = []
        for(let i = 0; i < 6; i++)
        {
            const a = (i / 6) * Math.PI * 2 + 0.2
            const px = cx + Math.cos(a) * 5.2
            const pz = cz + Math.sin(a) * 5.2
            const mesh = new THREE.Mesh(ipoGeo, ipoMat)
            mesh.position.set(px, 0.85, pz)
            mesh.visible = false
            this.parkGroup.add(mesh)
            ipos.push({ mesh, pos: new THREE.Vector3(px, 0.85, pz), active: false, phase: i * 0.9 })
        }

        const diamondMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), this.glowMat('#38bdf8', 2.3))
        diamondMesh.position.set(cx - 4.8, 1.0, cz - 3.6)
        diamondMesh.visible = false
        this.parkGroup.add(diamondMesh)
        const diamondOrb = { mesh: diamondMesh, pos: diamondMesh.position.clone(), active: false }

        // 2 Zonas vermelhas Bear Market orbitando a praca
        const bearMat = this.alphaGlowMat('#ef4444', 0.65, 2.1)
        const bears = [ 0, Math.PI ].map((phase) =>
        {
            const mesh = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.1, 24), bearMat)
            mesh.rotation.x = -Math.PI * 0.5
            mesh.position.set(cx, 0.14, cz)
            mesh.visible = false
            this.parkGroup.add(mesh)
            return { mesh, phase, pos: new THREE.Vector3(cx, 0.14, cz) }
        })

        this.biz = {
            bars, arrow, coins, collectedCount: 0,
            rampArrow, unicornOrb, unicornPos, ipos, diamondOrb, bears
        }

        this.game.interactivePoints.create(
            new THREE.Vector3(cx - 2.9, 1.6, cz + 2.7),
            () => this.game.i18n.t('prompt.park.bizReset'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                if(this.active?.id === 'business') return
                this.startBizGame()
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'surface'
        )
    },

    startBizGame()
    {
        for(const b of this.biz.bars) b.targetScaleY = 0.2
        for(const c of this.biz.coins) c.mesh.visible = false
        for(const o of this.biz.ipos) { o.active = true; o.mesh.visible = true }
        this.biz.diamondOrb.active = true
        this.biz.diamondOrb.mesh.visible = true
        this.biz.unicornOrb.visible = true
        this.biz.rampArrow.visible = true
        for(const br of this.biz.bears) br.mesh.visible = true

        const t = (key, params) => this.game.i18n.t(key, params)
        this.startGameCommon({
            id: 'business',
            icon: '📈',
            title: t('park.business.title'),
            scoreLabel: t('park.arcade.valuation'),
            comboLabel: t('park.arcade.mult'),
            center: new THREE.Vector3(56, 0, 22),
            timeLeft: 35,
            score: 0,
            unicornReady: true,
            bearCooldown: 0,
            hint: t('park.business.hint')
        })
    },

    updateBiz(t, dt, playerPos, arrowTarget)
    {
        if(this.biz)
        {
            this.biz.arrow.position.y = 3.2 + Math.sin(t * 2.2) * 0.18
            for(const bar of this.biz.bars)
            {
                bar.scaleY += (bar.targetScaleY - bar.scaleY) * Math.min(1, dt * 6)
                bar.mesh.scale.y = bar.scaleY
                bar.mesh.position.y = 0.26 + (bar.fullH * bar.scaleY) * 0.5
            }

            const isBizPlay = this.active?.id === 'business' && this.active.phase === 'playing'
            if(isBizPlay)
            {
                const a = this.active
                a.timeLeft = Math.max(0, a.timeLeft - dt)
                if(a.bearCooldown > 0) a.bearCooldown = Math.max(0, a.bearCooldown - dt)

                // Orbitar 2 aneis vermelhos Bear Market
                for(const br of this.biz.bears)
                {
                    const ang = t * 0.75 + br.phase
                    br.pos.set(56 + Math.cos(ang) * 4.9, 0.14, 22 + Math.sin(ang) * 4.9)
                    br.mesh.position.copy(br.pos)
                    if(a.bearCooldown === 0 && Math.hypot(playerPos.x - br.pos.x, playerPos.z - br.pos.z) < 2.2)
                    {
                        a.bearCooldown = 1.8
                        a.combo = 1
                        a.score = Math.max(0, Math.round(a.score * 0.9))
                        this.hud.playErrorBuzz()
                        this.hud.showToast(this.game.i18n.t('park.business.bear'), 'danger', 1100)
                    }
                }

                // Orbe Unicornio Aereo no salto da rampa SE
                if(a.unicornReady && this.biz.unicornOrb.visible)
                {
                    this.biz.unicornOrb.rotation.y = t * 2.8
                    this.biz.unicornOrb.rotation.x = t * 1.4
                    if(playerPos.distanceTo(this.biz.unicornPos) < 2.55)
                    {
                        a.unicornReady = false
                        this.biz.unicornOrb.visible = false
                        a.score += 250
                        a.combo = Math.min(4, a.combo + 1)
                        a.comboTimer = 5.0
                        this.hud.playFanfare('silver')
                        this.game.world?.confetti?.pop(this.biz.unicornPos.clone())
                        this.hud.showToast(this.game.i18n.t('park.business.unicorn'), 'cyan', 1600)
                    }
                    else
                    {
                        arrowTarget = this.biz.unicornPos
                    }
                }

                // Orbs IPO + Diamante
                let activeIpos = 0
                for(const o of this.biz.ipos)
                {
                    if(!o.active) continue
                    activeIpos++
                    o.mesh.rotation.y = t * 2.6 + o.phase
                    o.mesh.position.y = 0.85 + Math.sin(t * 3 + o.phase) * 0.16
                    if(Math.hypot(playerPos.x - o.pos.x, playerPos.z - o.pos.z) < 2.2)
                    {
                        o.active = false
                        o.mesh.visible = false
                        const pts = 40 * a.combo
                        a.score += pts
                        a.combo = Math.min(4, a.combo + 1)
                        a.comboTimer = 4.2
                        this.hud.playComboHit(a.combo)
                        this.hud.showToast(this.game.i18n.t('park.business.ipo', { pts }), 'gold', 900)
                    }
                    else if(!arrowTarget)
                    {
                        arrowTarget = o.pos
                    }
                }

                if(activeIpos <= 1)
                {
                    for(const o of this.biz.ipos) { o.active = true; o.mesh.visible = true }
                    this.biz.diamondOrb.active = true
                    this.biz.diamondOrb.mesh.visible = true
                }

                if(this.biz.diamondOrb.active)
                {
                    const dOrb = this.biz.diamondOrb
                    dOrb.mesh.rotation.y = t * 3.5
                    if(Math.hypot(playerPos.x - dOrb.pos.x, playerPos.z - dOrb.pos.z) < 2.3)
                    {
                        dOrb.active = false
                        dOrb.mesh.visible = false
                        const pts = 110 * a.combo
                        a.score += pts
                        a.combo = Math.min(4, a.combo + 1)
                        a.comboTimer = 4.5
                        this.hud.playComboHit(5)
                        this.game.world?.confetti?.pop(dOrb.pos.clone())
                        this.hud.showToast(this.game.i18n.t('park.business.diamond', { pts }), 'cyan', 1100)
                    }
                }

                // Barras do grafico crescem em tempo real rumo a $1.000M ($1B)
                const progressRatio = Math.min(1, a.score / 1000)
                for(let i = 0; i < this.biz.bars.length; i++)
                {
                    const thresh = (i + 1) / this.biz.bars.length
                    this.biz.bars[i].targetScaleY = 0.2 + Math.min(1, progressRatio / thresh) * 0.8
                }

                this.hud.updateHud({
                    timeText: `${Math.ceil(a.timeLeft)}s`,
                    timeWarn: a.timeLeft < 10,
                    timeCrit: a.timeLeft < 5,
                    scoreText: `$${a.score}M`,
                    comboText: `x${a.combo}`,
                    comboHot: a.combo >= 3
                })

                if(a.timeLeft <= 0 || a.score >= 1200)
                {
                    const medal = a.score >= 1000 ? 'gold' : (a.score >= 650 ? 'silver' : (a.score >= 300 ? 'bronze' : 'none'))
                    this.finishGame({
                        id: 'business',
                        title: this.game.i18n.t('park.business.title'),
                        score: a.score,
                        scoreText: `$${a.score}M`,
                        medal,
                        color: '#facc15',
                        fxPos: new THREE.Vector3(56, 2.4, 22),
                        summaryText: this.game.i18n.t(a.score >= 1000 ? 'park.business.goalMet' : 'park.business.goalTarget')
                    })
                }
            }
            else if(!this.active)
            {
                for(let i = 0; i < this.biz.coins.length; i++)
                {
                    const c = this.biz.coins[i]
                    if(c.collected) continue
                    c.mesh.rotation.y = t * 2.4 + c.phase
                    c.mesh.position.y = 0.85 + Math.sin(t * 2.6 + c.phase) * 0.16
                    if(Math.hypot(playerPos.x - c.pos.x, playerPos.z - c.pos.z) < 2.4)
                    {
                        c.collected = true
                        c.mesh.visible = false
                        this.biz.bars[i].targetScaleY = 1.0
                        this.biz.collectedCount++
                        this.sounds.coin.play()
                        if(this.biz.collectedCount === 5)
                            this.unlockChallenge('business', c.pos.clone().setY(2.4))
                    }
                }
            }
        }

        return arrowTarget
    },
}
