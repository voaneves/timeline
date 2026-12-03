// Progresso salvo antes da fusao do Lab na Oficina (area `projects`)
const LAB_TO_PROJECT = {
    'DTCG Contrast · OKLCH': 'dtcg-contrast',
    'Snake Arena · DQN': 'snake-arena',
    'JS Games · PWA': 'js-games',
    'Meu Poupig · Finanças': 'Meu Poupig',
    'Timeline 3D · Código-Fonte': 'timeline',
    'Código Aberto · GitHub': 'GitHub',
}

export const migrateAchievements = (saved, areaIds) =>
{
    const data = { ...saved }
    let changed = false

    // Area que deixou de existir nao pode contar para a meta
    if(Array.isArray(data.areas))
    {
        const areas = data.areas.filter((id) => areaIds.includes(id))
        if(areas.length !== data.areas.length)
        {
            data.areas = areas
            changed = true
        }
    }

    // O que foi visto no Lab vale como visto na Oficina
    if(data.lab !== undefined)
    {
        if(Array.isArray(data.lab))
        {
            const seen = new Set(Array.isArray(data.projects) ? data.projects : [])
            for(const title of data.lab)
            {
                if(Object.hasOwn(LAB_TO_PROJECT, title))
                    seen.add(LAB_TO_PROJECT[title])
            }
            if(seen.size)
                data.projects = [ ...seen ]
        }
        delete data.lab
        changed = true
    }

    return { data, changed }
}
