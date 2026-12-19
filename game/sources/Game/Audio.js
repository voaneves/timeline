import * as THREE from 'three/webgpu'
import { Howl, Howler } from 'howler'
import { getGame } from './gameInstance.js'
import { remapClamp, clamp } from './utilities/maths.js'
import gsap from 'gsap'
import { Events } from './Events.js'
import { storageGet, storageSet } from './utilities/storage.js'

export class Audio
{
    constructor()
    {
        this.game = getGame()

        this.initiated = false
        this.groups = new Map()
        this.events = new Events()
        this._tempPos = new THREE.Vector3()
        this._fallbackSynthCtx = null
        this.windowBlurred = false
        this.pausedByBlur = false

        this.setMute()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 14)
    }

    init()
    {
        this.initiated = true

        this.setPlaylist()
        this.setAmbients()
        this.setOneOffs()

        // Toca todos os autoplays que não iniciaram por falta de inicialização
        this.groups.forEach((group, name) =>
        {
            for(const item of group.items)
            {
                if(item.autoplay && !item.playing)
                    item.play()
            }
        })
    }

    register(options = {})
    {
        // Grupo
        const groupName = options.group ?? 'all'
        let group = this.groups.get(groupName)

        if(!group)
        {
            group = {}
            group.items = []
            group.lastPlayedId = -1
            group.playRandomNext = (...parameters) =>
            {
                const len = group.items.length
                if(len === 0)
                    return

                let id = 0
                if(len === 2)
                {
                    id = (group.lastPlayedId + 1) % 2
                }
                else if(len >= 3)
                {
                    const delta = 1 + Math.floor(Math.random() * (len - 1))
                    id = (Math.max(0, group.lastPlayedId) + delta) % len
                }

                const item = group.items[id]
                item?.play(...parameters)
            }
            group.play = (...parameters) =>
            {
                if(group.items.length === 0)
                    return

                const id = (group.lastPlayedId + 1) % group.items.length

                const item = group.items[id]
                item?.play(...parameters)
            }
            this.groups.set(groupName, group)
        }

        const item = {}
        item.howl = new Howl({
            src: [ options.path ],
            pool: 2,
            autoplay: (this.initiated && options.autoplay && !options.lazy) ?? false,
            loop: options.loop ?? false,
            volume: options.volume ?? 0.5,
            preload: options.preload ?? !options.lazy,
            onloaderror: () =>
            {
                console.error(`Audio > Load error > ${options.path}`, options)
            },
            onend: () =>
            {
                // Em loop o Howler chama onend a cada volta, mas o som segue tocando
                if(!options.loop)
                    item.playing = false
            }
        })
        item.positions = options.positions ?? null
        if(item.positions !== null && !(item.positions instanceof Array))
            item.positions = [ item.positions ]
        item.distanceFade = options.distanceFade ?? null
        item.rate = options.rate ?? 1
        item.volume = options.volume ?? 0.5
        item.antiSpam = options.antiSpam ?? 0.1
        item.lastPlay = -Infinity
        item.onPlaying = options.onPlaying ?? null
        item.onPlay = options.onPlay ?? null
        item.surfaceOnly = options.surfaceOnly ?? false
        // lazy: loop de ambiente que so baixa e toca quando fica audivel (ver update)
        item.lazy = options.lazy ?? false
        item.loaded = options.preload ?? !item.lazy
        item.autoplay = (options.autoplay ?? false) && !item.lazy
        item.playing = (this.initiated && options.autoplay && !item.lazy) ?? false
        item.id = group.items.length

        item.play = (...parameters) =>
        {
            if(!this.initiated)
            {
                return
            }

            // Carrega
            if(!item.loaded)
            {
                item.loaded = true
                item.howl.load()
            }

            // Anti-spam
            if(item.antiSpam)
            {
                if(this.game.ticker.elapsed - item.lastPlay < item.antiSpam)
                    return
            }

            // Vínculo de reprodução
            if(typeof item.onPlay === 'function')
                item.onPlay(item, ...parameters)
                
            // Toca
            item.howl.play()

            // Salva a última reprodução para o anti-spam
            item.lastPlay = this.game.ticker.elapsed
            item.playing = true

            // Salva para o grupo
            group.lastPlayedId = item.id
        }

        group.items.push(item)

        return item
    }

    setPlaylist()
    {
        this.playlist = {}
        this.playlist.songs = [
            {
                path: 'sounds/musics/Sudo.mp3',
                nameKey: 'audio.song.brisa'
            },
            {
                path: 'sounds/musics/Boy.mp3',
                nameKey: 'audio.song.horizonte'
            },
            {
                path: 'sounds/musics/Baguira.mp3',
                nameKey: 'audio.song.mare'
            },
        ]
        this.playlist.index = (Math.floor(Date.now() / 1000 / 60 / 3) % this.playlist.songs.length) // Música diferente a cada X minutos
        // this.playlist.index = -1 // Different music every X minutes
        this.playlist.current = null
        this.playlist.switching = false

        for(const song of this.playlist.songs)
        {
            song.loaded = false
            song.sound = new Howl({
                src: [ song.path ],
                pool: 0,
                autoplay: false,
                loop: false,
                preload: false,
                volume: 0.2,
                onload: () =>
                {
                    song.loaded = true
                },
                onend: () =>
                {
                    this.playlist.next()
                }
            })
        }

        this.playlist.next = () =>
        {
            if(this.playlist.switching)
                return

            this.playlist.switching = true

            // Som de troca de disco
            this.game.audio.groups.get('discChange').play()

            // Anterior
            if(this.playlist.current)
            {
                this.playlist.current.sound.stop()
            }
            
            gsap.delayedCall(3, () =>
            {
                this.playlist.index++

                if(this.playlist.index >= this.playlist.songs.length)
                    this.playlist.index = 0

                // Novo
                this.playlist.current = this.playlist.songs[this.playlist.index]

                if(!this.playlist.current.loaded)
                {
                    this.playlist.current.loaded = true
                    this.playlist.current.sound.load()
                }

                this.playlist.current.sound.play()

                // Notificação
                const songName = this.game.i18n.t(this.playlist.current.nameKey)
                const html = /* html */`
                    <div class="top">
                        <div class="title">${this.game.i18n.t('audio.nowPlaying')}<br /><span class="song-name">${songName}</span></div>
                        <div class="music-note-icon"></div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'song',
                    5,
                    // () => {
                    // }
                )
                
                this.playlist.switching = false
            })
        }

        this.playlist.play = () =>
        {
            this.playlist.current = this.playlist.songs[this.playlist.index]

            if(!this.playlist.current.loaded)
            {
                this.playlist.current.loaded = true
                this.playlist.current.sound.load()
            }

            this.playlist.current.sound.play()
        }

        if(import.meta.env.VITE_MUSIC)
        {
            this.playlist.play()
        }
    }

    setAmbients()
    {
        const getRandomDirection = (distance = 30) =>
        {
            return new THREE.Vector3(
                this.game.view.focusPoint.position.x + ((Math.random() < 0.5) ? distance : - distance),
                this.game.view.focusPoint.position.y,
                this.game.view.focusPoint.position.z + ((Math.random() < 0.5) ? distance : - distance)
            )
        }
        
        // Piados de pássaros
        {
            const tweetsPaths = [
                'sounds/birdTweets/24074 small bird tweet calling-full-1.mp3',
                'sounds/birdTweets/24074 small bird tweet calling-full-2.mp3',
                'sounds/birdTweets/20711 finch bird isolated tweet-full.mp3',
                'sounds/birdTweets/30673 Yellowhammer bird tweet 3-full.mp3',
                'sounds/birdTweets/31062 Ortolan bird tweet-full.mp3',
                'sounds/birdTweets/31451 Ortolan bunting bird isolated tweet-full.mp3',
            ]

            const tweets = []
            for(const path of tweetsPaths)
                tweets.push(
                    this.register({
                        group: 'birdTweet',
                        path: path,
                        autoplay: false,
                        loop: false,
                        volume: 0.3,
                        positions: new THREE.Vector3(),
                        onPlay: (item) =>
                        {
                            item.volume = 0.2 + Math.random() * 0.3
                            item.rate = 1 + Math.random() * 0.7
                            item.positions[0].copy(getRandomDirection())
                        }
                    })
                )


            const tryPlay = () =>
            {
                // Chance de disparar
                if(!this.game.worldManager?.isUnderwater && !this.game.dayCycles.intervalEvents.get('night').inInterval && Math.random() < 0.5)
                {
                    const sound = tweets[Math.floor(Math.random() * tweets.length)]
                    sound.play()
                }

                // Espera antes de tentar de novo
                gsap.delayedCall(0.5 + Math.random() * 5, tryPlay)
            }
            tryPlay()
        }
        
        // Coruja
        {
            const sound = this.register({
                group: 'owl',
                path: 'sounds/owl/OwlHootingReverberantSeveral_Rik8a_03.mp3',
                autoplay: false,
                loop: false,
                volume: 0.3,
                positions: new THREE.Vector3(),
                onPlay: (item) =>
                {
                    item.volume = 0.2 + Math.random() * 0.25
                    item.rate = 1 + Math.random() * 0.3
                    item.positions[0].copy(getRandomDirection())
                }
            })

            const tryPlay = () =>
            {
                // Chance de disparar
                if(!this.game.worldManager?.isUnderwater && this.game.dayCycles.intervalEvents.get('night').inInterval && Math.random() < 0.5)
                {
                    sound.play()
                }

                // Espera antes de tentar de novo
                gsap.delayedCall(30 + Math.random() * 60, tryPlay)
            }
            gsap.delayedCall(30 + Math.random() * 60, tryPlay)
        }

        // Galo
        {
            const sound = this.register({
                group: 'rooster',
                path: 'sounds/rooster/rooster-crowing.mp3',
                autoplay: false,
                loop: false,
                volume: 0.1,
                positions: new THREE.Vector3(),
                onPlay: (item) =>
                {   
                    item.volume = 0.1 + Math.random() * 0.2
                    item.positions[0].copy(getRandomDirection())
                }
            })

            this.game.dayCycles.events.on('night', (inInterval) =>
            {
                if(!inInterval && !this.game.worldManager?.isUnderwater)
                    sound.play()
            })
        }

        // Lobo
        {
            const sound = this.register({
                group: 'wolf',
                path: 'sounds/wolf/TimberWolvesGroupHowlingSomeWhimpering_S2h0E_04.mp3',
                autoplay: false,
                loop: false,
                volume: 0.1,
                positions: new THREE.Vector3(),
                onPlay: (item) =>
                {   
                    item.volume = 0.1 + Math.random() * 0.2
                    item.positions[0].copy(getRandomDirection())
                }
            })

            this.game.dayCycles.events.on('deepNight', (inInterval) =>
            {
                if(inInterval && !this.game.worldManager?.isUnderwater)
                    sound.play()
            })
        }

        // Grilos
        {
            const sound = this.register({
                group: 'crickets',
                path: 'sounds/crickets/Crickets.mp3',
                autoplay: true,
                loop: true,
                surfaceOnly: true,
                volume: this.game.dayCycles.intervalEvents.get('night').inInterval ? 0.65 : 0
            })

            this.game.dayCycles.events.on('night', (inInterval) =>
            {
                gsap.to(sound, { volume: inInterval ? 0.65 : 0, duration: 15, overwrite: true })
            })
        }

        // Guizos de Natal
        this.register({
            group: 'jingleBells',
            path: 'sounds/jingleBells/Mountain Audio - Christmas Bells.mp3',
            lazy: true,
            autoplay: true,
            loop: true,
            surfaceOnly: true,
            volume: 0,
            onPlaying: (item) =>
            {
                const sine = Math.sin(this.game.ticker.elapsedScaled * 0.1) * 0.5 + 0.5
                const targetVolume = Math.max(0, this.game.weather.snow.value) * 0.35 * sine

                const easing = targetVolume > item.volume ? 0.005 : 0.05
                item.volume += (targetVolume - item.volume) * this.game.ticker.deltaScaled * easing
            }
        })

        // Chuva
        this.register({
            group: 'rain',
            path: 'sounds/rain/soundjay_rain-on-leaves_main-01.mp3',
            lazy: true,
            autoplay: true,
            loop: true,
            surfaceOnly: true,
            volume: 0,
            onPlaying: (item) =>
            {
                const snowAttenuation = remapClamp(this.game.weather.snow.value, 0, 0.6, 1, 0)
                const rainVolume = remapClamp(this.game.weather.rain.value, 0.1, 0.6, 0, 1)
                item.volume = rainVolume * snowAttenuation
            }
        })

        // Vento
        this.register({
            group: 'wind',
            path: 'sounds/wind/13582-wind-in-forest-loop.mp3',
            lazy: true,
            autoplay: true,
            loop: true,
            surfaceOnly: true,
            volume: 0,
            onPlaying: (item) =>
            {
                item.volume = Math.pow(remapClamp(this.game.weather.wind.value, 0.3, 1, 0, 1), 3) * 0.7
            }
        })

        // Ondas
        this.register({
            group: 'waves',
            path: 'sounds/waves/lake-waves.mp3',
            lazy: true,
            autoplay: true,
            loop: true,
            surfaceOnly: true,
            volume: 0,
            onPlaying: (item) =>
            {
                const distanceToSide = Math.min(
                    this.game.terrain.size / 2 - Math.abs(this.game.player.position.x),
                    this.game.terrain.size / 2 - Math.abs(this.game.player.position.z)
                )
                item.volume = Math.pow(remapClamp(distanceToSide, 0, 40, 1, 0.1), 2) * 0.7
            }
        })

        // Fogo do forno (área de Projetos)
        {
            const positions = []
            if(this.game.world.areas?.projects)
                positions.push(this.game.world.areas.projects.references.items.get('oven')[0].position)

            if(positions.length)
            {
                this.game.audio.register({
                    group: 'ovenFire',
                    path: 'sounds/fire/Mountain Audio - Fire Burning in a Wood Stove 1.mp3',
                    lazy: true,
                    autoplay: true,
                    loop: true,
                    surfaceOnly: true,
                    volume: 0.8,
                    positions: positions,
                    distanceFade: 13,
                })
            }
        }

        // Fogueira do Início: nasce sem posição (muda e inaudível); LandingArea acrescenta a dela ao acender
        this.game.audio.register({
            group: 'campfire',
            path: 'sounds/fire/Fire Burning.mp3',
            lazy: true,
            autoplay: true,
            loop: true,
            surfaceOnly: true,
            volume: 1,
            positions: [],
            distanceFade: 13,
        })
    }

    setOneOffs()
    {
        this.register({
            group: 'discChange',
            path: 'sounds/jukebox/DVDPlayerChangeDisc_BW.49824.mp3',
            autoplay: false,
            loop: false,
            volume: 0.3,
        })
        
        this.register({
            group: 'slide',
            path: 'sounds/mechanism/slide.mp3',
            autoplay: false,
            volume: 0.18
        })

        this.register({
            group: 'click',
            path: 'sounds/mechanism/click.mp3',
            autoplay: false,
            volume: 0.25,
            onPlay: (item, isOpen = true) =>
            {
                item.rate = isOpen ? 1 : 0.6
            }
        })

        this.register({
            group: 'assemble',
            path: 'sounds/mechanism/assemble.mp3',
            autoplay: false,
            volume: 0.3
        })

        // Impactos padrão
        {
            const paths = [
                [ 'sounds/hits/defaults/Stone_Hit_Crash_106-2.mp3', 0.35 ],
                [ 'sounds/hits/defaults/Stone_Hit_Crash_071-1.mp3', 0.35 ],
                [ 'sounds/hits/defaults/Stone_Hit_Crash_106-1.mp3', 0.35 ],
                [ 'sounds/hits/defaults/Impact Soft 01.mp3', 0.8 ],
                [ 'sounds/hits/defaults/Impact Soft 02.mp3', 0.8 ],
                [ 'sounds/hits/defaults/Impact Soft 03.mp3', 0.8 ],
                [ 'sounds/hits/defaults/Impact Soft 04.mp3', 0.8 ],
            ]

            for(const [path, baseVolume] of paths)
            {
                this.register({
                    group: 'hitDefault',
                    path: path,
                    autoplay: false,
                    volume: baseVolume,
                    antiSpam: 0.1,
                    positions: new THREE.Vector3(),
                    distanceFade: 20,
                    onPlay: (item, force, position) =>
                    {
                        item.positions[0].copy(position)
                        const forceVolume = remapClamp(force, 0, 200, 0, 1)
                        item.volume = baseVolume * forceVolume
                        item.rate = 0.9 + Math.random() * 0.2
                    }
                })
            }
        }

        // Impactos de tijolos
        {
            const paths = [
                [ 'sounds/hits/bricks/24445 brick light hitting-full-2.mp3', 0.6 ],
                [ 'sounds/hits/bricks/41559 Stone brick fall hit 01-full-1.mp3', 0.6 ],
                [ 'sounds/hits/bricks/41563 Stone brick fall hit 05-full-1.mp3', 0.6 ],
                [ 'sounds/hits/bricks/BrickSetDown_BW.5803-1.mp3', 0.6 ],
            ]

            for(const [path, baseVolume] of paths)
            {
                this.register({
                    group: 'hitBrick',
                    path: path,
                    autoplay: false,
                    volume: baseVolume,
                    antiSpam: 0.1,
                    positions: new THREE.Vector3(),
                    distanceFade: 20,
                    onPlay: (item, force, position) =>
                    {
                        item.positions[0].copy(position)
                        item.volume = baseVolume * Math.pow(remapClamp(force, 5, 20, 0, 1), 2)
                        item.rate = 0.9 + Math.random() * 0.2
                    }
                })
            }
        }

        // Impactos de metal
        {
            const paths = [
                [ 'sounds/hits/metal/EQUIPTact_Fire Gear_SDFIRE0411.mp3', 0.6 ],
                [ 'sounds/hits/metal/Metal Clip Hit.mp3', 0.6 ],
                [ 'sounds/hits/metal/Metalic 3.mp3', 0.6 ],
            ]

            for(const [path, baseVolume] of paths)
            {
                this.register({
                    group: 'hitMetal',
                    path: path,
                    autoplay: false,
                    volume: baseVolume,
                    antiSpam: 0.1,
                    positions: new THREE.Vector3(),
                    distanceFade: 20,
                    onPlay: (item, force, position) =>
                    {
                        item.positions[0].copy(position)
                        item.volume = baseVolume * Math.pow(remapClamp(force, 5, 20, 0, 1), 2)
                        item.rate = 0.9 + Math.random() * 0.2
                    }
                })
            }
        }
    }

    setMute()
    {
        this.mute = {}

        this.mute.active = false

        this.mute.toggle = () =>
        {
            if(this.mute.active)
                this.mute.deactivate()
            else
                this.mute.activate()
        }

        this.mute.activate = () =>
        {
            if(this.mute.active)
                return
            
            Howler.mute(true)
            this.mute.active = true
            storageSet('soundToggle', '1')
            document.documentElement.classList.add('is-audio-muted')
            this.events.trigger('muteChange', [ true ])
        }

        this.mute.deactivate = () =>
        {
            if(!this.mute.active)
                return
            
            if(!this.windowBlurred)
                Howler.mute(false)
            this.mute.active = false
            storageSet('soundToggle', '0')
            document.documentElement.classList.remove('is-audio-muted')
            this.events.trigger('muteChange', [ false ])
        }

        // Do local storage
        const soundToggleLocal = storageGet('soundToggle')
        if(soundToggleLocal !== null && soundToggleLocal === '1')
            this.mute.activate()

        // Teclado
        this.game.inputs.addActions([
            { name: 'mute', categories: [ 'intro', 'modal', 'menu', 'racing', 'cinematic', 'wandering' ], keys: [ 'Keyboard.l' ] },
        ])
        this.game.inputs.events.on('mute', (action) =>
        {
            if(action.active)
                this.mute.toggle()
        })

        // Foco / perda de foco da aba
        window.addEventListener('blur', () =>
        {
            this.windowBlurred = true
            Howler.mute(true)

            const currentSound = this.playlist?.current?.sound
            if(currentSound?.playing?.())
            {
                this.pausedByBlur = true
                currentSound.pause()
            }
        })

        window.addEventListener('focus', () =>
        {
            this.windowBlurred = false
            if(!this.mute.active)
            {
                Howler.mute(false)

                const currentSound = this.playlist?.current?.sound
                if(currentSound && this.pausedByBlur && !this.playlist?.switching)
                    currentSound.play()
            }
            this.pausedByBlur = false
        })

    }

    setUnderwaterFilter(active)
    {
        try
        {
            const ctx = Howler.ctx
            const master = Howler.masterGain
            if(!ctx || !master)
                return

            if(!this.underwaterFilter)
            {
                this.underwaterFilter = ctx.createBiquadFilter()
                this.underwaterFilter.type = 'lowpass'
                this.underwaterFilter.frequency.value = 22000
                this.underwaterFilter.Q.value = 0.7
                master.disconnect()
                master.connect(this.underwaterFilter)
                this.underwaterFilter.connect(ctx.destination)
            }

            const targetFreq = active ? 650 : 22000
            this.underwaterFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.15)
        }
        catch(error) {}
    }

    getSynthContext()
    {
        if(Howler.ctx)
            return Howler.ctx
        if(!this._fallbackSynthCtx)
        {
            const Ctx = window.AudioContext || window.webkitAudioContext
            if(Ctx)
                this._fallbackSynthCtx = new Ctx()
        }
        return this._fallbackSynthCtx
    }

    playSynthTone({ freq, endFreq = null, duration = 0.25, wave = 'triangle', peak = 0.11, delay = 0 } = {})
    {
        if(this.mute?.active)
            return
        try
        {
            const ctx = this.getSynthContext()
            if(!ctx)
                return
            if(ctx.state === 'suspended')
                ctx.resume()
            const dest = Howler.masterGain || ctx.destination
            const t0 = ctx.currentTime + delay
            const osc = ctx.createOscillator()
            const gain = ctx.createGain()
            osc.type = wave
            osc.frequency.setValueAtTime(freq, t0)
            if(endFreq)
                osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration)
            gain.gain.setValueAtTime(0.0001, t0)
            gain.gain.linearRampToValueAtTime(peak, t0 + 0.018)
            gain.gain.exponentialRampToValueAtTime(0.0006, t0 + duration)
            osc.connect(gain)
            gain.connect(dest)
            osc.start(t0)
            osc.stop(t0 + duration + 0.03)
        }
        catch(e) {}
    }

    playSynthChord(freqs, { duration = 0.35, wave = 'triangle', peak = 0.10, stagger = 0.045, alternateSine = false } = {})
    {
        if(this.mute?.active || !Array.isArray(freqs))
            return
        for(let idx = 0; idx < freqs.length; idx++)
        {
            this.playSynthTone({
                freq: freqs[idx],
                duration,
                wave: alternateSine && idx % 2 !== 0 ? 'sine' : wave,
                peak,
                delay: idx * stagger,
            })
        }
    }

    isAudible(item)
    {
        if(item.surfaceOnly && this.game.worldManager?.isUnderwater)
            return false

        if(!item.positions)
            return item.volume > 0.01

        return item.positions.some((position) => position.distanceTo(this.game.view.focusPoint.position) < (item.distanceFade ?? Infinity))
    }

    update()
    {
        const isUnderwater = !!this.game.worldManager?.isUnderwater
        this.globalRate = this.game.time.scale / this.game.time.defaultScale
        this.groups.forEach((group) =>
        {
            for(const item of group.items)
            {
                // Aplica o vínculo do tick
                if(typeof item.onPlaying === 'function')
                {
                    item.onPlaying(item)
                }

                if(item.lazy && !item.playing && this.initiated && this.isAudible(item))
                    item.play()

                if(!item.howl.playing())
                    continue

                if(item.surfaceOnly && isUnderwater)
                {
                    if(item._lastMuted !== true)
                    {
                        item._lastMuted = true
                        item.howl.mute(true)
                    }
                    continue
                }

                // Posicional e atenuação por distância
                let distanceFadeMultiplier = 1
                if(item.positions)
                {
                    let closestDistance = Infinity
                    let closestPosition = null

                    for(const position of item.positions)
                    {
                        const distance = position.distanceTo(this.game.view.focusPoint.position)

                        if(distance < closestDistance)
                        {
                            closestDistance = distance
                            closestPosition = position
                        }
                    }

                    if(closestPosition)
                    {
                        this._tempPos.copy(closestPosition)
                        this._tempPos.applyMatrix4(this.game.view.camera.matrixWorldInverse)
                        this._tempPos.normalize()
                        this._tempPos.z *= 0.1

                        if(item.distanceFade)
                        {
                            distanceFadeMultiplier = remapClamp(closestDistance, 0, item.distanceFade, 1, 0)
                        }

                        if(distanceFadeMultiplier > 0)
                            item.howl.pos(this._tempPos.x, this._tempPos.y, this._tempPos.z)
                    }
                }

                // Taxa (aplica a global também)
                const targetRate = clamp(item.rate * this.globalRate, 0.5, 4)
                if(item._lastRate !== targetRate)
                {
                    item._lastRate = targetRate
                    item.howl.rate(targetRate)
                }

                // Volume
                const volume = item.volume * distanceFadeMultiplier
                if(item._lastVol !== volume)
                {
                    item._lastVol = volume
                    item.howl.volume(volume)
                }

                const muted = volume < 0.01
                if(item._lastMuted !== muted)
                {
                    item._lastMuted = muted
                    item.howl.mute(muted)
                }
            }
        })
    }
}
