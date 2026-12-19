import * as THREE from 'three/webgpu'
import { getGame } from '../gameInstance.js'
import { lerp, smoothstep } from '../utilities/maths.js'
import { Events } from '../Events.js'
import gsap from 'gsap'

export class Cycles
{
    constructor(name = 'Cycles', duration = 10, forcedProgress = null, manual = false)
    {
        this.game = getGame()

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: name,
                expanded: false,
            })
        }

        this.name = name
        this.duration = duration
        this.absoluteProgress = forcedProgress !== null ? forcedProgress : (Date.now() / 1000 / this.duration)
        this.newAbsoluteProgress = this.absoluteProgress
        this.progress = ((this.absoluteProgress % 1) + 1) % 1
        this.progressDelta = 1
        this.keyframesList = []
        this.properties = []
        this.punctualEvents = new Map()
        this.intervalEvents = new Map()
        this.events = new Events()

        // Depuração
        this.newAbsoluteProgressBinding = this.game.debug.addManualBinding(
            this.debugPanel,
            this,
            'newAbsoluteProgress',
            {
                view: 'cameraring',
                series: 0,
                unit: {
                    pixels: 100,
                    ticks: 4,
                    value: 1,
                    step: 0.001
                },
            },
            () =>
            {
                return forcedProgress !== null ? forcedProgress : ((new Date()).getTime() / 1000 / this.duration)
            },
            manual
        )

        this.scrub = { progress: 0, strength: 0, delta: null }
        this.setKeyframes()
        this.setOverride()
        this.setIntervals()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 8)
        this.update(true)
    }

    getKeyframesDescriptions()
    {
        return [
            [
                { properties: { test: 0 }, stop: 0.0 },
                { properties: { test: 1 }, stop: 0.5 },
                { properties: { test: 0 }, stop: 1 },
            ]
        ]
    }

    getIntervalDescriptions()
    {
        return []
    }

    setKeyframes()
    {
        const keyframesDescriptions = this.getKeyframesDescriptions()

        for(const keyframesDescription of keyframesDescriptions)
        {
            this.values = this.createKeyframes(keyframesDescription)
        }
    }

    createKeyframes(steps)
    {
        const keyframes = {}
        keyframes.steps = steps

        for(const key in steps[0].properties)
        {
            if(key !== 'stop')
            {
                const property = {}
                property.value = steps[0].properties[key]
                property.overrideValue = null

                if(property.value instanceof THREE.Color)
                {
                    property.type = 'color'
                    property.value = property.value.clone()
                }
                else if(typeof property.value === 'number')
                {
                    property.type = 'number'
                }

                this.properties[key] = property
            }
        }

        // Adiciona passos falsos para corrigir stops fora de 0-1
        const firstStep = steps[0]
        const lastStep = steps[steps.length - 1]

        if(lastStep.stop < 1)
        {
            const newStep = { ...firstStep }
            newStep.stop = 1 + newStep.stop
            steps.push(newStep)
        }

        if(firstStep.stop > 0)
        {
            const newStep = { ...lastStep }
            newStep.stop = - (1 - newStep.stop)
            steps.unshift(newStep)
        }

        this.keyframesList.push(keyframes)

        return keyframes
    }

    update(firstFrame = false)
    {
        // Novo progresso absoluto
        this.newAbsoluteProgressBinding.update()
        this.progressDelta = this.newAbsoluteProgress - this.absoluteProgress // Delta
        this.absoluteProgress = this.newAbsoluteProgress

        // Novo progresso
        const newProgress = ((this.absoluteProgress % 1) + 1) % 1

        // Testa eventos pontuais
        this.punctualEvents.forEach((punctualEvent) =>
        {
            if(newProgress >= punctualEvent.progress && this.progress < punctualEvent.progress)
            {
                if(firstFrame)
                    this.game.ticker.wait(1, () =>
                    {
                        this.events.trigger(punctualEvent.name)
                    })
                else
                    this.events.trigger(punctualEvent.name)
            }
        })

        // Testa eventos de intervalo
        this.intervalEvents.forEach((intervalEvent) =>
        {
            const inInterval = newProgress > intervalEvent.startProgress && newProgress < intervalEvent.endProgress

            if(inInterval && !intervalEvent.inInterval)
            {
                intervalEvent.inInterval = true
                if(firstFrame)
                    this.game.ticker.wait(1, () =>
                    {
                        this.events.trigger(intervalEvent.name, [ intervalEvent.inInterval ])
                    })
                else
                    this.events.trigger(intervalEvent.name, [ intervalEvent.inInterval ])
            }
            if(!inInterval && intervalEvent.inInterval)
            {
                intervalEvent.inInterval = false
                if(firstFrame)
                    this.game.ticker.wait(1, () =>
                    {
                        this.events.trigger(intervalEvent.name, [ intervalEvent.inInterval ])
                    })
                else
                    this.events.trigger(intervalEvent.name, [ intervalEvent.inInterval ])
            }
        })

        // Progresso
        this.progress = ((newProgress % 1) + 1) % 1

        // Sobrescrita do progresso
        if(this.override.strength > 0 && this.override.progress !== null)
            this.progress = lerp(this.progress, this.override.progress, this.override.strength)

        // Céu conduzido por uma cena (voo de abertura). Separado do override para não disputar com
        // clima, mergulho e afins; vai pelo caminho mais curto do ciclo
        if(this.scrub.strength > 0)
        {
            let delta = ((this.scrub.progress - this.progress) % 1 + 1.5) % 1 - 0.5

            // Durante a transição, não trocar de lado no meio do caminho (o céu saltaria)
            if(this.scrub.delta !== null)
                delta += Math.round(this.scrub.delta - delta)
            this.scrub.delta = delta

            this.progress = ((this.progress + delta * this.scrub.strength) % 1 + 1) % 1
        }
        else
            this.scrub.delta = null

        // Propriedades
        for(const keyframe of this.keyframesList)
        {
            // Índices
            let indexPrev = -1
            let index = 0

            for(const step of keyframe.steps)
            {
                if(step.stop <= this.progress)
                    indexPrev = index

                index++
            }

            const indexNext = (indexPrev + 1) % keyframe.steps.length

            // Passos
            const stepPrevious = keyframe.steps[indexPrev]
            const stepNext = keyframe.steps[indexNext]

            // Taxa de mistura
            let mixRatio = 0
            // if(keyframe.interpolation === 'linear')
            //     mixRatio = remap(this.progress, stepPrevious.stop, stepNext.stop, 0, 1)
            // else if(keyframe.interpolation === 'smoothstep')
                mixRatio = smoothstep(this.progress, stepPrevious.stop, stepNext.stop)

            // Interpola as propriedades
            for(const key in this.properties)
            {
                const property = this.properties[key]

                if(property.type === 'color')
                    property.value.lerpColors(stepPrevious.properties[key], stepNext.properties[key], mixRatio)
                else if(property.type === 'number')
                    property.value = lerp(stepPrevious.properties[key], stepNext.properties[key], mixRatio)

                if(this.override.strength > 0 && property.overrideValue !== null)
                {
                    if(property.type === 'color')
                        property.value.lerpColors(property.value, property.overrideValue, this.override.strength)
                    else if(property.type === 'number')
                        property.value = lerp(property.value, property.overrideValue, this.override.strength)
                }
            }
        }
    }

    setOverride()
    {
        this.override = {}
        this.override.strength = 0
        this.override.progress = null
        
        this.override.start = (values = {}, duration = 5) =>
        {
            // Propriedades
            for(const propertyKey in this.properties)
            {
                const property = this.properties[propertyKey]

                if(typeof values[propertyKey] !== 'undefined')
                    property.overrideValue = values[propertyKey]
                else
                    property.overrideValue = null
            }

            // Progresso
            if(typeof values.progress !== 'undefined')
                this.override.progress = values.progress

            // Transição
            if(duration === 0)
                this.override.strength = 1
            else
                gsap.to(this.override, { strength: 1, duration, overwrite: true })
        }

        this.override.end = (duration = 5) =>
        {
            // Transição
            if(duration === 0)
                this.override.strength = 0
            else
                gsap.to(this.override, { strength: 0, duration, overwrite: true })
        }
    }

    addPunctualEvent(name, progress)
    {
        this.punctualEvents.set(name, { name, progress })
    }

    setIntervals()
    {
        const descriptions = this.getIntervalDescriptions()

        for(const description of descriptions)
        {
            this.addIntervalEvent(description.name, description.start, description.end)
        }
    }

    addIntervalEvent(name, startProgress, endProgress)
    {
        this.intervalEvents.set(name, { name, startProgress, endProgress, inInterval: false })
    }
}