export class Events
{
    constructor()
    {
        this.callbacks = {}
    }

    on(_name, _callback, _order = 1)
    {
        if(!this.callbacks[_name] || !(this.callbacks[_name] instanceof Map))
            this.callbacks[_name] = new Map()

        const order = Number.isFinite(_order) ? _order : 1
        let list = this.callbacks[_name].get(order)
        if(!list)
        {
            list = []
            this.callbacks[_name].set(order, list)
        }

        list.push(_callback)

        return this
    }

    off(_name, _callback = null)
    {
        const buckets = this.callbacks[_name]
        if(!(buckets instanceof Map))
            return this

        // Remove específico
        if(typeof _callback === 'function')
        {
            for(const callbacks of buckets.values())
            {
                const index = callbacks.indexOf(_callback)

                if(index !== -1)
                    callbacks.splice(index, 1)
            }
        }

        // Remove todos
        else
        {
            delete this.callbacks[_name]
        }

        return this
    }

    trigger(_name, _arguments = [])
    {
        const buckets = this.callbacks[_name]
        if(buckets instanceof Map)
        {
            const orders = [ ...buckets.keys() ].sort((a, b) => a - b)
            for(const order of orders)
            {
                const list = buckets.get(order)
                if(!list?.length)
                    continue

                // Copia para que off() durante trigger() nao pule o ouvinte seguinte
                for(const _callbackFunction of [ ...list ])
                {
                    _callbackFunction.apply(this, _arguments)
                }
            }
        }
        
        return this
    }
}