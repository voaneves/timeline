import { Game } from './Game.js'
import { Inputs } from './Inputs/Inputs.js'
import { Menu } from './Menu.js'
import { Modals } from './Modals.js'
import { ProjectsArea } from './World/Areas/ProjectsArea.js'

export class ClosingManager
{
    constructor()
    {
        this.game = Game.getInstance()

        this.game.inputs.addActions([
            { name: 'close', categories: [ 'modal', 'menu', 'racing', 'cinematic', 'wandering' ], keys: [ 'Keyboard.Escape', 'Gamepad.cross' ] },
            { name: 'pause', categories: [ 'modal', 'menu', 'racing', 'cinematic', 'wandering' ], keys: [ 'Gamepad.start' ] }
        ])
        
        // Close input => Go through everything that can be closed (top-most layer only)
        this.game.inputs.events.on('close', (action) =>
        {
            if(!action.active)
                return

            if(this.game.reveal?.ignition?.active)
                return

            // Whispers flag select => Close
            if(this.game.world.whispers?.menu.inputFlag.isOpen)
                this.game.world.whispers.menu.inputFlag.close()

            // Circuit flag select => Close
            else if(this.game.world.areas?.circuit?.menu?.inputFlag?.isOpen)
                this.game.world.areas.circuit.menu.inputFlag.close()
            
            // Modal open or opening => Close
            else if(this.game.modals.state === Modals.OPEN || this.game.modals.state === Modals.OPENING)
                this.game.modals.close()
            
            // Menu open or opening => Close
            else if(this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING)
                this.game.menu.close()

            // Parque das Paixoes result card => Close
            else if(this.game.world.areas?.circuit?.hud?.isResultVisible?.())
                this.game.world.areas.circuit.hud.hideResult()

            // Parque das Paixoes minigame ativo => Encerrar sem abrir menu
            else if(this.game.world.areas?.circuit?.active)
                this.game.world.areas.circuit.stopActiveGame(true)

            // Projects => Close
            else if(this.game.world.areas?.projects && (this.game.world.areas?.projects.state === ProjectsArea.STATE_OPEN || this.game.world.areas?.projects.state === ProjectsArea.STATE_OPENING))
                this.game.world.areas.projects.close()

            // Nothing opened and used the keyboard Escape key => Open default menu
            else if(
                action.activeKeys.has('Keyboard.Escape') &&
                !this.game.worldManager?.transitioning &&
                this.game.loading?.done !== false
            )
                this.game.menu.open()
        })

        // Pause input => Close menu or open menu  intro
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

        // On modal open => Close menu & active cinematics
        this.game.modals.events.on('open', () =>
        {
            closeActiveCinematics()
            if(this.game.menu.state === Menu.OPEN || this.game.menu.state === Menu.OPENING)
                this.game.menu.close()
        })

        // On menu open => Close modal & active cinematics
        this.game.menu.events.on('open', () =>
        {
            closeActiveCinematics()
            if(this.game.modals.state === Modals.OPEN || this.game.modals.state === Modals.OPENING)
                this.game.modals.close()
        })

        // On modal close => Go to wandering or racing (only if neither menu, modal, transition, nor ignition is active)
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