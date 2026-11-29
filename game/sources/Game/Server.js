import { Events } from './Events.js'
import { Game } from './Game.js'
import { storageGet, storageSet } from './utilities/storage.js'

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

function generateUuid()
{
    if(typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
        return crypto.randomUUID()
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export class Server
{
    constructor()
    {
        this.game = Game.getInstance()

        // Unique session ID
        this.uuid = storageGet('uuid')
        if(!this.uuid)
        {
            this.uuid = generateUuid()
            storageSet('uuid', this.uuid)
        }

        this.connected = false
        this.initData = null
        this.events = new Events()
        // Standalone (no server configured): local-only mode, first-class citizen
        this.isStandalone = !import.meta.env.VITE_SERVER_URL
        if(this.isStandalone)
        {
            document.documentElement.classList.add('is-standalone')
            document.documentElement.classList.add('is-server-online') // Shows .online-element (local leaderboard)
        }
        else
        {
            document.documentElement.classList.add('is-server-offline')
        }
    }

    start()
    {
        if(import.meta.env.VITE_SERVER_URL)
        {
            // First connect attempt
            this.connect()
            
            // Try connect
            setInterval(() =>
            {
                if(!this.connected)
                    this.connect()
            }, 2000)
        }
    }

    connect()
    {
        this.socket = new WebSocket(import.meta.env.VITE_SERVER_URL)
        this.socket.binaryType = 'arraybuffer'

        this.socket.addEventListener('open', () =>
        {
            this.connected = true
            document.documentElement.classList.remove('is-server-offline')
            document.documentElement.classList.add('is-server-online')
            this.events.trigger('connected')

            // On message
            this.socket.addEventListener('message', (message) =>
            {
                this.onReceive(message)
            })

            // Notification (only if been running for a while)
            if(this.game.ticker.elapsed > 10)
            {
                const html = /* html */`
                    <div class="top">
                        <div class="title">${this.game.i18n.t('server.connected')}</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-connected',
                    8,
                    null,
                    'server-connected'
                )
            }

            // On close
            this.socket.addEventListener('close', () =>
            {
                document.documentElement.classList.add('is-server-offline')
                document.documentElement.classList.remove('is-server-online')
                this.connected = false

                // Notification
                const html = /* html */`
                    <div class="top">
                        <div class="title">${this.game.i18n.t('server.disconnected')}</div>
                    </div>
                `

                this.game.notifications.show(
                    html,
                    'server-disconnected',
                    8,
                    null,
                    'server-disconnected'
                )
                
                this.events.trigger('disconnected')
            })
        })
    }

    onReceive(message)
    {
        const data = this.decode(message.data)
    
    
        if(this.initData === null)
            this.initData = data

        this.events.trigger('message', [ data ])
    }

    send(message)
    {
        if(!this.connected)
            return false

        this.socket.send(this.encode({ uuid: this.uuid, ...message }))
    }

    decode(data)
    {
        return JSON.parse(textDecoder.decode(new Uint8Array(data)))
    }

    encode(data)
    {
        return textEncoder.encode(JSON.stringify(data))
    }
}
