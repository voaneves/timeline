import * as THREE from 'three/webgpu'
import { color, Fn, sin, uv, vec4 } from 'three/tsl'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import { Area } from './Area.js'
import { ParkArcadeHud } from './ParkArcadeHud.js'
import { agroMethods } from './PassionPark/AgroGame.js'
import { techMethods } from './PassionPark/TechGame.js'
import { bizMethods } from './PassionPark/BizGame.js'
import { musicMethods } from './PassionPark/MusicGame.js'
import { gymMethods } from './PassionPark/GymGame.js'

const _boostF = new THREE.Vector3()

/**
 * Parque das Paixoes — Distritos Autorais (Península Leste):
 * 1. Fazenda Horizonte (Agro)      (24, 0, -16): Celeiro, Silo, Catavento, Cerca & Lavoura dourada
 * 2. Hub Tech & Engenharia         (54, 0, -10): Terraco High-Tech, Marquise Vidro/Aco, Fibras Opticas & Holo Core
 * 3. Praca Negocios & Estrategia   (56, 0,  22): Praca Travertino, Mini Skyline Vidro/Ouro & Grafico 3D
 * 4. Orla da Harmonia (Musica)     (28, 0,  38): Deck Costeiro, Concha Acustica, Varal de Luzes & Piano Gigante
 * 5. Iron Arena (Musculacao)       (16, 0,  12): Pergolado Industrial, Supino 220kg, Halteres & Anilheiro
 */
export class PassionParkArea extends Area
{
    constructor(model)
    {
        super(model)

        this.parkGroup = new THREE.Group()
        this.game.scene.add(this.parkGroup)

        // Mantem compatibilidade defensiva se algum modulo ler area.state
        this.state = 0

        this.sounds = {
            step: this.game.audio.register({
                path: 'sounds/circuit/checkpoint/Win Score 1.mp3',
                autoplay: false,
                loop: false,
                volume: 0.42,
                antiSpam: 0.08,
                onPlay: (item, step = 0) =>
                {
                    item.rate = 1 + step * 0.08
                }
            }),
            win: this.game.audio.register({
                path: 'sounds/circuit/finish/Big Win Fanfare 2.mp3',
                autoplay: false,
                loop: false,
                volume: 0.45
            }),
            coin: this.game.audio.register({
                path: 'sounds/achievements/Money Reward 2.mp3',
                autoplay: false,
                loop: false,
                volume: 0.35,
                antiSpam: 0.08
            })
        }

        this.completed = new Set()
        this.active = null
        this.spectacles = []
        this.skyOverrideActive = false
        this.vehicleAuraTimer = 0
        this.finaleTimer = 0
        this.gymHitLockTimer = 0

        this.hud = new ParkArcadeHud(this.game, {
            onAbort: () => this.stopActiveGame(true),
            onReplay: (id) => this.replayGame(id),
            onTimingHit: () => this.handleGymTimingHit()
        })

        this.fxGroup = new THREE.Group()
        this.game.scene.add(this.fxGroup)

        this.setMaterials()
        this.setGuideArrow()
        this.setVehicleAura()
        this.setAgroArena()
        this.setTechArena()
        this.setBusinessArena()
        this.setMusicArena()
        this.setGymArena()
        this.setupArcadeKeys()
        this.setAchievement()

        // Somente parkGroup entra em hideable: fxGroup (aura de vitoria/seta) acompanha o veiculo pela ilha toda
        this.objects.hideable.push(this.parkGroup)
        if(this.frustum)
        {
            const baseTest = this.frustum.test
            this.frustum.test = () =>
            {
                this.frustum.alwaysVisible = Boolean(this.active) || this.vehicleAuraTimer > 0 || this.spectacles.length > 0
                baseTest()
            }
        }

        if(this.game.worldManager?.isUnderwater)
        {
            for(const object3D of this.objects.hideable)
                object3D.visible = false
            this.fxGroup.visible = false
            if(this.frustum)
                this.frustum.isIn = false
        }
        else
        {
            this.frustum?.test()
        }
    }

    alphaGlowMat(hex, opacity = 0.55, mult = 1.65)
    {
        const m = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(mult)), opacity))()
        return m
    }

    setGuideArrow()
    {
        const group = new THREE.Group()
        const mat = this.glowMat('#fde047', 2.0)
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.65), mat)
        shaft.position.z = -0.18
        group.add(shaft)
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 4), mat)
        tip.rotation.x = Math.PI * 0.5
        tip.position.z = 0.36
        group.add(tip)
        group.visible = false
        this.fxGroup.add(group)
        this.guideArrow = group
    }

    setVehicleAura()
    {
        const mat = this.alphaGlowMat('#38bdf8', 0.72, 2.2)
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.98, 28), mat)
        ring.rotation.x = -Math.PI * 0.5
        ring.visible = false
        this.fxGroup.add(ring)
        this.vehicleAura = ring
    }

    setupArcadeKeys()
    {
        window.addEventListener('keydown', (e) =>
        {
            if(!this.active) return
            if(e.code === 'Space' && this.active.id === 'gym' && this.active.phase === 'playing')
            {
                e.preventDefault()
                e.stopImmediatePropagation()
                this.handleGymTimingHit()
            }
        }, true)
    }

    replayGame(id)
    {
        if(id === 'agro') this.startAgroGame()
        else if(id === 'tech') this.startTechGame()
        else if(id === 'business') this.startBizGame()
        else if(id === 'music') this.startMusicGame()
        else if(id === 'gym') this.startGymGame()
    }

    restoreAgroPrompt()
    {
        if(this.game.interactivePoints.temporaryHidden || this.game.worldManager?.isUnderwater) return
        this.agro?.prompt?.show()
    }

    stopActiveGame(restoreSky = true)
    {
        if(!this.active) return
        const id = this.active.id
        this.active = null
        this.hud.hideHud()
        if(this.guideArrow) this.guideArrow.visible = false

        if(id === 'agro' && this.agro)
        {
            for(const p of this.agro.pods) p.mesh.visible = false
            this.restoreAgroPrompt()
        }
        else if(id === 'tech' && this.tech)
        {
            this.tech.beam.visible = false
            for(const sw of this.tech.sweepers) sw.mesh.visible = false
            for(const g of this.tech.glitches) g.mesh.visible = false
            if(restoreSky && this.skyOverrideActive)
            {
                this.game.dayCycles?.override?.end(0.5)
                this.skyOverrideActive = false
            }
        }
        else if(id === 'business' && this.biz)
        {
            this.biz.unicornOrb.visible = false
            this.biz.diamondOrb.mesh.visible = false
            this.biz.rampArrow.visible = false
            for(const b of this.biz.bears) b.mesh.visible = false
            for(const o of this.biz.ipos) o.mesh.visible = false
            for(const c of this.biz.coins) c.mesh.visible = !c.collected
        }
        else if(id === 'music' && this.music)
        {
            for(const p of this.music.pads)
            {
                p.spotlight.visible = false
                p.flashTimer = 0
            }
        }
        else if(id === 'gym' && this.gym)
        {
            this.hud.setTimingGauge(false)
            for(const l of this.gym.lamps) l.material = this.palette.warmBulb
        }
    }

    startGameCommon(state)
    {
        this.stopActiveGame(true)
        this.hud.hideResult()
        this.active = {
            ...state,
            phase: 'countdown',
            countdown: 2.4,
            lastBeat: 4,
            combo: 1,
            comboTimer: 0
        }
        this.hud.showHud({
            id: state.id,
            icon: state.icon,
            title: state.title,
            scoreLabel: state.scoreLabel,
            timeLabel: state.timeLabel,
            comboLabel: state.comboLabel,
            hint: state.hint
        })
    }

    spawnVictorySpectacle(pos, hexColor = '#ffd166', medal = 'gold')
    {
        if(!this.spectaclePillarGeo)
        {
            this.spectaclePillarGeo = new THREE.CylinderGeometry(1.1, 1.8, 22, 16, 1, true)
            this.spectacleRingGeo = new THREE.RingGeometry(0.9, 1.35, 28)
            this.spectaclePillarMats = new Map()
            this.spectacleRingMats = new Map()
        }

        let pillarMat = this.spectaclePillarMats.get(hexColor)
        if(!pillarMat)
        {
            pillarMat = this.alphaGlowMat(hexColor, 0.55, 2.2)
            this.spectaclePillarMats.set(hexColor, pillarMat)
        }
        const pillar = new THREE.Mesh(this.spectaclePillarGeo, pillarMat)
        pillar.position.set(pos.x, 11, pos.z)
        this.fxGroup.add(pillar)

        let ringMat = this.spectacleRingMats.get(hexColor)
        if(!ringMat)
        {
            ringMat = this.alphaGlowMat(hexColor, 0.85, 2.2)
            this.spectacleRingMats.set(hexColor, ringMat)
        }
        const ring = new THREE.Mesh(this.spectacleRingGeo, ringMat)
        ring.rotation.x = -Math.PI * 0.5
        ring.position.set(pos.x, 0.16, pos.z)
        this.fxGroup.add(ring)

        this.spectacles.push({ pillar, ring, age: 0, maxAge: 4.5 })
        this.vehicleAuraTimer = 12.0

        if(this.game.world?.confetti)
        {
            const base = pos.clone().setY(2.2)
            this.game.world.confetti.pop(base)
            setTimeout(() => this.game.world?.confetti?.pop(base.clone().add(new THREE.Vector3(2.4, 0.8, -1.8))), 260)
            setTimeout(() => this.game.world?.confetti?.pop(base.clone().add(new THREE.Vector3(-2.4, 1.1, 2.0))), 520)
        }
        this.hud.playFanfare(medal)
    }

    finishGame({ id, title, score, scoreText, medal, color, fxPos, summaryText })
    {
        this.stopActiveGame(true)
        const rec = this.hud.saveRecord(id, score, medal)
        if(medal !== 'none')
        {
            this.unlockChallenge(id, fxPos)
            this.spawnVictorySpectacle(fxPos, color, medal)
        }
        else
        {
            this.hud.playErrorBuzz()
        }
        this.hud.showResult({
            id,
            title,
            scoreText,
            medal,
            bestScore: rec.bestScore,
            isNewBest: rec.isNewBest,
            summaryText
        })
    }

    mat(hex)
    {
        return new MeshDefaultMaterial({
            colorNode: color(hex),
            hasWater: false,
            hasLightBounce: false
        })
    }

    glowMat(hex, mult = 1.6)
    {
        const m = new THREE.MeshBasicNodeMaterial()
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(mult)), 1))()
        return m
    }

    glassMat(hex, opacity = 0.35)
    {
        const m = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        m.outputNode = Fn(() => vec4(MeshDefaultMaterial.revealDiscardNodeBuilder(this.game, color(hex).mul(1.25)), opacity))()
        return m
    }

    setMaterials()
    {
        this.palette = {
            silver:     this.mat('#cbd5e1'),
            steel:      this.mat('#475569'),
            dark:       this.mat('#1e293b'),
            pianoBlk:   this.mat('#151820'),
            agroGrn:    this.mat('#2d8a4e'),
            agroGold:   this.mat('#eab308'),
            hay:        this.mat('#f5c542'),
            barnRed:    this.mat('#b91c1c'),
            soil:       this.mat('#6b4423'),
            wood:       this.mat('#8b5a2b'),
            cedar:      this.mat('#c67c3b'),
            leather:    this.mat('#6b3f24'),
            navy:       this.mat('#1d4ed8'),
            teal:       this.mat('#14b8a6'),
            redPlate:   this.mat('#dc2626'),
            bluPlate:   this.mat('#2563eb'),
            ylwPlate:   this.mat('#facc15'),
            ivory:      this.mat('#f8fafc'),
            shellIvory: this.mat('#f1ebe0'),
            travertine: this.mat('#e7dec8'),
            stone:      this.mat('#94a3b8'),
            rubber:     this.mat('#262933'),
            techGlass:  this.glassMat('#38bdf8', 0.32),
            warmBulb:   this.glowMat('#ffe28a', 1.85),
            goldGlow:   this.glowMat('#ffd166', 1.9),
        }
    }

    addStatic(model, x, y, z, colliders, friction = 0.35)
    {
        model.position.set(x, y, z)
        return this.game.objects.add(
            { model, parent: this.parkGroup, updateMaterials: false },
            { type: 'fixed', position: new THREE.Vector3(x, y, z), rotation: model.quaternion.clone(), enabled: true, friction, colliders }
        )
    }

    addDynamic(model, x, y, z, colliders, mass = 0.25, hitSound = 'hitDefault')
    {
        model.position.set(x, y, z)
        return this.game.objects.add(
            { model, parent: this.parkGroup, updateMaterials: false },
            {
                type: 'dynamic',
                position: new THREE.Vector3(x, y, z),
                rotation: model.quaternion.clone(),
                enabled: true,
                mass,
                friction: 0.55,
                restitution: 0.2,
                canSleep: true,
                onCollision: (force, position) =>
                {
                    this.game.audio.groups.get(hitSound)?.playRandomNext(force, position)
                },
                colliders
            }
        )
    }

    unlockChallenge(id, fxPos)
    {
        this.game.achievements.setProgress('parkTrophies', id)
        this.game.world?.visualVehicle?.unlockCargoTrophy(id)
        this.game.hud?.refreshMeta?.()

        if(!this.completed.has(id))
        {
            this.completed.add(id)
            this.sounds.win.play()
        }

        if(fxPos && this.game.world?.confetti)
            this.game.world.confetti.pop(fxPos)

        this.game.notifications?.show(
            /* html */`<div class="discovery">${this.game.i18n.t(`park.${id}.won`)}</div>`,
            'discovery',
            4.5,
            null,
            `park-won-${id}`
        )
    }

    playSynthTone(freq, duration = 0.45, wave = 'triangle', gainPeak = 0.12)
    {
        this.game.audio?.playSynthTone({ freq, duration, wave, peak: gainPeak })
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'circuit')
        })
    }

    update()
    {
        if(this.game.worldManager?.isUnderwater)
        {
            if(this.active) this.stopActiveGame(true)
            return
        }

        const t = this.game.ticker.elapsedScaled
        const dt = Math.min(0.05, this.game.ticker.delta || 0.016)
        const playerPos = this.game.player.position

        if(this.gymHitLockTimer > 0)
            this.gymHitLockTimer = Math.max(0, this.gymHitLockTimer - dt)

        // Espetaculos visuais (pilar celeste + onda expansiva)
        for(let i = this.spectacles.length - 1; i >= 0; i--)
        {
            const sp = this.spectacles[i]
            sp.age += dt
            const p = sp.age / sp.maxAge
            if(p >= 1)
            {
                this.fxGroup.remove(sp.pillar)
                this.fxGroup.remove(sp.ring)
                this.spectacles.splice(i, 1)
                continue
            }
            const fade = Math.max(0, 1 - p)
            sp.pillar.scale.set(1 + p * 0.6, 1, 1 + p * 0.6)
            sp.ring.scale.setScalar(1 + p * 14)
            sp.pillar.visible = fade > 0.08 && (p < 0.7 || Math.sin(p * 40) > 0)
            sp.ring.visible = fade > 0.06
        }

        // Hyper-Aura 12s na picape apos vencer qualquer desafio
        if(this.vehicleAuraTimer > 0)
        {
            this.vehicleAuraTimer = Math.max(0, this.vehicleAuraTimer - dt)
            this.vehicleAura.visible = true
            this.vehicleAura.position.set(playerPos.x, 0.14, playerPos.z)
            this.vehicleAura.rotation.z = t * 3.2
            const pulse = 1 + Math.sin(t * 8) * 0.08
            this.vehicleAura.scale.setScalar(pulse)

            const pv = this.game.physicalVehicle
            if(pv && this.game.player.accelerating > 0.15 && pv.xzSpeed < 22)
            {
                const body = pv.chassis?.physical?.body
                if(body)
                {
                    const boostF = _boostF.copy(pv.forward).multiplyScalar(pv.chassis.mass * dt * 4.5)
                    body.applyImpulse({ x: boostF.x, y: 0, z: boostF.z }, true)
                }
            }
        }
        else if(this.vehicleAura)
        {
            this.vehicleAura.visible = false
        }

        // Gerenciar fase de contagem regressiva / saida por distancia
        let arrowTarget = null
        if(this.active)
        {
            if(playerPos.distanceTo(this.active.center) > 62)
            {
                this.stopActiveGame(true)
            }
            else if(this.active.phase === 'countdown')
            {
                this.active.countdown -= dt
                const beat = Math.ceil(this.active.countdown)
                if(beat !== this.active.lastBeat && beat >= 1)
                {
                    this.active.lastBeat = beat
                    this.hud.showCountdown(String(beat), false)
                    this.hud.playCountdownBeep(false)
                }
                if(this.active.countdown <= 0)
                {
                    this.active.phase = 'playing'
                    if(this.active.id === 'agro') this.restoreAgroPrompt()
                    this.hud.showCountdown(this.game.i18n.t('park.arcade.go'), true)
                    this.hud.playCountdownBeep(true)
                    setTimeout(() => this.hud.showCountdown(null), 650)
                }
            }
            else if(this.active.comboTimer > 0)
            {
                this.active.comboTimer = Math.max(0, this.active.comboTimer - dt)
                if(this.active.comboTimer === 0 && this.active.combo > 1)
                    this.active.combo = 1
            }
        }

        arrowTarget = this.updateAgro(t, dt, playerPos, arrowTarget)
        arrowTarget = this.updateTech(t, dt, playerPos, arrowTarget)
        if(arrowTarget === false)
            return
        arrowTarget = this.updateBiz(t, dt, playerPos, arrowTarget)
        arrowTarget = this.updateMusic(t, dt, playerPos, arrowTarget)
        arrowTarget = this.updateGym(t, dt, playerPos, arrowTarget)

        // Atualizar seta-guia 3D sobre a picape
        if(this.guideArrow)
        {
            if(arrowTarget && this.active?.phase === 'playing')
            {
                this.guideArrow.visible = true
                this.guideArrow.position.set(playerPos.x, playerPos.y + 2.65 + Math.sin(t * 4) * 0.1, playerPos.z)
                const dx = arrowTarget.x - playerPos.x
                const dz = arrowTarget.z - playerPos.z
                this.guideArrow.rotation.y = Math.atan2(dx, dz)
            }
            else
            {
                this.guideArrow.visible = false
            }
        }
    }
}

Object.assign(PassionParkArea.prototype, agroMethods, techMethods, bizMethods, musicMethods, gymMethods)
