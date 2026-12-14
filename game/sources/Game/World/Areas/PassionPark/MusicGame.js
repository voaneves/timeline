import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../../InteractivePoints.js'

/**
 * Minijogo Orla da Harmonia (Musica): metodos mesclados no prototype de PassionParkArea (this = a area).
 */
export const musicMethods = {
    // ========================================================================
    // 4. ORLA DA HARMONIA — MUSICA (28, 0, 38) — Deck, Concha Acustica & Piano
    // ========================================================================
    setMusicArena()
    {
        const cx = 28
        const cz = 38

        // Deck costeiro ampliado em cedro quente
        const stage = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.16, 6.2), this.palette.wood)
        stage.position.set(cx, 0.08, cz - 0.3)
        stage.receiveShadow = true
        this.parkGroup.add(stage)
        const stageStep = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 6.6), this.palette.leather)
        stageStep.position.set(cx, 0.04, cz - 0.3)
        stageStep.receiveShadow = true
        this.parkGroup.add(stageStep)

        // Concha Acustica Curvada em Marfim + Nervuras em Cedro atras do palco
        const shellGroup = new THREE.Group()
        const shellGeo = new THREE.SphereGeometry(4.4, 20, 12, 0, Math.PI, 0, Math.PI * 0.5)
        const shellMesh = new THREE.Mesh(shellGeo, this.palette.shellIvory)
        shellMesh.scale.set(1.08, 0.92, 0.62)
        shellMesh.rotation.y = Math.PI
        shellMesh.position.set(0, 0.12, -1.6)
        shellMesh.castShadow = true
        shellMesh.receiveShadow = true
        shellGroup.add(shellMesh)

        for(let r = -2; r <= 2; r++)
        {
            const rib = new THREE.Mesh(new THREE.TorusGeometry(4.42, 0.08, 6, 20, Math.PI), this.palette.cedar)
            rib.scale.set(1.08, 0.92, 1.0)
            rib.position.set(0, 0.12, -1.65 + r * 0.18)
            rib.rotation.x = r * 0.08
            shellGroup.add(rib)
        }

        // Postes & Varal de Luzinhas Quentes em frente ao palco
        const poleX = [ -4.4, 4.4 ]
        for(const px of poleX)
        {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 3.6, 8), this.palette.dark)
            post.position.set(px, 1.8, 2.2)
            shellGroup.add(post)
        }
        const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8)
        for(let b = 0; b <= 10; b++)
        {
            const u = b / 10
            const bx = -4.2 + u * 8.4
            const sag = Math.sin(u * Math.PI) * 0.55
            const bulb = new THREE.Mesh(bulbGeo, this.palette.warmBulb)
            bulb.position.set(bx, 3.55 - sag, 2.2)
            shellGroup.add(bulb)
        }

        this.addStatic(shellGroup, cx, 0.14, cz - 0.3, [
            { shape: 'cuboid', parameters: [ 4.5, 1.6, 0.65 ], position: { x: 0, y: 1.6, z: -2.4 } },
            { shape: 'cylinder', parameters: [ 1.8, 0.14 ], position: { x: -4.4, y: 1.8, z: 2.2 } },
            { shape: 'cylinder', parameters: [ 1.8, 0.14 ], position: { x:  4.4, y: 1.8, z: 2.2 } },
        ])

        // Piano de Cauda Preto
        const piano = new THREE.Group()
        const rim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 1.55), this.palette.pianoBlk)
        rim.position.set(0, 0.92, 0)
        piano.add(rim)
        const curve = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.42, 18), this.palette.pianoBlk)
        curve.position.set(0, 0.92, -0.78)
        piano.add(curve)
        const lid = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.06, 1.52), this.palette.pianoBlk)
        lid.position.set(0.28, 1.48, -0.22)
        lid.rotation.z = -0.34
        piano.add(lid)
        const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.36), this.palette.ivory)
        keyBed.position.set(0, 0.86, 0.92)
        piano.add(keyBed)
        for(const [ lx, lz ] of [ [-0.85, 0.72], [0.85, 0.72], [0, -1.25] ])
        {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.74, 8), this.palette.pianoBlk)
            leg.position.set(lx, 0.37, lz)
            piano.add(leg)
        }
        piano.rotation.y = 0.2
        this.addStatic(piano, cx - 1.5, 0.16, cz - 0.6, [
            { shape: 'cuboid', parameters: [ 1.15, 0.9, 1.2 ], position: { x: 0, y: 0.9, z: 0 } }
        ])

        // Violao Acustico em Suporte
        const guitar = new THREE.Group()
        guitar.position.y = 1.05
        guitar.rotation.x = -0.18
        const lowerB = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.24, 18), this.palette.cedar)
        lowerB.rotation.x = Math.PI * 0.5; lowerB.position.y = -0.22
        guitar.add(lowerB)
        const upperB = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 18), this.palette.cedar)
        upperB.rotation.x = Math.PI * 0.5; upperB.position.y = 0.34
        guitar.add(upperB)
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 14), this.palette.dark)
        hole.rotation.x = Math.PI * 0.5; hole.position.y = 0.18
        guitar.add(hole)
        const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.1), this.palette.leather)
        neck.position.set(0, 1.12, -0.02)
        guitar.add(neck)
        const gWrap = new THREE.Group()
        gWrap.add(guitar)
        gWrap.rotation.y = -0.35
        this.addStatic(gWrap, cx + 2.0, 0.16, cz - 0.5, [
            { shape: 'cuboid', parameters: [ 0.6, 1.2, 0.5 ], position: { x: 0, y: 1.2, z: 0 } }
        ])

        // 4 Pads de Piano Gigantes no chao com moldura de teclado (Do, Mi, Sol, Si)
        const keyBorder = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.06, 2.9), this.palette.pianoBlk)
        keyBorder.position.set(cx, 0.03, cz + 4.2)
        this.parkGroup.add(keyBorder)

        const padSpecs = [
            { x: cx - 3.0, z: cz + 4.2, freq: 261.63, col: '#3b9eff' },
            { x: cx - 1.0, z: cz + 4.2, freq: 329.63, col: '#34cfc4' },
            { x: cx + 1.0, z: cz + 4.2, freq: 392.00, col: '#ffe066' },
            { x: cx + 3.0, z: cz + 4.2, freq: 493.88, col: '#ff8a3d' },
        ]
        const pads = []
        for(let i = 0; i < padSpecs.length; i++)
        {
            const spec = padSpecs[i]
            const idleMat = this.glowMat(spec.col, 0.9)
            const hotMat = this.glowMat('#ffffff', 2.2)
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 2.4), idleMat)
            mesh.position.set(spec.x, 0.06, spec.z)
            this.parkGroup.add(mesh)
            if(i < 3)
            {
                const sharpKey = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.25), this.palette.pianoBlk)
                sharpKey.position.set(spec.x + 1.0, 0.09, spec.z - 0.55)
                this.parkGroup.add(sharpKey)
            }
            const spotlightMat = this.alphaGlowMat(spec.col, 0.36, 2.2)
            const spotlight = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 7.5, 14, 1, true), spotlightMat)
            spotlight.position.set(spec.x, 3.85, spec.z)
            spotlight.visible = false
            this.parkGroup.add(spotlight)
            pads.push({ index: i, mesh, spotlight, pos: new THREE.Vector3(spec.x, 0.06, spec.z), freq: spec.freq, idleMat, hotMat, inside: false, flashTimer: 0 })
        }

        // Notas musicais esculpidas flutuantes (cabeca + haste + colchete)
        const noteMat = this.palette.goldGlow
        const notes = []
        for(let i = 0; i < 4; i++)
        {
            const n = new THREE.Group()
            const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), noteMat)
            head.scale.set(1.2, 0.85, 0.85)
            n.add(head)
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 6), noteMat)
            stem.position.set(0.14, 0.28, 0)
            n.add(stem)
            const flag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05), noteMat)
            flag.position.set(0.24, 0.52, 0)
            flag.rotation.z = -0.35
            n.add(flag)
            n.position.set(cx - 1.8 + i * 1.2, 2.9, cz - 0.4)
            this.parkGroup.add(n)
            notes.push({ mesh: n, baseY: 2.9 + (i % 2) * 0.35, phase: i * 1.3 })
        }

        this.music = { pads, notes, sequenceStep: 0 }

        this.game.interactivePoints.create(
            new THREE.Vector3(cx, 1.5, cz + 2.2),
            () => this.game.i18n.t('prompt.park.musicChallenge'),
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                if(this.active?.id === 'music') return
                this.startMusicGame()
            },
            () => this.game.inputs.interactiveButtons.addItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            () => this.game.inputs.interactiveButtons.removeItems([ 'interact' ]),
            'surface'
        )
    },

    startMusicGame()
    {
        const t = (key, params) => this.game.i18n.t(key, params)
        this.startGameCommon({
            id: 'music',
            icon: '🎹',
            title: t('park.music.title'),
            scoreLabel: t('park.arcade.round'),
            comboLabel: t('park.arcade.lives'),
            center: new THREE.Vector3(28, 0, 38),
            timeLeft: 20,
            score: 0,
            round: 1,
            lives: 3,
            subPhase: 'watch',
            sequence: [],
            watchIdx: 0,
            watchTimer: 0.45,
            playIdx: 0,
            beatTimer: 0,
            beatStep: 0,
            hint: t('park.music.hint')
        })
        this.setupMusicRound(1)
    },

    setupMusicRound(round)
    {
        if(!this.active || this.active.id !== 'music') return
        const len = round === 1 ? 3 : (round === 2 ? 5 : 7)
        const seq = []
        for(let i = 0; i < len; i++)
            seq.push(Math.floor(Math.random() * 4))
        this.active.round = round
        this.active.sequence = seq
        this.active.subPhase = 'watch'
        this.active.watchIdx = 0
        this.active.watchTimer = 0.55
        this.active.playIdx = 0
        this.active.timeLeft = 16 + round * 3
    },

    updateMusic(t, dt, playerPos, arrowTarget)
    {
        if(this.music)
        {
            if(this.finaleTimer > 0)
                this.finaleTimer = Math.max(0, this.finaleTimer - dt)

            for(const n of this.music.notes)
            {
                n.mesh.position.y = n.baseY + Math.sin(t * (this.finaleTimer > 0 ? 4.5 : 1.8) + n.phase) * 0.28
                n.mesh.rotation.y = Math.sin(t * 0.9 + n.phase) * 0.35
            }

            const isMusicPlay = this.active?.id === 'music' && this.active.phase === 'playing'
            if(isMusicPlay)
            {
                const a = this.active
                // Groove sutil em 112 BPM
                a.beatTimer += dt
                if(a.beatTimer >= 0.535)
                {
                    a.beatTimer -= 0.535
                    this.hud.playBeatStep(a.beatStep++)
                }

                if(a.subPhase === 'watch')
                {
                    a.watchTimer -= dt
                    if(a.watchTimer <= 0)
                    {
                        if(a.watchIdx < a.sequence.length)
                        {
                            const padIdx = a.sequence[a.watchIdx]
                            const p = this.music.pads[padIdx]
                            p.flashTimer = 0.48
                            this.playSynthTone(p.freq, 0.48, padIdx % 2 === 0 ? 'triangle' : 'sine', 0.15)
                            a.watchIdx++
                            a.watchTimer = 0.60
                        }
                        else
                        {
                            a.subPhase = 'play'
                            a.playIdx = 0
                            this.hud.showToast(this.game.i18n.t('park.music.yourTurn'), 'cyan', 1200)
                        }
                    }
                }
                else
                {
                    a.timeLeft = Math.max(0, a.timeLeft - dt)
                }

                this.hud.updateHud({
                    timeText: a.subPhase === 'watch' ? '👀' : `${Math.ceil(a.timeLeft)}s`,
                    timeWarn: a.subPhase === 'play' && a.timeLeft < 7,
                    timeCrit: a.subPhase === 'play' && a.timeLeft < 3.5,
                    scoreText: `R${a.round}/3 · ${a.score}`,
                    comboText: `${'❤️'.repeat(Math.max(0, a.lives))}`,
                    comboHot: a.lives === 3,
                    hint: a.subPhase === 'watch'
                        ? this.game.i18n.t('park.music.watchHint', { step: a.watchIdx, total: a.sequence.length })
                        : this.game.i18n.t('park.music.playHint', { step: a.playIdx + 1, total: a.sequence.length })
                })

                if(a.subPhase === 'play' && a.timeLeft <= 0)
                {
                    const medal = a.round >= 3 ? 'silver' : (a.round >= 2 ? 'bronze' : 'none')
                    this.finishGame({
                        id: 'music',
                        title: this.game.i18n.t('park.music.title'),
                        score: a.score,
                        scoreText: `${a.score} pts`,
                        medal,
                        color: '#38bdf8',
                        fxPos: new THREE.Vector3(28, 2.2, 38),
                        summaryText: this.game.i18n.t('park.music.timeoutSummary', { round: a.round })
                    })
                }
            }

            // Deteccao dos pads (vale em modo arcade e em livre!)
            for(const p of this.music.pads)
            {
                if(p.flashTimer > 0)
                    p.flashTimer = Math.max(0, p.flashTimer - dt)

                const isIn = Math.abs(playerPos.x - p.pos.x) < 0.95 && Math.abs(playerPos.z - p.pos.z) < 1.35
                if(isIn && !p.inside)
                {
                    p.inside = true
                    p.flashTimer = 0.48
                    this.playSynthTone(p.freq, 0.55, p.index % 2 === 0 ? 'triangle' : 'sine', 0.14)

                    if(isMusicPlay && this.active.subPhase === 'play')
                    {
                        const a = this.active
                        const expected = a.sequence[a.playIdx]
                        if(p.index === expected)
                        {
                            a.score += 200
                            a.playIdx++
                            this.game.world?.confetti?.pop(p.pos.clone().setY(1.2))
                            if(a.playIdx >= a.sequence.length)
                            {
                                a.score += 300 * a.round
                                if(a.round >= 3)
                                {
                                    this.finaleTimer = 7.5
                                    this.finishGame({
                                        id: 'music',
                                        title: this.game.i18n.t('park.music.title'),
                                        score: a.score,
                                        scoreText: this.game.i18n.t('park.music.fullScore', { score: a.score }),
                                        medal: 'gold',
                                        color: '#34cfc4',
                                        fxPos: p.pos.clone().setY(2.2),
                                        summaryText: this.game.i18n.t('park.music.fullSummary')
                                    })
                                    break
                                }
                                else
                                {
                                    this.hud.playComboHit(a.round + 2)
                                    this.hud.showToast(this.game.i18n.t('park.music.roundComplete', { round: a.round }), 'gold', 1300)
                                    this.setupMusicRound(a.round + 1)
                                }
                            }
                        }
                        else
                        {
                            a.lives--
                            this.hud.playErrorBuzz()
                            if(a.lives <= 0)
                            {
                                const medal = a.round >= 3 ? 'silver' : (a.round >= 2 ? 'bronze' : 'none')
                                this.finishGame({
                                    id: 'music',
                                    title: this.game.i18n.t('park.music.title'),
                                    score: a.score,
                                    scoreText: `${a.score} pts`,
                                    medal,
                                    color: '#38bdf8',
                                    fxPos: p.pos.clone().setY(2.0),
                                    summaryText: this.game.i18n.t('park.music.endSummary', { round: a.round })
                                })
                                break
                            }
                            else
                            {
                                this.hud.showToast(this.game.i18n.t('park.music.miss', { lives: a.lives }), 'danger', 1300)
                                a.subPhase = 'watch'
                                a.watchIdx = 0
                                a.watchTimer = 0.65
                                a.playIdx = 0
                            }
                        }
                    }
                    else if(!this.active)
                    {
                        if(p.index === this.music.sequenceStep)
                        {
                            this.music.sequenceStep++
                            if(this.music.sequenceStep >= 4)
                            {
                                this.music.sequenceStep = 0
                                this.unlockChallenge('music', p.pos.clone().setY(2.2))
                            }
                        }
                        else
                        {
                            this.music.sequenceStep = p.index === 0 ? 1 : 0
                        }
                    }
                }
                else if(!isIn)
                {
                    p.inside = false
                }

                const finalePulse = this.finaleTimer > 0 && Math.sin(t * 9 + p.index * 1.4) > 0
                const hot = p.inside || p.flashTimer > 0 || finalePulse
                p.mesh.material = hot ? p.hotMat : p.idleMat
                p.mesh.position.y = hot ? 0.02 : 0.06
                p.spotlight.visible = p.flashTimer > 0 || finalePulse
            }
        }

        return arrowTarget
    },
}
