import labData from './lab.js'
import projectsData from './projects.js'

// [ group, title, description, total, unique ]
// title / description: { 'pt-BR': '...', en: '...' }
export default [
    [ 'landingLeave', { 'pt-BR': 'Pé na estrada!', en: 'Hit the road!' }, { 'pt-BR': 'Saia da área inicial.', en: 'Leave the starting area.' }, 1 ],
    [ 'areas', { 'pt-BR': 'Explorador da Ilha', en: 'Island Explorer' }, { 'pt-BR': 'Visite todas as <strong>9</strong> áreas da ilha.', en: 'Visit all <strong>9</strong> areas of the island.' }, 9, true ],
    [ 'projects', { 'pt-BR': 'Portfólio Completo', en: 'Full Portfolio' }, { 'pt-BR': 'Veja todos os projetos na área <strong>Projetos</strong>.', en: 'See every project in the <strong>Projects</strong> area.' }, projectsData.length, true ],
    [ 'lab', { 'pt-BR': 'Cientista de Dados', en: 'Data Scientist' }, { 'pt-BR': 'Veja todos os itens na área <strong>Lab & Dados</strong>.', en: 'See every item in the <strong>Lab & Data</strong> area.' }, labData.length, true ],
    [ 'sea', { 'pt-BR': 'Mergulho Costeiro', en: 'Coastal Dive' }, { 'pt-BR': 'Entre no mar.', en: 'Go into the sea.' }, 1 ],
    [ 'upsideDown', { 'pt-BR': 'Tartaruga', en: 'Turtle' }, { 'pt-BR': 'Capote o carro de cabeça para baixo.', en: 'Flip the car upside down.' }, 1 ],
    [ 'frontFlip', { 'pt-BR': 'Mortal de Frente', en: 'Front Flip' }, { 'pt-BR': 'Faça um front flip e caia nas 4 rodas.', en: 'Do a front flip and land on all 4 wheels.' }, 1 ],
    [ 'backFlip', { 'pt-BR': 'Salto de Fé', en: 'Leap of Faith' }, { 'pt-BR': 'Faça um back flip e caia nas 4 rodas.', en: 'Do a back flip and land on all 4 wheels.' }, 1 ],
    [ 'suspensions', { 'pt-BR': 'Lowrider', en: 'Lowrider' }, { 'pt-BR': 'Use a suspensão hidráulica do carro.', en: 'Use the car\'s hydraulic suspension.' }, 4 ],
    [ 'honk', { 'pt-BR': 'Bi-bi!', en: 'Beep beep!' }, { 'pt-BR': 'Buzine 10 vezes pela ilha.', en: 'Honk 10 times around the island.' }, 10 ],
    [ 'explosiveCrates', { 'pt-BR': 'Demolição Total', en: 'Total Demolition' }, { 'pt-BR': 'Exploda todos os caixotes explosivos.', en: 'Blow up every explosive crate.' }, 20, true ],
    [ 'goHigh', { 'pt-BR': 'Rumo às Nuvens', en: 'Up to the Clouds' }, { 'pt-BR': 'Alcance <strong>15 metros</strong> de altura.', en: 'Reach a height of <strong>15 meters</strong>.' }, 15 ],
    [ 'fullDay', { 'pt-BR': 'Do Amanhecer à Noite', en: 'Dawn to Dusk' }, { 'pt-BR': 'Passe um ciclo completo de dia na ilha.', en: 'Spend a full day cycle on the island.' }, 1 ],
    [ 'distanceDriven', { 'pt-BR': 'Primeira Volta', en: 'First Lap' }, { 'pt-BR': 'Dirija <strong>1 km</strong>.', en: 'Drive <strong>1 km</strong>.' }, 1 ],
    [ 'distanceDriven', { 'pt-BR': 'Roadtrip', en: 'Road Trip' }, { 'pt-BR': 'Dirija <strong>10 km</strong>.', en: 'Drive <strong>10 km</strong>.' }, 10 ],
    [ 'distanceDriven', { 'pt-BR': 'Volta ao Mundo', en: 'Around the World' }, { 'pt-BR': 'Dirija <strong>100 km</strong>.', en: 'Drive <strong>100 km</strong>.' }, 100 ],
    [ 'sacrifice', { 'pt-BR': 'Luz do Céu', en: 'Heavenly Light' }, { 'pt-BR': 'Entre no feixe do Santuário Celestial.', en: 'Step into the beam of the Sky Sanctuary.' }, 1 ],
    [ 'cataclysm', { 'pt-BR': 'Bênção dos Céus', en: 'Heavenly Blessing' }, { 'pt-BR': 'Desperte a Brisa Celestial no Santuário (5 visitas).', en: 'Awaken the Celestial Breeze at the Sanctuary (5 visits).' }, 1 ],
    [ 'weatherSnow', { 'pt-BR': 'Dia de Neve', en: 'Snow Day' }, { 'pt-BR': 'Presencie neve na ilha.', en: 'See snow on the island.' }, 1 ],
    [ 'weatherRain', { 'pt-BR': 'Chuva na Estrada', en: 'Rain on the Road' }, { 'pt-BR': 'Presencie chuva na ilha.', en: 'See rain on the island.' }, 1 ],
    [ 'lightning', { 'pt-BR': '1.21 Gigawatts!', en: '1.21 Gigawatts!' }, { 'pt-BR': 'Seja atingido por um raio.', en: 'Get struck by lightning.' }, 1 ],
    [ 'waterfall', { 'pt-BR': 'Instinto Gamer', en: 'Gamer Instinct' }, { 'pt-BR': 'O que você esperava atrás da cachoeira? Um tesouro?', en: 'What did you expect behind the waterfall? A treasure?' }, 1 ],
    [ 'reset', { 'pt-BR': 'Tudo no Lugar', en: 'Everything in Place' }, { 'pt-BR': 'Resete todos os objetos do mundo.', en: 'Reset every object in the world.' }, 1 ],
    [ 'statueDown', { 'pt-BR': 'Revolução!', en: 'Revolution!' }, { 'pt-BR': 'Derrube o monumento na área Social.', en: 'Topple the monument in the Social area.' }, 1 ],
    [ 'konami', { 'pt-BR': 'Cima, Cima, Baixo, Baixo…', en: 'Up, Up, Down, Down…' }, { 'pt-BR': 'Você conhece o resto.', en: 'You know the rest.' }, 1 ],
    [ 'debug', { 'pt-BR': 'Modo Engenheiro', en: 'Engineer Mode' }, { 'pt-BR': 'Acesse o painel <strong>#debug</strong>.', en: 'Open the <strong>#debug</strong> panel.' }, 1 ],
    [ 'underwaterDive', { 'pt-BR': 'Submarino Anfíbio', en: 'Amphibious Submarine' }, { 'pt-BR': 'Mergulhe pela Passagem Oceânica até o Recife Subaquático.', en: 'Dive through the Ocean Passage to the Underwater Reef.' }, 1 ],
    [ 'underwaterCapsules', { 'pt-BR': 'Caçador de Cápsulas', en: 'Capsule Hunter' }, { 'pt-BR': 'Inspecione todas as <strong>4</strong> cápsulas técnicas submersas.', en: 'Inspect all <strong>4</strong> submerged tech capsules.' }, 4, true ],
    [ 'underwaterCourse', { 'pt-BR': 'Piloto das Profundezas', en: 'Deep Sea Pilot' }, { 'pt-BR': 'Atravesse todas as <strong>8</strong> argolas do slalom subaquático.', en: 'Pass through all <strong>8</strong> rings of the underwater slalom.' }, 1 ],
    [ 'underwaterReturn', { 'pt-BR': 'De Volta à Costa', en: 'Back to Shore' }, { 'pt-BR': 'Retorne à superfície a partir do mundo subaquático.', en: 'Return to the surface from the underwater world.' }, 1 ],
    [ 'parkTrophies', { 'pt-BR': 'Caçamba Completa', en: 'Full Cargo Bed' }, { 'pt-BR': 'Conclua todos os <strong>5</strong> desafios do Parque das Paixões (Agro, Tech, Negócios, Música e Musculação).', en: 'Complete all <strong>5</strong> Passions Park challenges (Agri, Tech, Business, Music & Gym).' }, 5, true ],
    [ 'hacker', { 'pt-BR': 'Hacker', en: 'Hacker' }, { 'pt-BR': 'Esta conquista não pode ser alcançada.', en: 'This achievement cannot be reached.' }, 1 ],
]
