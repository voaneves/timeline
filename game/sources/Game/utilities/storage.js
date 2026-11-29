const memoryFallback = new Map()

export function storageGet(key, fallback = null)
{
    try
    {
        const val = window.localStorage.getItem(key)
        if(val !== null)
            return val
    }
    catch(e) {}

    return memoryFallback.has(key) ? memoryFallback.get(key) : fallback
}

export function storageSet(key, value)
{
    const str = String(value)
    memoryFallback.set(key, str)
    try
    {
        window.localStorage.setItem(key, str)
    }
    catch(e) {}
}

export function storageRemove(key)
{
    memoryFallback.delete(key)
    try
    {
        window.localStorage.removeItem(key)
    }
    catch(e) {}
}

export function storageGetJson(key, fallback = null)
{
    const raw = storageGet(key, null)
    if(raw === null)
        return fallback

    try
    {
        return JSON.parse(raw)
    }
    catch(e)
    {
        return fallback
    }
}
