import { Events } from './Events.js'
import { getGame } from './gameInstance.js'
import { Tabs } from './Tabs.js'
import { restoreOpenerFocus, syncGameBackgroundInert, trapTabNavigation } from './utilities/overlayA11y.js'

export class Modals
{
    static OPEN = 1
    static OPENING = 2
    static CLOSED = 3
    static CLOSING = 4
    
    constructor()
    {
        this.game = getGame()
        this.state = Modals.CLOSED
        this.element = document.querySelector('.js-modals')
        this.current = null
        this.pending = null
        this.default = null
        this.events = new Events()
        this.element.inert = true
        this.openRaf1 = null
        this.openRaf2 = null
        this.transitionFallbackTimer = null

        this.setClose()
        this.setItems()
        this.setFocusTrap()
        this.opener = null
        this.preopen()
        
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

    onTransitionEnded()
    {
        this.clearTransitionFallback()

        if(this.state === Modals.OPENING)
        {
            this.state = Modals.OPEN
            this.events.trigger('opened')
            this.current.events.trigger('opened')
        }
        else if(this.state === Modals.CLOSING)
        {
            this.state = Modals.CLOSED
            const closing = this.current
            this.events.trigger('closed')
            if(closing)
            {
                closing.events.trigger('closed')
                closing.element.classList.remove('is-displayed')
                closing.element.inert = true
            }
            this.current = null
            
            // Pendente => Abre o pendente
            if(this.pending)
            {
                const next = this.pending
                this.pending = null
                this.open(next)
            }

            // No pending => Fully hide
            else
            {
                this.element.classList.remove('is-displayed')
                this.element.inert = true
                syncGameBackgroundInert(this.game)
                this.restoreFocus()
            }
        }
    }

    setFocusTrap()
    {
        addEventListener('keydown', (event) =>
        {
            if(event.key !== 'Tab' || !this.current?.isOpen)
                return

            trapTabNavigation(event, this.current.element)
        })
    }

    restoreFocus()
    {
        this.opener = restoreOpenerFocus(this.opener, this.element)
    }

    setItems()
    {
        const elements = this.element.querySelectorAll('.js-modal')
        
        this.items = new Map()
        
        for(const element of elements)
        {
            const name = element.dataset.name

            const item = {
                name: name,
                element: element,
                isOpen: false,
                tabs: null,
                mainFocus: element.querySelector('.js-main-focus'),
                events: new Events()
            }

            const tabsElement = element.querySelector('.js-tabs')

            if(tabsElement)
                item.tabs = new Tabs(tabsElement)

            element.setAttribute('role', 'dialog')
            element.setAttribute('aria-modal', 'true')
            element.inert = true

            this.items.set(name, item)

            if(typeof element.dataset.default !== 'undefined')
                this.default = item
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

    open(name)
    {
        if(this.game.worldManager?.transitioning)
            return

        const item = this.items.get(name)

        if(!item)
            return

        // Já visível => Define pendente
        if(this.state === Modals.OPEN || this.state === Modals.OPENING)
        {
            if(item === this.current)
                return

            this.pending = name
            this.close()
        }
        // Já fechando => Define (ou troca) o pendente
        else if(this.state === Modals.CLOSING)
        {
            this.pending = name
        }
        // Fechado no momento => Abre imediatamente
        else if(this.state === Modals.CLOSED)
        {
            this.cancelOpenRafs()
            this.clearTransitionFallback()

            // Som
            const sound = this.game.audio.groups.get('click')
            if(sound)
                sound.play(true)

            // Numa troca de modal o foco ja esta dentro: vale quem abriu o primeiro
            if(!this.element.contains(document.activeElement))
                // So quem navega por teclado recebe o foco de volta: depois de um clique,
                // o Espaco (pulo) reativaria o botao
                this.opener = document.activeElement?.matches(':focus-visible') ? document.activeElement : null

            this.element.inert = false
            item.element.inert = false
            this.element.classList.add('is-displayed')
            item.element.classList.add('is-displayed')

            this.state = Modals.OPENING
            this.current = item
            syncGameBackgroundInert(this.game)
            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('modal')

            item.isOpen = true
            this.events.trigger('open')
            item.events.trigger('open')

            this.openRaf1 = requestAnimationFrame(() =>
            {
                this.openRaf1 = null
                this.openRaf2 = requestAnimationFrame(() =>
                {
                    this.openRaf2 = null
                    if(this.state !== Modals.OPENING || this.current !== item)
                        return

                    this.element.classList.add('is-visible')
                    this.transitionFallbackTimer = setTimeout(() => this.onTransitionEnded(), 450)

                    // Redimensiona as abas
                    if(item.tabs)
                        item.tabs.resize()

                    // Foco
                    const focusTarget = item.mainFocus ?? item.element.querySelector('.js-close')
                    focusTarget?.focus({ preventScroll: true })
                })
            })
        }
    }

    close()
    {
        if(this.state === Modals.CLOSING || this.state === Modals.CLOSED)
            return

        this.cancelOpenRafs()
        this.clearTransitionFallback()

        // Som
        const sound = this.game.audio.groups.get('click')
        if(sound)
            sound.play(false)

        const wasVisible = this.element.classList.contains('is-visible')
        this.element.classList.remove('is-visible')

        this.state = Modals.CLOSING
        this.current.isOpen = false
        this.events.trigger('close')
        this.current.events.trigger('close')

        if(!wasVisible)
            this.onTransitionEnded()
        else
            this.transitionFallbackTimer = setTimeout(() => this.onTransitionEnded(), 450)
    }

    preopen()
    {
        if(this.game.debug.active)
            return

        this.items.forEach((item) => 
        {
            // Está pré-aberto
            if(typeof item.element.dataset.preopen !== 'undefined')
            {
                this.open(item.name)               
            }
        })
    }
}