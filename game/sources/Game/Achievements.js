import * as THREE from 'three/webgpu'
import achievementsData from '../data/achievements.js'
import { migrateAchievements } from '../data/achievementsMigration.js'
import { AREA_IDS } from '../data/areas.js'
import { getGame } from './gameInstance.js'
import { timeToReadableString } from './utilities/time.js'
import { uniform } from 'three/tsl'
import { Events } from './Events.js'
import { storageGet, storageGetJson, storageRemove, storageSet } from './utilities/storage.js'

export class Achievements
{
    constructor()
    {
        this.game = getGame()

        this.events = new Events()

        this.setStorage()
        this.setMenu()
        this.setSounds()
        this.setGroups()
        this.setItems()
        this.setGlobalProgress()
        this.setRewards()
        this.setReset()

        const { data: localAchievements, changed } = migrateAchievements(this.storage.get(), AREA_IDS)

        for(const groupName in localAchievements)
        {
            const group = this.groups.get(groupName)

            if(group)
            {
                const progress = localAchievements[ groupName ]
                group.setProgress(progress, true)
            }
        }

        this.globalProgress.update()
        this.rewards.update()

        // Depois de carregar tudo: grava o formato novo
        if(changed)
            this.storage.save()
    }

    setStorage()
    {
        this.storage = {}

        this.storage.save = () =>
        {
            const data = {}
            this.groups.forEach((group, name) =>
            {
                if(group.progress instanceof Set)
                {
                    if(group.progress.size)
                        data[name] = [ ...group.progress ]
                }
                else
                {
                    if(group.progress > 0)
                        data[name] = group.progress
                }
            })

            const encodedData = JSON.stringify(data)
            storageSet('achievements', encodedData)
        }

        this.storage.get = () =>
        {
            const data = storageGetJson('achievements', null)
            return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
        }
    }

    setGlobalProgress()
    {
        this.globalProgress = {}
        
        this.globalProgress.element = this.menu.instance.contentElement.querySelector('.js-global-progress')
        this.globalProgress.currentElement = this.globalProgress.element.querySelector('.js-current')
        this.globalProgress.totalElement = this.globalProgress.element.querySelector('.js-total')
        this.globalProgress.timeElement = this.globalProgress.element.querySelector('.js-time')
        
        this.globalProgress.achieved = false
        this.globalProgress.achievedCount = 0
        this.globalProgress.totalCount = 0
        this.globalProgress.ratioUniform = uniform()

        this.globalProgress.timeStart = 0
        this.globalProgress.timeEnd = 0

        let localTimeStart = storageGet('achievementsTimeStart')
        if(localTimeStart !== null)
        {
            localTimeStart = Number(localTimeStart)

            if(Number.isFinite(localTimeStart) && localTimeStart >= 0)
                this.globalProgress.timeStart = localTimeStart
        }

        let localTimeEnd = storageGet('achievementsTimeEnd')
        if(localTimeEnd !== null)
        {
            localTimeEnd = Number(localTimeEnd)

            if(Number.isFinite(localTimeEnd) && localTimeEnd >= 0)
                this.globalProgress.timeEnd = localTimeEnd
        }

        this.globalProgress.update = () =>
        {
            this.globalProgress.achievedCount = 0
            this.globalProgress.totalCount = 0
            this.groups.forEach(_group =>
            {
                for(const achievement of _group.items)
                {
                    if(!achievement.bonus)
                    {
                        this.globalProgress.achievedCount += achievement.achieved ? 1 : 0
                        this.globalProgress.totalCount++
                    }
                }
            })

            this.globalProgress.ratioUniform.value = Math.min(1, this.globalProgress.achievedCount / Math.max(1, this.globalProgress.totalCount))
            
            this.globalProgress.totalElement.textContent = this.globalProgress.totalCount
            this.globalProgress.currentElement.textContent = this.globalProgress.achievedCount
            
            if(this.globalProgress.achievedCount >= this.globalProgress.totalCount)
            {
                // Conquista
                if(!this.globalProgress.achieved)
                {
                    // Ainda não encerrado
                    if(!storageGet('achievementsTimeEnd'))
                    {
                        this.globalProgress.timeEnd = this.game.player.timePlayed.all
                        storageSet('achievementsTimeEnd', this.globalProgress.timeEnd)
                    }

                    this.globalProgress.timeElement.textContent = `${this.game.i18n.t('achievements.inTime')}${timeToReadableString(this.globalProgress.timeEnd - this.globalProgress.timeStart)}`

                    this.globalProgress.achieved = true
                    this.globalProgress.element.classList.add('is-achieved')
                }
            }
        }


        this.globalProgress.reset = () =>
        {
            this.globalProgress.achieved = false

            this.globalProgress.currentElement.textContent = 0

            this.globalProgress.timeStart = this.game.player.timePlayed.all
            this.globalProgress.timeEnd = 0
            storageSet('achievementsTimeStart', this.globalProgress.timeStart)
            storageRemove('achievementsTimeEnd')
            
            this.globalProgress.element.classList.remove('is-achieved')
        }

        this.globalProgress.update()
    }

    setRewards()
    {
        this.rewards = {}
        this.rewards.elements = this.menu.instance.contentElement.querySelectorAll('.js-reward')
        this.rewards.items = new Map()
        this.rewards.default = null
        this.rewards.count = this.rewards.elements.length

        // Itens
        let i = 0
        for(const rewardElement of this.rewards.elements)
        {
            const item = {}
            item.name = rewardElement.dataset.name
            item.element = rewardElement
            item.threshold = Math.round(i / (this.rewards.count - 1) * this.globalProgress.totalCount)
            item.locked = true
            item.tooltipElement = item.element.querySelector('.js-tooltip')
            item.tooltipTextElement = item.element.querySelector('.js-tooltip strong')

            item.element.addEventListener('click', (event) =>
            {
                event.preventDefault()

                const changed = this.rewards.set(item.name)

                if(changed)
                {
                    this.game.menu.close()
                }
            })

            if(typeof rewardElement.dataset.default !== 'undefined')
                this.rewards.default = item

            this.rewards.items.set(item.name, item)

            i++
        }

        // Atual
        this.rewards.current = this.rewards.default

        const rawRewardName = storageGet('achievementsReward')
        const localRewardName = rawRewardName === 'abyssal' ? 'celestial' : rawRewardName
        if(localRewardName)
        {
            const item = this.rewards.items.get(localRewardName)
            if(item)
                this.rewards.current = item
        }
        this.rewards.current.element.classList.add('is-active')

        // Método de definição
        this.rewards.set = (itemName) =>
        {
            const item = this.rewards.items.get(itemName)

            if(item && !item.locked && item !== this.rewards.current)
            {
                if(this.rewards.current)
                {
                    this.rewards.current.element.classList.remove('is-active')
                }

                this.rewards.current = item
                this.rewards.current.element.classList.add('is-active')

                // Som
                this.sounds.paint.play()

                // Evento
                this.events.trigger('rewardActiveChange', [ this.rewards.current ])

                // Salva
                storageSet('achievementsReward', item.name)

                return true
            }

            return false
        }

        // Atualização
        this.rewards.update = () =>
        {
            this.rewards.items.forEach(item =>
            {
                const paintLabel = this.game.i18n.t(`achievements.paint.${item.name}`)

                // Desbloqueia
                if(this.globalProgress.achievedCount >= item.threshold)
                {
                    if(item.locked)
                    {
                        item.locked = false
                        item.element.classList.remove('is-locked')
                    }
                    item.element.classList.add('has-tooltip')
                    if(item.tooltipElement)
                        item.tooltipElement.innerHTML = `<strong>${paintLabel}</strong>`
                }
                // Bloqueia
                else
                {
                    if(!item.locked)
                    {
                        item.locked = true
                        item.element.classList.add('is-locked')
                        item.element.classList.add('has-tooltip')

                        if(item === this.rewards.current)
                        {
                            this.rewards.set(this.rewards.default.name)
                        }
                    }
                    if(item.tooltipElement)
                        item.tooltipElement.innerHTML = `<span>${this.game.i18n.t('achievements.unlockAt.label')}</span> <strong>${item.threshold}</strong>`

                    // O atual deveria estar bloqueado (não deveria acontecer, mas nunca se sabe)
                    if(item === this.rewards.current)
                    {
                        this.rewards.set(this.rewards.default.name)
                    }
                }
            })
        }

        this.game.i18n.events.on('change', () =>
        {
            this.rewards.update()
        })
    }

    setGroups()
    {
        this.groups = new Map()
        
        for(const [ name, title, description, total, unique = false ] of achievementsData)
        {
            // Obtém se existir, senão cria
            const group = this.groups.get(name) ?? this.createGroup(name)

            // Uma das conquistas é "unique" => Faz o progresso como um Set
            if(unique && !(group.progress instanceof Set))
            {
                group.progress = new Set()
            }
        }
    }

    createGroup(name)
    {
        // Cria
        const group = {
            progress: 0,
            items: []
        }

        // Método de definição de progresso
        group.setProgress = (_progress, _silent = false) =>
        {
            let oldProgress = group.progress instanceof Set ? group.progress.size : group.progress

            if(group.progress instanceof Set)
            {
                const ids = _progress instanceof Array ? _progress : [ _progress ]
                for(const id of ids)
                    group.progress.add(id)
            }
            else
            {
                if(!Number.isFinite(_progress))
                    return 0
                if(_progress !== group.progress)
                    group.progress = _progress
            }

            const newProgress = group.progress instanceof Set ? group.progress.size : group.progress
            const progressDelta = newProgress - oldProgress
            if(progressDelta)
                group.updateItems(_silent)

            return progressDelta
        }

        // Método de adição de progresso
        group.addProgress = (_progress = 1) =>
        {
            if(!Number.isFinite(_progress))
                return 0
            return group.setProgress(group.progress + _progress)
        }

        // Atualiza os itens do grupo
        group.updateItems = (_silent) =>
        {
            const groupProgress = group.progress instanceof Set ? group.progress.size : group.progress

            for(const achievement of group.items)
            {
                const progress = Math.min(groupProgress, achievement.total)

                // Progresso
                achievement.progressCurrentElement.textContent = progress

                // Barra
                achievement.barFillElement.style.transform = `scaleX(${progress / achievement.total})`

                // Conquistado
                if(!achievement.achieved && progress === achievement.total)
                {
                    achievement.achieve(_silent)
                }
            }
        }

        // Reinicia
        group.reset = () =>
        {
            if(group.progress instanceof Set)
                group.progress = new Set()
            else
                group.progress = 0

            for(const achievement of group.items)
            {
                achievement.progressCurrentElement.textContent = 0
                achievement.barFillElement.style.transform = 'scaleX(0)'
                achievement.achieved = false
                achievement.itemElement.classList.remove('is-achieved')
            }
        }

        // Salva
        this.groups.set(name, group)

        // Retorna
        return group
    }

    setItems()
    {
        const itemsElement = this.menu.instance.contentElement.querySelector('.js-items')

        for(const [ name, title, description, total ] of achievementsData)
        {
            const achievement = {
                total,
                achieved: false,
                bonus: name === 'hacker' // Bônus impossível: fora do total para não travar os 100%
            }
            const group = this.groups.get(name)
            group.items.push(achievement)

            // HTML
            const html = /* html */`
                <div class="title">${this.game.i18n.pick(title)}</div>
                <div class="description">
                    <div class="text">${this.game.i18n.pick(description)}</div>
                    <div class="progress">
                        <div class="check-icon"></div>
                        <span class="check"></span>
                        <span class="current">${0}</span> / <span>${total}</span>
                    </div>
                </div>
                <div class="bar">
                    <div class="fill"></div>
                </div>
            `

            achievement.itemElement = document.createElement('div')
            achievement.itemElement.classList.add('achievement')
            achievement.itemElement.innerHTML = html

            achievement.titleElement = achievement.itemElement.querySelector('.title')
            achievement.descriptionElement = achievement.itemElement.querySelector('.description .text')
            this.game.i18n.events.on('change', () =>
            {
                achievement.titleElement.innerHTML = this.game.i18n.pick(title)
                achievement.descriptionElement.innerHTML = this.game.i18n.pick(description)
            })

            achievement.progressCurrentElement = achievement.itemElement.querySelector('.current')
            achievement.barFillElement = achievement.itemElement.querySelector('.bar .fill')
            
            itemsElement.append(achievement.itemElement)

            // Conquista
            achievement.achieve = (_silent = true) =>
            {
                achievement.achieved = true
                achievement.itemElement.classList.add('is-achieved')

                if(!_silent)
                {
                    this.globalProgress.update()
                    this.rewards.update()

                    // Confete
                    if(this.game.world.confetti)
                    {
                        this.game.world.confetti.pop(this.game.player.position.clone())
                        this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, 1.5)))
                        this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, -1.5)))
                    }

                    // Som
                    this.sounds.achieve.play()

                    // Notificação
                    const html = /* html */`
                        <div class="top">
                            <div class="title">${this.game.i18n.pick(title)}</div>
                            <div class="progress">
                                <div class="check-icon"></div>
                                <span class="check"></span>
                                <span class="current">${total}</span> / <span>${total}</span>
                            </div>
                        </div>
                        <div class="bottom">
                            <div class="description">${this.game.i18n.pick(description)}</div>
                            <div class="open-icon"></div>
                        </div>
                    `

                    this.game.notifications.show(
                        html,
                        'achievement',
                        4,
                        () => {
                            this.game.inputs.interactiveButtons.clearItems()
                            this.game.menu.open('achievements')
                        }
                    )
                }
            }
        }
    }

    setMenu()
    {
        this.menu = {}
        this.menu.instance = this.game.menu.items.get('achievements')
    }

    setSounds()
    {
        this.sounds = {}
        
        this.sounds.achieve = this.game.audio.register({
            path: 'sounds/achievements/Money Reward 2.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.5
        })

        this.sounds.paint = this.game.audio.register({
            path: 'sounds/vehicle/paint/Spray Paint 14.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.5
        })
    }

    setReset()
    {
        const button = this.menu.instance.contentElement.querySelector('.js-button-reset')

        let clickCount = 0

        button.addEventListener('click', (event) =>
        {
            event.preventDefault()
            clickCount++

            if(clickCount === 1)
            {
                button.textContent = this.game.i18n.t('achievements.reset.confirm1')
            }

            else if(clickCount === 2)
            {
                button.textContent = this.game.i18n.t('achievements.reset.confirm2')
            }

            else if(clickCount === 3)
            {
                button.textContent = this.game.i18n.t('achievements.reset.done')
                clickCount = 0
                this.reset()
            }
        })

        button.addEventListener('mouseleave', (event) =>
        {
            event.preventDefault()
            clickCount = 0

            button.textContent = this.game.i18n.t('achievements.reset')
        })
    }

    setProgress(name, progress)
    {
        const group = this.groups.get(name)

        if(!group)
            return

        const progressDelta = group.setProgress(progress)

        if(progressDelta)
        {
            this.storage.save()

            if(name === 'areas')
                this.events.trigger('areaDiscovered', [ progress ])
        }
    }

    addProgress(name)
    {
        const group = this.groups.get(name)

        if(!group)
            return
            
        const progressDelta = group.addProgress()

        if(progressDelta)
        {
            this.storage.save()
        }
    }

    reset()
    {
        this.game.player.distanceDriven.reset()

        this.groups.forEach(group =>
        {
            group.reset()
        })

        this.globalProgress.reset()
        this.storage.save()
        this.globalProgress.update()
        this.rewards.update()

        const landingLeaveAchievement = this.groups.get('landingLeave')
        if(landingLeaveAchievement && this.game.world.areas.landing)
        {
            if(!this.game.world.areas.landing.isIn)
                landingLeaveAchievement.setProgress(1)
        }

        const debugAchievement = this.groups.get('debug')
        if(debugAchievement && this.game.debug.active)
        {
            debugAchievement.setProgress(1)
        }

        if(this.game.tornado)
            this.game.tornado.achievementAchieved = false

        if(this.game.world.rain)
            this.game.world.rain.achievementAchieved = false

        if(this.game.world.snow)
            this.game.world.snow.achievementAchieved = false
    }

    // achieveAll()
    // {
    //     this.groups.forEach((group) =>
    //     {
    //         if(group.progress instanceof Set)
    //         {
    //             const ids = Array.from({ length: 99 }, (_, i) => i);
    //             group.setProgress(ids)
    //         }
    //         else
    //         {
    //             group.setProgress(999999)
    //         }
    //     })
    // }
}