import { storageGetJson } from './storage.js'

// Troféus do Parque das Paixões: chave do armazenamento e leitura da contagem (HUD, mapa e menu)
export const PARK_TROPHIES_KEY = 'vn_park_trophies_v1'

/**
 * Quantos troféus o jogador tem. Com o jogo carregado vale o Set em memória (`cargoTrophies.unlocked`);
 * sem ele, a lista salva.
 */
export function countParkTrophies(unlockedSet)
{
    if(unlockedSet instanceof Set)
        return unlockedSet.size

    const list = storageGetJson(PARK_TROPHIES_KEY, [])
    return Array.isArray(list) ? list.length : 0
}
