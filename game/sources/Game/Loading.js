import { getGame } from './gameInstance.js'

// Tela de carregamento editorial (HTML sobre a arte-chave do jogo): etapa por extenso, percentual,
// cronômetro, barra fina e dicas rotativas. Ao terminar, entra a tela "pronto" (tutorial básico);
// um clique em qualquer ponto (gesto do usuário, que também libera o áudio) revela o mundo.
export class Loading
{
    static STAGES = [ 'loading.stage1', 'loading.stage2', 'loading.stage3', 'loading.stage4' ]
    static TIPS = [ 'loading.tip1', 'loading.tip2', 'loading.tip3', 'loading.tip4', 'loading.tip5' ]

    constructor()
    {
        this.game = getGame()
        this.element = document.querySelector('.js-loading')
        if(!this.element)
            return

        this.stageElement = this.element.querySelector('.js-loading-stage')
        this.percentElement = this.element.querySelector('.js-loading-percent')
        this.timeElement = this.element.querySelector('.js-loading-time')
        this.barElement = this.element.querySelector('.js-loading-bar')
        this.fillElement = this.element.querySelector('.js-loading-fill')
        this.readyElement = this.element.querySelector('.js-loading-ready')
        this.startElement = this.element.querySelector('.js-loading-start')
        this.startLabelElement = this.element.querySelector('.js-loading-start-label')
        this.tipElement = this.element.querySelector('.js-loading-tip')

        this.progress = 0
        this.stageIndex = -1
        this.done = false

        // Acessibilidade: nome da barra e fundo inerte enquanto a tela cobre o jogo
        this.barElement.setAttribute('aria-label', this.game.i18n.t('loading.aria'))
        this.element.querySelector('.js-loading-controls')?.setAttribute('aria-label', this.game.i18n.t('loading.ctrl.aria'))
        this.gameElement = document.querySelector('.game')
        this.gameElement?.setAttribute('inert', '')

        this.setProgress(0)
        this.setTips()

        this.startTime = performance.now()
        this.clock = window.setInterval(() => this.updateClock(), 250)
        this.updateClock()

        this.element.classList.add('is-ready-to-paint')
    }

    // Progresso real dos recursos principais (0..1); o lote inicial ocupa os primeiros 12%
    setMainProgress(progress)
    {
        this.setProgress(0.12 + progress * 0.88)
    }

    setProgress(progress)
    {
        if(!this.element || this.done)
            return

        if(!Number.isFinite(progress))
            return
        this.progress = Math.max(this.progress, Math.min(1, progress))
        const percent = Math.round(this.progress * 100)

        this.fillElement.style.transform = `scaleX(${this.progress})`
        this.percentElement.textContent = `${percent}%`
        this.barElement.setAttribute('aria-valuenow', percent)

        const stageIndex = Math.min(Loading.STAGES.length - 1, Math.floor(this.progress * Loading.STAGES.length))
        if(stageIndex !== this.stageIndex)
        {
            this.stageIndex = stageIndex
            this.stageElement.textContent = this.game.i18n.t(Loading.STAGES[stageIndex])
        }
    }

    updateClock()
    {
        const seconds = Math.floor((performance.now() - this.startTime) / 1000)
        this.timeElement.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    }

    setTips()
    {
        // No toque, as dicas de teclado (WASD, M) viram a versão com joystick e botão do mapa
        const isTouch = window.matchMedia('(pointer: coarse)').matches
        const touchTips = new Set([ 'loading.tip1', 'loading.tip2' ])
        const tips = Loading.TIPS.map((key) => isTouch && touchTips.has(key) ? `${key}.touch` : key)
        const order = tips.map((key, i) => ({ key, r: i === 0 ? -1 : Math.random() })).sort((a, b) => a.r - b.r).map(t => t.key)
        let index = 0
        const show = () =>
        {
            this.tipElement.classList.remove('is-visible')
            window.setTimeout(() =>
            {
                this.tipElement.textContent = this.game.i18n.t(order[index % order.length])
                this.tipElement.classList.add('is-visible')
                index++
            }, 260)
        }
        show()
        this.tipTimer = window.setInterval(show, 6000)
    }

    // Tudo pronto: a barra cede lugar ao botão; `start` é a função que inicia a revelação
    ready(start)
    {
        if(!this.element || this.done)
            return

        this.setProgress(1)
        this.stageElement.textContent = this.game.i18n.t('loading.ready')
        window.clearInterval(this.clock)

        // Tela "pronto": tutorial básico centralizado; clique (ou toque) em qualquer lugar começa
        const isTouch = window.matchMedia('(pointer: coarse)').matches
        if(isTouch)
            this.startLabelElement.textContent = this.game.i18n.t('loading.tapToExplore')
        this.element.classList.toggle('is-touch', isTouch)

        this.element.classList.add('is-complete')
        this.readyTimer = window.setTimeout(() =>
        {
            if(this.done)
                return
            this.readyElement.hidden = false
            this.element.classList.add('is-ready')
            // Um único click no overlay inteiro: só botão primário, gesto válido para o áudio,
            // e cobre o botão (Enter/Espaço) e qualquer ponto da tela
            const onClick = (event) =>
            {
                // O link da versao em texto navega, nao comeca o jogo
                if(event.target.closest('a'))
                    return
                this.element.removeEventListener('click', onClick)
                start()
            }
            this.element.addEventListener('click', onClick)
            window.requestAnimationFrame(() => this.startElement.focus({ preventScroll: true }))
        }, 450)
    }

    showSlowNetworkHint()
    {
        if(!this.element || this.done)
            return

        this.element.classList.add('is-slow')
        if(this.stageElement)
            this.stageElement.textContent = this.game.i18n.t('loading.slowHint')
    }

    hide(immediate = false)
    {
        if(!this.element || this.done)
            return

        this.done = true
        window.clearTimeout(this.readyTimer)
        window.clearInterval(this.clock)
        window.clearInterval(this.tipTimer)
        this.gameElement?.removeAttribute('inert')
        if(immediate)
        {
            this.element.remove()
            return
        }
        this.element.classList.add('is-leaving')
        window.setTimeout(() => this.element.remove(), 1100)
    }
}
