// Referência única à instância do jogo, sem importar Game.js: os componentes
// leem daqui e o ciclo de imports Game.js <-> componentes deixa de existir.
let instance = null

export function setGame(game)
{
    instance = game
}

export function getGame()
{
    return instance
}
