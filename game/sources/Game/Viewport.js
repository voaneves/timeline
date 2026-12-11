import { Events } from './Events.js'

export class Viewport
{
    constructor(domElement)
    {
        this.domElement = domElement

        this.events = new Events()
        
        this.measure()
        this.setResize()
    }

    measure()
    {
        const bounding = this.domElement.getBoundingClientRect()

        this.width = Math.max(1, Number.isFinite(bounding.width) ? bounding.width : 1)
        this.height = Math.max(1, Number.isFinite(bounding.height) ? bounding.height : 1)
        this.ratio = Math.min(4, Math.max(0.35, this.width / this.height))

        this.pixelRatioPure = window.devicePixelRatio || 1
        this.pixelRatioMax = 1.5 // 2 custava ~78% mais pixels com ganho visual pequeno (estilo low-poly)
        this.pixelRatio = Math.min(this.pixelRatioPure, this.pixelRatioMax)
    }

    setResize()
    {
        const throttleDuration = 400
        let throttleTimeout = null
        addEventListener('resize', () =>
        {
            this.measure()
            this.events.trigger('change')

            if(throttleTimeout)
            {
                clearTimeout(throttleTimeout)
            }

            throttleTimeout = setTimeout(() =>
            {
                throttleTimeout = null
                this.events.trigger('throttleChange')
            }, throttleDuration)
        })
    }
}