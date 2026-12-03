// Idioma da primeira visita e preferencia salva, usado pelo jogo e pela versao em texto
export const LANGS = [ 'pt-BR', 'en' ]
export const DEFAULT_LANG = 'pt-BR'
export const LANG_STORAGE_KEY = 'vn_lang'

// Segue o navegador (pt* e en*), com o padrao para o resto
export function detectLang()
{
    const preferred = typeof navigator === 'undefined' ? [] : (navigator.languages?.length ? navigator.languages : [ navigator.language ])

    for(const code of preferred)
    {
        if(/^pt(-|$)/i.test(code))
            return 'pt-BR'
        if(/^en(-|$)/i.test(code))
            return 'en'
    }

    return DEFAULT_LANG
}

export function initialLang()
{
    try
    {
        const stored = localStorage.getItem(LANG_STORAGE_KEY)
        if(LANGS.includes(stored))
            return stored
    }
    catch(e) {}

    return detectLang()
}
