import { Events } from './Events.js'
import { getGame } from './gameInstance.js'

export class Quality
{
    constructor()
    {
        this.game = getGame()

        this.events = new Events()

        const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
        this.level = isMobile ? 1 : 0 // 0 = qualidade máxima

        // Depuração
        if(this.game.debug.active)
        {
            const debugPanel = this.game.debug.panel.addFolder({
                title: '⚙️ Quality',
                expanded: false,
            })

            this.game.debug.addButtons(
                debugPanel,
                {
                    low: () =>
                    {
                        this.changeLevel(1, true)
                    },
                    high: () =>
                    {
                        this.changeLevel(0, true)
                    },
                },
                'change'
            )
        }
    }

    // Rebaixa para o nivel 1 se o FPS medio ficar abaixo de ~40 por 4 s seguidos.
    // So desce (sem oscilar) e respeita a escolha manual feita nas Opcoes.
    setAdaptive()
    {
        this.adaptive = { slowTime: 0, warmup: 8, manual: false }
        this.game.ticker.events.on('tick', () =>
        {
            const a = this.adaptive
            if(a.manual || this.level !== 0 || document.hidden)
                return

            const delta = this.game.ticker.delta
            if(a.warmup > 0)
            {
                a.warmup -= delta
                return
            }

            a.slowTime = this.game.ticker.deltaAverage > 1 / 40 ? a.slowTime + delta : 0
            if(a.slowTime > 4)
            {
                this.changeLevel(1)
                console.info('Quality > adaptativa: nivel 1 (FPS baixo)')
            }
        }, 999)
    }

    changeLevel(level = 0, manual = false)
    {
        if(manual && this.adaptive)
            this.adaptive.manual = true

        // Igual
        if(level === this.level)
            return
            
        this.level = level
        this.events.trigger('change', [ this.level ])
    }
}