import { getGame } from './gameInstance.js'
import { Menu } from './Menu.js'
import { Modals } from './Modals.js'
import { ProjectsArea } from './World/Areas/ProjectsArea.js'

export class ClosingManager
{
    constructor()
    {
        this.game = getGame()

        this.game.inputs.addActions([
            { name: 'close', categories: [ 'modal', 'menu', 'racing', 'cinematic', 'wandering' ], keys: [ 'Keyboard.Escape', 'Gamepad.cross' ] },
            { name: 'pause', categories: [ 'modal', 'menu', 'racing', 'cinematic', 'wandering' ], keys: [ 'Gamepad.start' ] }
        ])
        
        // Input de fechar => Percorre tudo que pode ser fechado (só a camada do topo)
        this.game.inputs.events.on('close', (action) =>
        {
            if(!action.active)
                return

            if(this.game.reveal?.ignition?.active)
                return

            // Seleção de bandeira dos sussurros => Fecha
            if(this.game.world.whispers?.menu.inputFlag.isOpen)
                this.game.world.whispers.menu.inputFlag.close()

            // Seleção de bandeira do circuito => Fecha
            else if(this.game.world.areas?.circuit?.menu?.inputFlag?.isOpen)
                this.game.world.areas.circuit.menu.inputFlag.close()
            
            // Modal aberto ou abrindo => Fecha
            else if(this.game.modals.state === Modals.OPEN || this.game.modals.state === Modals.OPENING)
                this.game.modals.close()
            
            // Menu aberto ou abrindo => Fecha
            else if(this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING)
                this.game.menu.close()

            // Parque das Paixoes result card => Close
            else if(this.game.world.areas?.circuit?.hud?.isResultVisible?.())
                this.game.world.areas.circuit.hud.hideResult()

            // Parque das Paixoes minigame ativo => Encerrar sem abrir menu
            else if(this.game.world.areas?.circuit?.active)
                this.game.world.areas.circuit.stopActiveGame(true)

            // Projetos => Fecha
            else if(this.game.world.areas?.projects && (this.game.world.areas?.projects.state === ProjectsArea.STATE_OPEN || this.game.world.areas?.projects.state === ProjectsArea.STATE_OPENING))
                this.game.world.areas.projects.close()

            // Nada aberto e usou a tecla Escape do teclado => Abre o menu padrão
            else if(
                action.activeKeys.has('Keyboard.Escape') &&
                !this.game.worldManager?.transitioning &&
                this.game.loading?.done !== false
            )
                this.game.menu.open()
        })

        // Input de pausa => Fecha o menu ou abre o menu  intro
        this.game.inputs.events.on('pause', (action) =>
        {
            if(action.active)
            {
                if(this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING)
                {
                    this.game.menu.close()
                }
                else
                {
                    this.game.menu.open('home')
                }
            }
        })

        const closeActiveCinematics = () =>
        {
            const projects = this.game.world.areas?.projects
            if(projects && (projects.state === ProjectsArea.STATE_OPEN || projects.state === ProjectsArea.STATE_OPENING))
                projects.close(false)

        }

        // Ao abrir modal => Fecha o menu e as cinemáticas ativas
        this.game.modals.events.on('open', () =>
        {
            closeActiveCinematics()
            if(this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING)
                this.game.menu.close()
        })

        // Ao abrir menu => Fecha o modal e as cinemáticas ativas
        this.game.menu.events.on('open', () =>
        {
            closeActiveCinematics()
            if(this.game.modals.state === Modals.OPEN || this.game.modals.state === Modals.OPENING)
                this.game.modals.close()
        })

        // Ao fechar modal => Vai para wandering ou racing (só se nenhum menu, modal, transição ou ignição estiver ativo)
        const modalMenuCloseCallback = () =>
        {
            const modalActive = this.game.modals.state === Modals.OPEN || this.game.modals.state === Modals.OPENING
            const menuActive = this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING
            if(modalActive || menuActive || this.game.worldManager?.transitioning || this.game.reveal?.ignition?.active)
                return

            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('wandering')
        }
        this.game.modals.events.on('close', modalMenuCloseCallback)
        this.game.menu.events.on('close', modalMenuCloseCallback)
    }
}