import { Events } from './Events.js'
import { AREA_IDS } from '../data/areas.js'
import { Game } from './Game.js'
import { Inputs } from './Inputs/Inputs.js'
import { Tabs } from './Tabs.js'
import { storageGetJson } from './utilities/storage.js'
import { restoreOpenerFocus, syncGameBackgroundInert, trapTabNavigation } from './utilities/overlayA11y.js'

export class Menu
{
    static OPEN = 1
    static OPENING = 2
    static CLOSED = 3
    static CLOSING = 4
    
    constructor()
    {
        this.game = Game.getInstance()
        this.state = Menu.CLOSED
        this.element = document.querySelector('.js-menu')
        this.element.setAttribute('role', 'dialog')
        this.element.setAttribute('aria-modal', 'true')
        this.element.inert = true
        this.current = null
        // this.pending = null
        this.default = null
        this.opener = null
        this.openRaf1 = null
        this.openRaf2 = null
        this.transitionFallbackTimer = null
        this.pendingCloseAction = null
        this.events = new Events()

        this.setTrigger()
        this.setAudioTrigger()
        this.setHomeActions()
        this.setClose()
        this.setItems()
        this.setFocusTrap()
        this.setGamepad()
        this.setTelemetry()
        
        this.element.addEventListener('transitionend', (event) =>
        {
            if(event.target !== this.element)
                return

            this.onTransitionEnded()
        })
    }

    cancelOpenRafs()
    {
        if(this.openRaf1 !== null)
        {
            cancelAnimationFrame(this.openRaf1)
            this.openRaf1 = null
        }
        if(this.openRaf2 !== null)
        {
            cancelAnimationFrame(this.openRaf2)
            this.openRaf2 = null
        }
    }

    clearTransitionFallback()
    {
        if(this.transitionFallbackTimer !== null)
        {
            clearTimeout(this.transitionFallbackTimer)
            this.transitionFallbackTimer = null
        }
    }

    setFocusTrap()
    {
        addEventListener('keydown', (event) =>
        {
            if(event.key !== 'Tab' || (this.state !== Menu.OPEN && this.state !== Menu.OPENING))
                return

            trapTabNavigation(event, this.element)
        })
    }

    onTransitionEnded()
    {
        this.clearTransitionFallback()

        if(this.state === Menu.OPENING)
        {
            this.state = Menu.OPEN
            this.events.trigger('opened')
            this.current.events.trigger('opened')
        }
        else if(this.state === Menu.CLOSING)
        {
            this.state = Menu.CLOSED
            this.element.classList.remove('is-displayed')
            this.element.inert = true
            syncGameBackgroundInert(this.game)
            this.events.trigger('closed')
            this.current?.events.trigger('closed')
            this.opener = restoreOpenerFocus(this.opener, this.element)
            if(typeof this.pendingCloseAction === 'function')
            {
                const action = this.pendingCloseAction
                this.pendingCloseAction = null
                action()
            }
        }
    }

    setTrigger()
    {
        const element = document.querySelector('.js-menu-trigger')

        element.addEventListener('click', (event) =>
        {
            event.preventDefault()
            if(event.detail > 0)
                element.blur()

            this.open()
        })
    }

    setAudioTrigger()
    {
        const element = document.querySelector('.js-audio-trigger')
        if(!element)
            return

        element.addEventListener('click', (event) =>
        {
            event.preventDefault()
            if(event.detail > 0)
                element.blur()
            this.game.audio.mute.toggle()
        })
    }

    setHomeActions()
    {
        const buttons = this.element.querySelectorAll('[data-home-action]')
        const teleportTo = (respawnName) =>
        {
            this.close()
            if(this.game.worldManager?.isUnderwater)
            {
                this.game.worldManager.exitUnderwater(respawnName)
            }
            else
            {
                this.game.player.respawn(respawnName, () =>
                {
                    this.game.view.focusPoint.isTracking = true
                })
            }
        }

        for(const button of buttons)
        {
            button.addEventListener('click', (event) =>
            {
                event.preventDefault()
                const action = button.dataset.homeAction
                if(action === 'map')
                    this.game.modals.open('map')
                else if(action === 'contact')
                    this.game.modals.open('contact')
                else if(action === 'ignition')
                {
                    this.pendingCloseAction = () => this.game.reveal.replayIgnition({ interactive: true })
                    this.close()
                }
                else if(action === 'career' || action === 'projects')
                    teleportTo(action)
            })
        }
    }

    setClose()
    {
        const closeElements = this.element.querySelectorAll('.js-close')

        for(const element of closeElements)
        {
            element.addEventListener('click', () =>
            {
                this.pending = null
                this.close()
            })
        }

        this.element.addEventListener('click', (event) =>
        {
            if(event.target === this.element)
                this.close()
        })
    }

    setItems()
    {
        const navigationElement = this.element.querySelector('.js-navigation')
        const previewElement = this.element.querySelector('.js-previews')
        const contentElement = this.element.querySelector('.js-contents')
        this.items = new Map()

        const navigationElements = navigationElement.querySelectorAll('.js-navigation-item')
        const previewElements = [...previewElement.querySelectorAll('.js-preview')]
        const contentElements = [...contentElement.querySelectorAll('.js-content')]

        for(const navigationElement of navigationElements)
        {
            const item = {}
            item.navigationElement = navigationElement
            item.name = item.navigationElement.dataset.name
            item.previewElement = previewElements.find(element => element.classList.contains(`${item.name}-preview`))
            item.contentElement = contentElements.find(element => element.classList.contains(`${item.name}-content`))
            if(item.previewElement)
                item.previewElement.inert = true
            if(item.contentElement)
                item.contentElement.inert = true
            item.mainFocus = item.contentElement.querySelector('.js-main-focus')
            item.isOpen = false
            item.events = new Events()

            // Tabs
            const tabsElement = item.contentElement.querySelector('.js-tabs')

            if(tabsElement)
                item.tabs = new Tabs(tabsElement)

            item.navigationElement.addEventListener('click', (event) =>
            {
                event.preventDefault()

                this.open(item.name)
            })

            this.items.set(item.name, item)

            if(this.default === null)
                this.default = item
        }

        const keys = [...this.items.keys()]

        for(let i = 0; i < keys.length; i++)
        {
            const prevName = keys[i - 1 < 0 ? keys.length - 1 : i - 1]
            const nextName = keys[(i + 1) % keys.length]
            const item = this.items.get(keys[i])

            item.prevName = prevName
            item.nextName = nextName
        }
    }

    setGamepad()
    {
        this.game.inputs.addActions([
            { name: 'next', categories: [ 'menu' ], keys: [ 'Gamepad.r1', 'Keyboard.KeyE' ] },
            { name: 'prev', categories: [ 'menu' ], keys: [ 'Gamepad.l1', 'Keyboard.KeyQ' ] }
        ])

        const isTyping = () =>
        {
            const el = document.activeElement
            return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
        }

        // Respawn
        const getVisibleNeighbors = () =>
        {
            const visible = [...this.items.values()].filter(i => i.navigationElement.offsetParent !== null)
            if(!visible.length || !this.current)
                return null
            const idx = Math.max(0, visible.indexOf(this.current))
            return {
                prev: visible[(idx - 1 + visible.length) % visible.length],
                next: visible[(idx + 1) % visible.length]
            }
        }

        const goPrev = () =>
        {
            const neighbors = getVisibleNeighbors()
            if(neighbors)
                this.open(neighbors.prev.name)
        }

        const goNext = () =>
        {
            const neighbors = getVisibleNeighbors()
            if(neighbors)
                this.open(neighbors.next.name)
        }

        this.game.inputs.events.on('next', (action) =>
        {
            if(action.active && !isTyping())
                goNext()
        })
        this.game.inputs.events.on('prev', (action) =>
        {
            if(action.active && !isTyping())
                goPrev()
        })

        const prevBtn = this.element.querySelector('.js-menu-prev')
        const nextBtn = this.element.querySelector('.js-menu-next')
        if(prevBtn) prevBtn.addEventListener('click', (e) => { e.preventDefault(); goPrev() })
        if(nextBtn) nextBtn.addEventListener('click', (e) => { e.preventDefault(); goNext() })
    }

    setTelemetry()
    {
        this.telemetry = {
            liveSector: this.element.querySelector('.js-menu-live-sector'),
            cycle: this.element.querySelector('.js-menu-cycle'),
            sector: this.element.querySelector('.js-menu-sector'),
            areas: this.element.querySelector('.js-menu-stat-areas'),
            areasBar: this.element.querySelector('.js-menu-stat-areas-bar'),
            trophies: this.element.querySelector('.js-menu-stat-trophies'),
            trophyPips: [ ...this.element.querySelectorAll('.js-menu-dossier-trophies .trophy-pip') ],
            distance: this.element.querySelector('.js-menu-stat-distance'),
            ach: this.element.querySelector('.js-menu-stat-ach'),
            achBar: this.element.querySelector('.js-ach-progress-fill'),
            achCurrent: this.element.querySelector('.achievements-content .js-current'),
            achTotal: this.element.querySelector('.achievements-content .js-total'),
            careerSub: this.element.querySelector('[data-home-action="career"] .mission-sub'),
        }

        const sync = () =>
        {
            if(this.state === Menu.OPEN || this.state === Menu.OPENING)
                this.updateTelemetry()
        }
        this.syncTelemetry = sync
        this.lateEventsBound = false
        this.game.i18n?.events?.on('change', sync)
    }

    updateTelemetry()
    {
        const tel = this.telemetry
        if(!tel)
            return

        if(!this.lateEventsBound && this.game.achievements)
        {
            this.game.achievements.events.on('areaDiscovered', this.syncTelemetry)
            this.game.worldManager?.events?.on('realmChange', this.syncTelemetry)
            this.lateEventsBound = true
        }

        const isUw = !!this.game.worldManager?.isUnderwater
        const sectorKey = isUw ? 'hud.underwater.title' : (this.game.hud?.currentSectorKey || 'hud.zone.island')
        const sectorName = this.game.i18n.t(sectorKey).replace(/<br\s*\/?>\s*/gi, ' ').toUpperCase()
        if(tel.liveSector) tel.liveSector.textContent = sectorName
        if(tel.sector) tel.sector.textContent = sectorName

        let cycleText = this.game.hud?.el?.sectorCycle?.textContent
        if(!cycleText)
        {
            if(isUw)
                cycleText = `🌊 ${this.game.i18n.t('hud.cycle.abyss')}`
            else
                cycleText = `☀ ${this.game.i18n.t('hud.cycle.day')}`
        }
        if(tel.cycle) tel.cycle.textContent = cycleText

        const pinKeys = AREA_IDS
        const areaGroup = this.game.achievements?.groups?.get('areas')
        const visited = areaGroup && areaGroup.progress instanceof Set ? areaGroup.progress : new Set()
        const areaCount = pinKeys.filter(k => visited.has(k)).length
        if(tel.areas) tel.areas.textContent = `${areaCount} / ${pinKeys.length}`
        if(tel.areasBar) tel.areasBar.style.width = `${Math.round((areaCount / pinKeys.length) * 100)}%`

        let trophyCount = 0
        const unlockedSet = this.game.world?.visualVehicle?.cargoTrophies?.unlocked
        if(unlockedSet instanceof Set)
        {
            trophyCount = unlockedSet.size
        }
        else
        {
            try
            {
                const raw = localStorage.getItem('vn_park_trophies_v1')
                const list = raw ? JSON.parse(raw) : []
                if(Array.isArray(list))
                    trophyCount = list.length
            }
            catch(e) {}
        }
        if(tel.trophies) tel.trophies.textContent = `${trophyCount} / 5`
        for(let i = 0; i < tel.trophyPips.length; i++)
            tel.trophyPips[i].classList.toggle('is-lit', i < trophyCount)

        const dist = this.game.player?.distanceDriven?.value || 0
        if(tel.distance)
            tel.distance.textContent = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`

        const curAch = parseInt(tel.achCurrent?.textContent || '0', 10) || 0
        const totAch = parseInt(tel.achTotal?.textContent || '0', 10) || 0
        if(tel.ach) tel.ach.textContent = `${curAch} / ${totAch}`
        if(tel.achBar) tel.achBar.style.width = `${totAch > 0 ? Math.round((curAch / totAch) * 100) : 0}%`

        if(tel.careerSub)
        {
            const tlSaved = storageGetJson('vn_timeline_chapters_v1', [])
            const tlCount = Array.isArray(tlSaved) ? tlSaved.length : 0
            tel.careerSub.textContent = tlCount > 0
                ? this.game.i18n.t('menu.home.cta.careerSubProgress', { count: tlCount })
                : this.game.i18n.t('menu.home.cta.careerSub')
        }
    }

    open(name = null)
    {
        if(this.game.worldManager?.transitioning)
            return

        this.pendingCloseAction = null

        let _name = name

        if(_name === null)
        {
            if(this.current)
                _name = this.current.name
            else
                _name = this.default.name
        }

        const item = this.items.get(_name)

        // Not found
        if(!item)
            return

        // Same
        if(
            (this.state === Menu.OPEN || this.state === Menu.OPENING) &&
            item === this.current
        )
            return

        if((this.state === Menu.CLOSED || this.state === Menu.CLOSING) && !this.element.contains(document.activeElement))
            this.opener = document.activeElement?.matches(':focus-visible') ? document.activeElement : null
        
        // Sound
        const sound = this.game.audio.groups.get('click')
        if(sound)
            sound.play(true)

        // Leaving item
        if(this.current)
        {
            this.current.navigationElement.classList.remove('is-active')
            this.current.previewElement.classList.remove('is-visible')
            this.current.contentElement.classList.remove('is-visible')
            this.current.previewElement.inert = true
            this.current.contentElement.inert = true
            
            this.current.isOpen = false
        }

        // Entering item
        item.navigationElement.classList.add('is-active')
        item.previewElement.classList.add('is-visible')
        item.contentElement.classList.add('is-visible')
        item.previewElement.inert = false
        item.contentElement.inert = false
        
        item.isOpen = true
        
        this.current = item

        const focusCurrentItem = () =>
        {
            if(item.mainFocus && this.game.inputs.mode !== Inputs.MODE_TOUCH)
            {
                item.mainFocus.focus({ preventScroll: true })
            }
            else if(!this.element.contains(document.activeElement))
            {
                const fallbackTarget = item.navigationElement ?? this.element.querySelector('.js-close')
                fallbackTarget?.focus({ preventScroll: true })
            }
        }

        // Input filters
        this.game.inputs.filters.clear()
        this.game.inputs.filters.add('menu')

        // Need open
        if(this.state === Menu.CLOSED || this.state === Menu.CLOSING)
        {
            this.cancelOpenRafs()
            this.clearTransitionFallback()
            this.state = Menu.OPENING
            this.element.inert = false
            syncGameBackgroundInert(this.game)

            // Events
            this.events.trigger('open')
            this.current.events.trigger('open')
            this.updateTelemetry()

            this.element.classList.add('is-displayed')
            this.openRaf1 = requestAnimationFrame(() =>
            {
                this.openRaf1 = null
                this.openRaf2 = requestAnimationFrame(() =>
                {
                    this.openRaf2 = null
                    if(this.state !== Menu.OPENING)
                        return

                    this.element.classList.add('is-visible')
                    this.transitionFallbackTimer = setTimeout(() => this.onTransitionEnded(), 450)
                    focusCurrentItem()
                })
            })
        }
        else
        {
            this.events.trigger('open')
            this.current.events.trigger('open')
            this.updateTelemetry()
            requestAnimationFrame(focusCurrentItem)
        }
    }

    close()
    {
        if(this.state === Menu.CLOSING || this.state === Menu.CLOSED)
            return

        this.cancelOpenRafs()
        this.clearTransitionFallback()

        // Sound
        const sound = this.game.audio.groups.get('click')
        if(sound)
            sound.play(false)

        const wasVisible = this.element.classList.contains('is-visible')
        this.element.classList.remove('is-visible')

        this.state = Menu.CLOSING
        this.events.trigger('close')
        this.current.isOpen = false
        this.current.events.trigger('close')

        if(!wasVisible)
            this.onTransitionEnded()
        else
            this.transitionFallbackTimer = setTimeout(() => this.onTransitionEnded(), 450)
    }

    preopen()
    {
        this.items.forEach((item) => 
        {
            // Is preopened
            if(typeof item.navigationElement.dataset.preopen !== 'undefined')
            {
                this.open(item.name)
            }
        })
    }
}