import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../../InteractivePoints.js'

/**
 * Minijogo Fazenda Horizonte (Agro): metodos mesclados no prototype de PassionParkArea (this = a area).
 */
export const agroMethods = {
    // ========================================================================
    // 1. FAZENDA HORIZONTE — AGRO (24, 0, -16)
    // ========================================================================
    setAgroArena()
    {
        const cx = 24
        const cz = -16

        // Solo de lavoura arado ao nordeste do patio + 48 hastes douradas ondulantes
        const fieldX = cx + 4.2
        const fieldZ = cz + 2.4
        const soilPlot = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 7.6), this.palette.soil)
        soilPlot.position.set(fieldX, 0.04, fieldZ)
        soilPlot.receiveShadow = true
        this.parkGroup.add(soilPlot)

        const stalkGeo = new THREE.CylinderGeometry(0.045, 0.07, 1.05, 6)
        stalkGeo.translate(0, 0.52, 0)
        const earGeo = new THREE.ConeGeometry(0.11, 0.36, 6)
        earGeo.translate(0, 1.05, 0)

        const crops = []
        for(let row = 0; row < 6; row++)
        {
            for(let col = 0; col < 8; col++)
            {
                const g = new THREE.Group()
                g.add(new THREE.Mesh(stalkGeo, this.palette.agroGrn))
                g.add(new THREE.Mesh(earGeo, this.palette.agroGold))
                const px = fieldX - 2.3 + row * 0.92
                const pz = fieldZ - 3.1 + col * 0.88
                g.position.set(px, 0.08, pz)
                this.parkGroup.add(g)
                crops.push({ group: g, phase: row * 0.65 + col * 0.4 })
            }
        }

        // Celeiro Classico Vermelho e Madeira
        const barn = new THREE.Group()
        const barnBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 4.4), this.palette.barnRed)
        barnBody.position.y = 1.25
        barn.add(barnBody)
        // Telhado em 2 aguas
        for(const side of [ -1, 1 ])
        {
            const slope = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 4.7), this.palette.dark)
            slope.position.set(side * 1.02, 2.95, 0)
            slope.rotation.z = side * -0.52
            barn.add(slope)
        }
        // Portoes frontais com trava em X branca + janela superior do sotao
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.75, 0.12), this.palette.ivory)
        doorFrame.position.set(0, 0.9, 2.22)
        barn.add(doorFrame)
        const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 0.14), this.palette.barnRed)
        doorPanel.position.set(0, 0.85, 2.23)
        barn.add(doorPanel)
        for(const r of [ 0.72, -0.72 ])
        {
            const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.95, 0.16), this.palette.ivory)
            brace.position.set(0, 0.85, 2.25)
            brace.rotation.z = r
            barn.add(brace)
        }
        const loftWin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.14), this.palette.ivory)
        loftWin.position.set(0, 2.55, 2.22)
        barn.add(loftWin)
        this.addStatic(barn, cx + 4.4, 0, cz - 3.6, [
            { shape: 'cuboid', parameters: [ 1.95, 1.4, 2.25 ], position: { x: 0, y: 1.4, z: 0 } }
        ])

        // Cerca rustica de curral emoldurando o fundo Norte
        const fenceModel = new THREE.Group()
        for(let p = 0; p < 5; p++)
        {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), this.palette.leather)
            post.position.set(-3.6 + p * 1.8, 0.47, 0)
            fenceModel.add(post)
        }
        for(const ry of [ 0.38, 0.72 ])
        {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.08, 0.08), this.palette.wood)
            rail.position.set(0, ry, 0)
            fenceModel.add(rail)
        }
        this.addStatic(fenceModel, cx - 0.8, 0, cz - 5.9, [
            { shape: 'cuboid', parameters: [ 3.7, 0.5, 0.15 ], position: { x: 0, y: 0.5, z: 0 } }
        ])

        // Silo metalico em (cx - 3.4, cz - 2.6)
        const silo = new THREE.Group()
        const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.4, 18), this.palette.silver)
        body.position.y = 2.2
        silo.add(body)
        for(const ry of [ 0.9, 2.0, 3.1, 4.2 ])
        {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.05, 6, 20), this.palette.steel)
            ring.rotation.x = Math.PI * 0.5
            ring.position.y = ry
            silo.add(ring)
        }
        const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.63, 1.63, 0.38, 18), this.palette.agroGrn)
        stripe.position.y = 3.65
        silo.add(stripe)
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.72, 1.4, 18), this.palette.agroGold)
        roof.position.y = 5.05
        silo.add(roof)
        this.addStatic(silo, cx - 3.4, 0, cz - 2.6, [
            { shape: 'cylinder', parameters: [ 2.2, 1.66 ], position: { x: 0, y: 2.2, z: 0 } }
        ])

        // Catavento rural
        const mill = new THREE.Group()
        for(const [ px, pz ] of [ [-0.42,-0.42], [0.42,-0.42], [-0.42,0.42], [0.42,0.42] ])
        {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 4.6, 6), this.palette.steel)
            leg.position.set(px * 0.65, 2.3, pz * 0.65)
            leg.rotation.z = px > 0 ? 0.11 : -0.11
            leg.rotation.x = pz > 0 ? -0.11 : 0.11
            mill.add(leg)
        }
        const rotor = new THREE.Group()
        rotor.position.set(0, 4.65, 0.42)
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 10), this.palette.agroGold)
        hub.rotation.x = Math.PI * 0.5
        rotor.add(hub)
        for(let i = 0; i < 8; i++)
        {
            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.03), this.palette.silver)
            const a = (i / 8) * Math.PI * 2
            blade.position.set(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.04)
            blade.rotation.z = a - Math.PI * 0.5
            rotor.add(blade)
        }
        mill.add(rotor)
        this.addStatic(mill, cx + 0.2, 0, cz - 3.8, [
            { shape: 'cuboid', parameters: [ 0.6, 2.4, 0.6 ], position: { x: 0, y: 2.4, z: 0 } }
        ])

        // Zona alvo de entrega de feno diante do silo
        const zonePos = new THREE.Vector3(cx - 2.6, 0.06, cz + 1.2)
        const zoneMat = this.glowMat('#34d399', 1.75)
        const zoneRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.95, 32), zoneMat)
        zoneRing.rotation.x = -Math.PI * 0.5
        zoneRing.position.copy(zonePos)
        this.parkGroup.add(zoneRing)

        // 5 fardos de feno cilindricos empurraveis (posicionados fora do anel do Silo)
        const baleSpecs = [
            [ cx + 2.2, 0.50, cz + 2.0 ],
            [ cx + 1.6, 0.50, cz + 4.8 ],
            [ cx - 1.2, 0.50, cz + 6.0 ],
            [ cx - 5.2, 0.50, cz + 5.6 ],
            [ cx - 7.0, 0.50, cz + 2.2 ],
        ]
        const bales = []
        for(const [ bx, by, bz ] of baleSpecs)
        {
            const bale = new THREE.Group()
            const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.78, 14), this.palette.hay)
            roll.rotation.z = Math.PI * 0.5
            bale.add(roll)
            const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.1, 14), this.palette.leather)
            strap.rotation.z = Math.PI * 0.5
            bale.add(strap)

            const obj = this.addDynamic(bale, bx, by, bz, [
                { shape: 'ball', parameters: [ 0.47 ] }
            ], 0.20, 'hitDefault')
            bales.push({ obj, start: new THREE.Vector3(bx, by, bz), delivered: false })
        }

        // Capsulas douradas da Colheita Turbo (visiveis durante o minigame)
        const podGeo = new THREE.OctahedronGeometry(0.55, 0)
        const podMat = this.glowMat('#facc15', 1.95)
        const podCoords = [
            [ cx - 6.2, cz + 0.5 ], [ cx - 6.4, cz + 4.8 ], [ cx - 2.2, cz + 6.4 ], [ cx + 2.0, cz + 6.2 ],
            [ cx + 6.6, cz + 2.4 ], [ cx + 0.2, cz + 1.2 ], [ cx - 4.2, cz + 6.8 ], [ cx + 4.4, cz - 0.4 ],
        ]
        const pods = podCoords.map(([ px, pz ], i) =>
        {
            const mesh = new THREE.Mesh(podGeo, podMat)
            mesh.position.set(px, 0.88, pz)
            mesh.visible = false
            this.parkGroup.add(mesh)
            return { mesh, pos: new THREE.Vector3(px, 0.88, pz), active: false, phase: i * 0.7 }
        })

        this.agro = { rotor, zonePos, zoneRing, bales, crops, pods, delivered: 0 }

        this.agro.prompt = this.game.interactivePoints.create(
            new THREE.Vector3(cx - 3.4, 1.5, cz - 0.4),
            () => this.game.i18n.t('prompt.park.agroReset'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                if(this.active?.id === 'agro') return
                this.startAgroGame()
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'surface'
        )
    },

    startAgroGame()
    {
        this.agro.delivered = 0
        for(const b of this.agro.bales)
        {
            b.delivered = false
            b.respawnAt = 0
            const bodyPhys = b.obj.physical.body
            bodyPhys.setTranslation(b.start, true)
            bodyPhys.setLinvel({ x: 0, y: 0, z: 0 }, true)
            bodyPhys.setAngvel({ x: 0, y: 0, z: 0 }, true)
        }
        for(const p of this.agro.pods)
        {
            p.active = true
            p.mesh.visible = true
        }
        const t = (key, params) => this.game.i18n.t(key, params)
        this.startGameCommon({
            id: 'agro',
            icon: '🌾',
            title: t('park.agro.title'),
            scoreLabel: t('park.arcade.score').toUpperCase(),
            comboLabel: t('park.arcade.combo'),
            center: new THREE.Vector3(24, 0, -16),
            timeLeft: 35,
            score: 0,
            podsRemaining: this.agro.pods.length,
            baleCount: 0,
            hint: t('park.agro.hint')
        })
        // V-17: o prompt "Colheita Turbo" some durante a contagem regressiva
        this.agro.prompt?.hide()
    },

    updateAgro(t, dt, playerPos, arrowTarget)
    {
        if(this.agro)
        {
            this.agro.rotor.rotation.z = t * (this.active?.id === 'agro' ? 5.0 : 2.2)
            this.agro.zoneRing.scale.setScalar(1 + Math.sin(t * 3.0) * 0.04)

            for(const c of this.agro.crops)
            {
                c.group.rotation.z = Math.sin(t * 1.9 + c.phase) * 0.085
                c.group.rotation.x = Math.cos(t * 1.4 + c.phase) * 0.055
            }

            const isAgroPlay = this.active?.id === 'agro' && this.active.phase === 'playing'
            if(isAgroPlay)
            {
                const a = this.active
                a.timeLeft = Math.max(0, a.timeLeft - dt)

                // Coletar capsulas douradas com combo
                let nearestDist = 999
                for(const p of this.agro.pods)
                {
                    if(!p.active) continue
                    p.mesh.rotation.y = t * 2.8 + p.phase
                    p.mesh.position.y = 0.88 + Math.sin(t * 3.2 + p.phase) * 0.16
                    const d = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z)
                    if(d < 2.25)
                    {
                        p.active = false
                        p.mesh.visible = false
                        a.podsRemaining--
                        const pts = 100 * a.combo
                        a.score += pts
                        a.combo = Math.min(5, a.combo + 1)
                        a.comboTimer = 4.5
                        this.hud.playComboHit(a.combo)
                        this.game.world?.confetti?.pop(p.pos.clone().setY(1.4))
                        this.hud.showToast(this.game.i18n.t('park.agro.comboToast', { pts, combo: a.combo }), 'gold', 900)
                    }
                    else if(d < nearestDist)
                    {
                        nearestDist = d
                        arrowTarget = p.pos
                    }
                }

                // Onda nova automatica quando restam <= 2 capsulas
                if(a.podsRemaining <= 2)
                {
                    a.podsRemaining = this.agro.pods.length
                    for(const p of this.agro.pods) { p.active = true; p.mesh.visible = true }
                    this.hud.showToast(this.game.i18n.t('park.agro.newHarvest'), 'cyan', 1000)
                }

                // Fardos no Silo com bonus + respawn em 1.5s
                for(const b of this.agro.bales)
                {
                    if(b.delivered)
                    {
                        b.respawnAt -= dt
                        if(b.respawnAt <= 0)
                        {
                            b.delivered = false
                            const bp = b.obj.physical.body
                            bp.setTranslation(b.start, true)
                            bp.setLinvel({ x: 0, y: 0, z: 0 }, true)
                            bp.setAngvel({ x: 0, y: 0, z: 0 }, true)
                        }
                        continue
                    }
                    const p = b.obj.physical.body.translation()
                    if(Math.hypot(p.x - this.agro.zonePos.x, p.z - this.agro.zonePos.z) < 2.85)
                    {
                        b.delivered = true
                        b.respawnAt = 1.5
                        a.baleCount++
                        const pts = 350 * a.combo
                        a.score += pts
                        a.combo = Math.min(5, a.combo + 1)
                        a.comboTimer = 5.0
                        this.hud.playComboHit(5)
                        this.game.world?.confetti?.pop(new THREE.Vector3(24 - 3.4, 5.5, -16 - 2.6))
                        this.hud.showToast(this.game.i18n.t('park.agro.baleToast', { pts }), 'gold', 1250)
                    }
                }

                this.hud.updateHud({
                    timeText: `${Math.ceil(a.timeLeft)}s`,
                    timeWarn: a.timeLeft < 10,
                    timeCrit: a.timeLeft < 5,
                    scoreText: `${a.score}`,
                    comboText: `x${a.combo}`,
                    comboHot: a.combo >= 3
                })

                if(a.timeLeft <= 0)
                {
                    const medal = a.score >= 2800 ? 'gold' : (a.score >= 1800 ? 'silver' : (a.score >= 900 ? 'bronze' : 'none'))
                    this.finishGame({
                        id: 'agro',
                        title: this.game.i18n.t('park.agro.title'),
                        score: a.score,
                        scoreText: `${a.score} pts`,
                        medal,
                        color: '#eab308',
                        fxPos: this.agro.zonePos.clone().setY(2.2),
                        summaryText: this.game.i18n.t('park.agro.summary', { count: a.baleCount })
                    })
                }
            }
            else if(!this.active)
            {
                // Livre: entregar fardos casualmente
                for(const b of this.agro.bales)
                {
                    if(b.delivered) continue
                    const p = b.obj.physical.body.translation()
                    if(Math.hypot(p.x - this.agro.zonePos.x, p.z - this.agro.zonePos.z) < 2.85)
                    {
                        b.delivered = true
                        this.agro.delivered++
                        this.sounds.step.play(this.agro.delivered)
                        if(this.agro.delivered === 3)
                            this.unlockChallenge('agro', this.agro.zonePos.clone().setY(2.2))
                    }
                }
            }
        }

        return arrowTarget
    },
}
