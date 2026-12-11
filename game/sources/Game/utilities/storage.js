const memoryFallback = new Map()

const getLocalStorage = () =>
{
    try
    {
        if(typeof window !== 'undefined' && window.localStorage)
            return window.localStorage
    }
    catch(e) {}
    return null
}

export function storageGet(key, fallback = null)
{
    try
    {
        const storage = getLocalStorage()
        if(storage)
        {
            const val = storage.getItem(key)
            return val !== null ? val : fallback
        }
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
        getLocalStorage()?.setItem(key, str)
    }
    catch(e) {}
}

export function storageRemove(key)
{
    memoryFallback.delete(key)
    try
    {
        getLocalStorage()?.removeItem(key)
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
