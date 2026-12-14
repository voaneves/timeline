// Capitulos da linha do tempo ja vistos: so indices inteiros, unicos e dentro de [0, total).
// Entradas duplicadas ou fora do intervalo (dados antigos no localStorage) inflavam o contador "N / 6".
export function sanitizeVisitedChapters(saved, total)
{
    if(!Array.isArray(saved))
        return new Set()

    return new Set(saved.filter(n => Number.isInteger(n) && n >= 0 && n < total))
}
