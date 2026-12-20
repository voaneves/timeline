import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../../InteractivePoints.js'
import { Inputs } from '../../../Inputs/Inputs.js'

// As dicas do supino citam teclas: no toque e no controle usam a variante do modo de entrada
function gymKey(game, key)
{
    const mode = game.inputs.mode
    if(mode === Inputs.MODE_TOUCH) return `${key}.touch`
    if(mode === Inputs.MODE_GAMEPAD) return `${key}.gamepad`
    return key
}

/**
 * Minijogo Iron Arena (Musculacao): metodos mesclados no prototype de PassionParkArea (this = a area).
 */
export const gymMethods = {
    // ========================================================================
    // 5. IRON ARENA — MUSCULACAO (16, 0, 12) — Pergolado, Halteres & PR 220kg
    // ========================================================================
    setGymArena()
    {
        const cx = 16
        const cz = 12

        // Tatame emborrachado ampliado com moldura em aco
        const mat = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 6.2), this.palette.rubber)
        mat.position.set(cx, 0.04, cz)
        mat.receiveShadow = true
        this.parkGroup.add(mat)

        // Pergolado Industrial aberto (4 colunas + trelicas superiores + 4 refletores quentes)
        const pergola = new THREE.Group()
        const lamps = []
        for(const [ px, pz ] of [ [-3.8,-2.8], [3.8,-2.8], [-3.8,2.8], [3.8,2.8] ])
        {
            const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), this.palette.steel)
            col.position.set(px, 1.9, pz)
            pergola.add(col)
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.28), this.palette.warmBulb)
            lamp.position.set(px * 0.85, 3.68, pz * 0.85)
            pergola.add(lamp)
            lamps.push(lamp)
        }
        for(const pz of [ -2.8, 2.8 ])
        {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.20, 0.24), this.palette.dark)
            beam.position.set(0, 3.82, pz)
            pergola.add(beam)
        }
        for(const px of [ -3.8, 0, 3.8 ])
        {
            const cross = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.18, 5.8), this.palette.dark)
            cross.position.set(px, 3.84, 0)
            pergola.add(cross)
        }
        this.addStatic(pergola, cx, 0.08, cz, [
            { shape: 'cuboid', parameters: [ 0.16, 1.9, 0.16 ], position: { x: -3.8, y: 1.9, z: -2.8 } },
            { shape: 'cuboid', parameters: [ 0.16, 1.9, 0.16 ], position: { x:  3.8, y: 1.9, z: -2.8 } },
            { shape: 'cuboid', parameters: [ 0.16, 1.9, 0.16 ], position: { x: -3.8, y: 1.9, z:  2.8 } },
            { shape: 'cuboid', parameters: [ 0.16, 1.9, 0.16 ], position: { x:  3.8, y: 1.9, z:  2.8 } },
        ])

        // Estante de Halteres + Arvore de Anilhas Olimpico ao fundo
        const dbRack = new THREE.Group()
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.55), this.palette.dark)
        frame.position.y = 0.48
        dbRack.add(frame)
        for(let d = 0; d < 4; d++)
        {
            const dx = -0.82 + d * 0.55
            const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), this.palette.silver)
            handle.rotation.x = Math.PI * 0.5
            handle.position.set(dx, 1.04, 0)
            dbRack.add(handle)
            for(const side of [ -0.14, 0.14 ])
            {
                const w = new THREE.Mesh(new THREE.CylinderGeometry(0.10 + d * 0.015, 0.10 + d * 0.015, 0.09, 10), d === 3 ? this.palette.redPlate : this.palette.steel)
                w.rotation.x = Math.PI * 0.5
                w.position.set(dx, 1.04, side)
                dbRack.add(w)
            }
        }
        this.addStatic(dbRack, cx + 1.4, 0.08, cz - 1.9, [
            { shape: 'cuboid', parameters: [ 1.22, 0.65, 0.32 ], position: { x: 0, y: 0.65, z: 0 } }
        ])

        const tree = new THREE.Group()
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.35, 10), this.palette.steel)
        post.position.y = 0.68
        tree.add(post)
        const baseCross = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.10, 0.85), this.palette.dark)
        baseCross.position.y = 0.05
        tree.add(baseCross)
        const treeMats = [ this.palette.redPlate, this.palette.bluPlate, this.palette.ylwPlate ]
        for(let p = 0; p < 3; p++)
        {
            const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36 - p * 0.05, 0.36 - p * 0.05, 0.08, 14), treeMats[p])
            plate.position.y = 0.32 + p * 0.14
            tree.add(plate)
        }
        this.addStatic(tree, cx - 2.7, 0.08, cz - 1.9, [
            { shape: 'cylinder', parameters: [ 0.7, 0.4 ], position: { x: 0, y: 0.7, z: 0 } }
        ])

        // Estacao de Supino fixa
        const rackBase = new THREE.Group()
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.52), this.palette.dark)
        bench.position.set(0, 0.52, 0)
        rackBase.add(bench)
        for(const sz of [ -0.65, 0.65 ])
        {
            const up = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), this.palette.steel)
            up.position.set(-0.65, 0.7, sz)
            rackBase.add(up)
        }
        this.addStatic(rackBase, cx - 0.8, 0.08, cz - 0.4, [
            { shape: 'cuboid', parameters: [ 0.95, 0.72, 1.3 ], position: { x: 0, y: 0.72, z: 0 } }
        ])

        // Barra olimpica animada (anilhas adicionadas a cada rep +40kg ate 220kg!)
        const barGroup = new THREE.Group()
        barGroup.position.set(cx - 1.45, 1.32, cz - 0.4)
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.75, 10), this.palette.silver)
        bar.rotation.x = Math.PI * 0.5
        barGroup.add(bar)

        const plateStages = []
        const plateDefs = [
            { z: 0.88, r: 0.42, mat: this.palette.redPlate },
            { z: 0.98, r: 0.39, mat: this.palette.bluPlate },
            { z: 1.08, r: 0.36, mat: this.palette.ylwPlate },
            { z: 1.18, r: 0.33, mat: this.palette.agroGrn },
        ]
        for(let s = 0; s < plateDefs.length; s++)
        {
            const def = plateDefs[s]
            const pair = []
            for(const side of [ -1, 1 ])
            {
                const p = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r, 0.08, 16), def.mat)
                p.rotation.x = Math.PI * 0.5
                p.position.z = side * def.z
                p.visible = s === 0
                barGroup.add(p)
                pair.push(p)
            }
            plateStages.push(pair)
        }
        this.parkGroup.add(barGroup)

        // 4 Kettlebells dinamicos com som metalico
        const kbMats = [ this.palette.redPlate, this.palette.bluPlate, this.palette.ylwPlate, this.palette.teal ]
        const kettlebells = []
        for(let i = 0; i < 4; i++)
        {
            const kb = new THREE.Group()
            const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), kbMats[i])
            kb.add(ball)
            const grip = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 14, Math.PI), this.palette.dark)
            grip.position.y = 0.2
            kb.add(grip)
            const kx = cx - 1.3 + i * 1.15
            const kz = cz + 1.55
            const obj = this.addDynamic(kb, kx, 0.34, kz, [
                { shape: 'ball', parameters: [ 0.25 ] }
            ], 0.35, 'hitMetal')
            kettlebells.push({ obj, start: new THREE.Vector3(kx, 0.34, kz) })
        }

        this.gym = { barGroup, plateStages, lamps, kettlebells, level: 0, liftAnim: 0, baseY: 1.32, cx, cz }

        this.game.interactivePoints.create(
            new THREE.Vector3(cx + 1.3, 1.5, cz - 0.2),
            () => this.game.i18n.t('prompt.park.gymLift'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                if(this.active?.id === 'gym')
                {
                    if(this.active.phase === 'playing')
                        this.handleGymTimingHit()
                    return
                }
                this.startGymGame()
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'surface'
        )
    },

    startGymGame()
    {
        for(const kb of this.gym.kettlebells)
        {
            const body = kb.obj.physical.body
            body.setTranslation(kb.start, true)
            body.setLinvel({ x: 0, y: 0, z: 0 }, true)
            body.setAngvel({ x: 0, y: 0, z: 0 }, true)
        }
        this.gym.level = 1
        for(let i = 0; i < this.gym.plateStages.length; i++)
            this.gym.plateStages[i].forEach(m => { m.visible = i <= 1 })
        for(const l of this.gym.lamps) l.material = this.palette.warmBulb

        const t = (key, params) => this.game.i18n.t(key, params)
        this.startGameCommon({
            id: 'gym',
            icon: '🏋️',
            title: t('park.gym.title'),
            scoreLabel: t('park.arcade.set'),
            comboLabel: t('park.arcade.lives'),
            center: new THREE.Vector3(16, 0, 12),
            timeLeft: 30,
            score: 0,
            setIdx: 0,
            lives: 3,
            perfects: 0,
            needlePos: 0.15,
            needleDir: 1,
            lampFlash: 0,
            sets: [
                { kg: 100, speed: 1.15, gStart: 0.33, gEnd: 0.67, pStart: 0.445, pEnd: 0.555, plates: 1 },
                { kg: 160, speed: 1.55, gStart: 0.37, gEnd: 0.63, pStart: 0.46,  pEnd: 0.54,  plates: 2 },
                { kg: 220, speed: 2.05, gStart: 0.41, gEnd: 0.59, pStart: 0.47,  pEnd: 0.53,  plates: 3 },
            ],
            hint: t(gymKey(this.game, 'park.gym.hint'))
        })
        this.gymHitLockTimer = 0.4
    },

    handleGymTimingHit()
    {
        if(!this.active || this.active.id !== 'gym' || this.active.phase !== 'playing' || this.gymHitLockTimer > 0)
            return
        this.gymHitLockTimer = 0.32
        const a = this.active
        const cfg = a.sets[a.setIdx]
        const p = a.needlePos

        const t = (key, params) => this.game.i18n.t(key, params)
        if(p >= cfg.pStart && p <= cfg.pEnd)
        {
            a.score += 500
            a.perfects++
            this.gym.liftAnim = 1.0
            this.hud.playComboHit(5)
            this.hud.showToast(t('park.gym.perfect', { kg: cfg.kg }), 'gold', 1300)

            // Onda de choque lanca os kettlebells pelo ar!
            for(const l of this.gym.lamps) l.material = this.palette.goldGlow
            a.lampFlash = 0.8
            for(let i = 0; i < this.gym.kettlebells.length; i++)
            {
                const kb = this.gym.kettlebells[i].obj.physical.body
                kb.wakeUp()
                kb.applyImpulse({ x: (i - 1.5) * 0.45, y: 3.1, z: 0.35 }, true)
            }
            a.setIdx++
        }
        else if(p >= cfg.gStart && p <= cfg.gEnd)
        {
            a.score += 300
            this.gym.liftAnim = 0.9
            this.hud.playComboHit(2)
            this.hud.showToast(t('park.gym.good', { kg: cfg.kg }), 'cyan', 1100)
            a.setIdx++
        }
        else
        {
            a.lives--
            this.hud.playErrorBuzz()
            this.hud.showToast(t('park.gym.miss', { lives: a.lives }), 'danger', 1200)
            if(a.lives <= 0)
            {
                const medal = a.setIdx >= 2 ? 'bronze' : 'none'
                this.finishGame({
                    id: 'gym',
                    title: t('park.gym.title'),
                    score: a.score,
                    scoreText: `${a.score} pts`,
                    medal,
                    color: '#f59e0b',
                    fxPos: new THREE.Vector3(this.gym.cx, 1.5, this.gym.cz),
                    summaryText: t('park.gym.failSummary', { sets: a.setIdx, perfects: a.perfects })
                })
                return
            }
        }

        if(a.setIdx >= a.sets.length)
        {
            const medal = a.perfects >= 2 ? 'gold' : 'silver'
            this.game.explosions?.explode(new THREE.Vector3(this.gym.cx, 0.8, this.gym.cz), 8, 2.2, false, 99)
            this.finishGame({
                id: 'gym',
                title: t('park.gym.title'),
                score: a.score,
                scoreText: t('park.gym.prScore', { score: a.score }),
                medal,
                color: '#ef4444',
                fxPos: new THREE.Vector3(this.gym.cx, 1.8, this.gym.cz),
                summaryText: t('park.gym.prSummary', { perfects: a.perfects })
            })
        }
        else
        {
            const nextCfg = a.sets[a.setIdx]
            for(let i = 0; i < this.gym.plateStages.length; i++)
                this.gym.plateStages[i].forEach(m => { m.visible = i <= nextCfg.plates })
        }
    },

    updateGym(t, dt, playerPos, arrowTarget)
    {
        if(this.gym)
        {
            if(this.gym.liftAnim > 0)
            {
                this.gym.liftAnim = Math.max(0, this.gym.liftAnim - dt * 1.2)
                const liftY = Math.sin(this.gym.liftAnim * Math.PI) * 0.72
                this.gym.barGroup.position.y = this.gym.baseY + liftY
            }
            else
            {
                this.gym.barGroup.position.y = this.gym.baseY
            }

            if(this.active?.id === 'gym' && this.active.phase === 'playing')
            {
                const a = this.active
                a.timeLeft = Math.max(0, a.timeLeft - dt)
                if(a.lampFlash > 0)
                {
                    a.lampFlash = Math.max(0, a.lampFlash - dt)
                    if(a.lampFlash === 0)
                        for(const l of this.gym.lamps) l.material = this.palette.warmBulb
                }

                const cfg = a.sets[a.setIdx]
                a.needlePos += a.needleDir * cfg.speed * dt
                if(a.needlePos >= 1) { a.needlePos = 1; a.needleDir = -1 }
                else if(a.needlePos <= 0) { a.needlePos = 0; a.needleDir = 1 }

                this.hud.setTimingGauge(
                    true,
                    cfg.gStart,
                    cfg.gEnd,
                    cfg.pStart,
                    cfg.pEnd,
                    a.needlePos,
                    this.game.i18n.t(gymKey(this.game, 'park.gym.gaugeCaption'), { set: a.setIdx + 1, kg: cfg.kg })
                )
                // A dica acompanha o modo de entrada e o idioma se mudarem no meio do supino (só reescreve na troca)
                const hintKey = gymKey(this.game, 'park.gym.hint')
                const hintSig = `${hintKey}|${this.game.i18n.lang}`
                const hint = hintSig !== a.hintSig ? this.game.i18n.t(hintKey) : undefined
                a.hintSig = hintSig
                this.hud.updateHud({
                    timeText: `${Math.ceil(a.timeLeft)}s`,
                    timeWarn: a.timeLeft < 9,
                    timeCrit: a.timeLeft < 4,
                    scoreText: `${cfg.kg} kg`,
                    comboText: `${'❤️'.repeat(Math.max(0, a.lives))}`,
                    comboHot: a.perfects > 0,
                    hint
                })

                if(a.timeLeft <= 0)
                {
                    const medal = a.setIdx >= 2 ? 'bronze' : 'none'
                    this.finishGame({
                        id: 'gym',
                        title: this.game.i18n.t('park.gym.title'),
                        score: a.score,
                        scoreText: `${a.score} pts`,
                        medal,
                        color: '#ef4444',
                        fxPos: new THREE.Vector3(this.gym.cx, 1.5, this.gym.cz),
                        summaryText: this.game.i18n.t('park.gym.timeoutSummary', { set: a.setIdx + 1 })
                    })
                }
            }
        }

        return arrowTarget
    },
}
