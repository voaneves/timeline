import { Events } from '../Events.js'

export default class Keyboard
{
    constructor()
    {
        this.events = new Events()

        this.pressed = []

        // Dispara o "soltar" quando a aba volta a ficar visível
        window.addEventListener('blur', () =>
        {
            for(const key of this.pressed)
                this.events.trigger('up', [ key ])

            this.pressed = []
        })

        // Evento de tecla pressionada
        addEventListener('keydown', (_event) =>
        {
            // Ignore browser modifier chords (Ctrl+R, Ctrl+W, Cmd+..., Alt+...). No game action may use a modifier:
            // Ctrl+W fecha a aba e as páginas não conseguem impedir
            if(_event.ctrlKey || _event.metaKey || _event.altKey)
                return

            // Em campo de entrada, mas não a tecla Escape
            if(document.activeElement?.matches?.('input, textarea, [contenteditable]') && _event.code !== 'Escape')
                return

            if(_event.repeat && _event.code === 'Escape')
                return

            if(!this.pressed.includes(_event.code))
                this.pressed.push(_event.code)
            if(!this.pressed.includes(_event.key))
                this.pressed.push(_event.key)
            this.events.trigger('down', [ _event.code, _event.key ])
        })

        // Evento de tecla solta
        addEventListener('keyup', (_event) =>
        {
            // Código
            const indexCode = this.pressed.indexOf(_event.code)

            if(indexCode !== -1)
                this.pressed.splice(indexCode, 1)

            // Tecla
            const indexKey = this.pressed.indexOf(_event.key)

            if(indexKey !== -1)
                this.pressed.splice(indexKey, 1)

            this.events.trigger('up', [ _event.code, _event.key ])
        })
    }
}