import { uniform } from 'three/tsl'
import { Events } from './Events.js'
import { Game } from './Game.js'
import gsap from 'gsap'

export class Ticker
{
    constructor()
    {
        this.game = Game.getInstance()

        this.elapsed = 0
        this.delta = 1 / 60
        this.maxDelta = 1 / 30
        this.scale = 2
        this.deltaScaled = this.delta * this.scale
        this.elapsedScaled = 0
        this.waits = []

        this.elapsedUniform = uniform(this.elapsed)
        this.deltaUniform = uniform(this.delta)
        this.elapsedScaledUniform = uniform(this.elapsedScaled)
        this.deltaScaledUniform = uniform(this.deltaScaled)

        this.events = new Events()
    }

    update(elapsed)
    {
        const elapsedSeconds = elapsed / 1000
        this.delta = Math.max(0, Math.min(elapsedSeconds - this.elapsed, this.maxDelta))
        this.elapsed = elapsedSeconds
        this.deltaScaled = this.delta * this.scale
        this.elapsedScaled += this.deltaScaled

        // Media movel dos ultimos 30 deltas sem alocar (buffer circular + soma incremental).
        // Preserva o divisor da versao original (30 deltas / 31 em regime), em que a fisica do veiculo foi afinada.
        const count = 30
        if(!this._deltaRing)
        {
            this._deltaRing = new Float64Array(count)
            this._deltaIndex = 0
            this._deltaFrames = 0
            this._deltaSum = 0
        }
        this._deltaSum += this.delta - this._deltaRing[this._deltaIndex]
        this._deltaRing[this._deltaIndex] = this.delta
        this._deltaIndex = (this._deltaIndex + 1) % count
        this._deltaFrames++
        this.deltaAverage = this._deltaSum / (this._deltaFrames > count ? count + 1 : this._deltaFrames)


        this.elapsedUniform.value = this.elapsed
        this.deltaUniform.value = this.delta
        this.elapsedScaledUniform.value = this.elapsedScaled
        this.deltaScaledUniform.value = this.deltaScaled

        for(let i = 0; i < this.waits.length; i++)
        {
            const wait = this.waits[i]
            wait[0]--

            if(wait[0] === 0)
            {
                wait[1]()
                this.waits.splice(i, 1)
                i--
            }
        }
        
        this.events.trigger('tick')
    }

    wait(frames, callback)
    {
        this.waits.push([ frames, callback ])
    }
}