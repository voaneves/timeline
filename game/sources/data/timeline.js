/**
 * Capítulos editoriais bilíngues da Linha do Tempo.
 * `stone` liga o capítulo à pedra 3D pela textura do rótulo; `from`/`to` (null = hoje) posicionam a pedra
 * na pista e `lane` ('a' | 'b' | 'c') separa períodos sobrepostos (ver CareerArea.layoutStones).
 */
export default [
    {
        id: 'origens',
        stone: 'careerHetic',
        from: 1994,
        to: 2011,
        lane: 'a',
        period: '1994 – 2011',
        accent: '#3b9eff',
        sign: {
            'pt-BR': [ 'ORIGENS · ARAGUAÍNA/TO', '1994–2011 · Ponto Interativo' ],
            en: [ 'ORIGINS · ARAGUAÍNA/TO', '1994–2011 · First Blog' ],
        },
        title: {
            'pt-BR': 'Origens · Araguaína/TO',
            en: 'Origins · Araguaína, Brazil',
        },
        subtitle: {
            'pt-BR': 'Primeiros passos na tecnologia e criação do primeiro blog',
            en: 'First steps in tech and launching my first blog',
        },
        highlights: {
            'pt-BR': [
                '1994 · Nascimento em Araguaína/TO',
                '2005 · Primeiro blog: Ponto Interativo',
                '2011 · Conclusão do Ensino Médio',
            ],
            en: [
                '1994 · Born in Araguaína, TO (Brazil)',
                '2005 · Created my first blog: Ponto Interativo',
                '2011 · High School graduation',
            ],
        },
    },
    {
        id: 'unicamp',
        stone: 'careerUzik',
        from: 2012,
        to: 2018,
        lane: 'b',
        period: '2012 – 2018',
        accent: '#ff8a3d',
        sign: {
            'pt-BR': [ 'UNICAMP', '2012–2018 · ONGs · IC' ],
            en: [ 'UNICAMP', '2012–2018 · NGOs · Research' ],
        },
        title: {
            'pt-BR': 'UNICAMP · Engenharia & Pesquisa',
            en: 'UNICAMP · Engineering & Research',
        },
        subtitle: {
            'pt-BR': 'Formação acadêmica, impacto social e pesquisa científica',
            en: 'Academic foundation, social impact and scientific research',
        },
        highlights: {
            'pt-BR': [
                '2012 · Ingresso na UNICAMP',
                '2012 · Sites para ONGs & IC (nanotubos de TiO₂)',
                '2014 · Empresa Jr. MTE na UNICAMP',
            ],
            en: [
                '2012 · Admitted to UNICAMP',
                '2012 · Websites for NGOs & TiO₂ nanotubes research',
                '2014 · MTE Junior Enterprise at UNICAMP',
            ],
        },
    },
    {
        id: 'industria',
        stone: 'careerImmersiveGarden',
        from: 2017,
        to: 2019,
        lane: 'a',
        period: '2017 – 2019',
        accent: '#34cfc4',
        sign: {
            'pt-BR': [ 'COCA-COLA FEMSA & KRONES', '2017–2019 · Alemanha · Trainee' ],
            en: [ 'COCA-COLA FEMSA & KRONES', '2017–2019 · Germany · Trainee' ],
        },
        title: {
            'pt-BR': 'Indústria · Coca-Cola FEMSA & KRONES/AG',
            en: 'Industry · Coca-Cola FEMSA & KRONES/AG',
        },
        subtitle: {
            'pt-BR': 'Operações industriais em escala e vivência internacional',
            en: 'Large-scale industrial operations and international experience',
        },
        highlights: {
            'pt-BR': [
                '2017 · Início na Coca-Cola FEMSA',
                '2018 · Estágio na KRONES/AG (Alemanha)',
                '2019 · Programa Trainee na Coca-Cola FEMSA',
            ],
            en: [
                '2017 · Joined Coca-Cola FEMSA',
                '2018 · International internship at KRONES/AG (Germany)',
                '2019 · Management Trainee at Coca-Cola FEMSA',
            ],
        },
    },
    {
        id: 'dados',
        stone: 'careerIRLTeacher',
        from: 2019,
        to: 2021,
        lane: 'b',
        period: '2019 – 2021',
        accent: '#7ed957',
        sign: {
            'pt-BR': [ 'DAMÁSIO & DADOS', '2019–2021 · IBM Data Science' ],
            en: [ 'DAMÁSIO & DATA', '2019–2021 · IBM Data Science' ],
        },
        title: {
            'pt-BR': 'Dados & Analytics · Damásio & IBM',
            en: 'Data & Analytics · Damásio & IBM',
        },
        subtitle: {
            'pt-BR': 'Inteligência de negócios, pipelines e ciência de dados',
            en: 'Business intelligence, pipelines and data science',
        },
        highlights: {
            'pt-BR': [
                '2019 · Retorno ao Tocantins · Atuação no Damásio',
                '2021 · Especialização em Ciência de Dados (IBM)',
                'BI, automação de KPIs e pipelines analíticos',
            ],
            en: [
                '2019 · Returned to Tocantins · Joined Damásio',
                '2021 · Data Science specialization by IBM',
                'BI, KPI automation and analytical pipelines',
            ],
        },
    },
    {
        id: 'transformacao',
        stone: 'careerOnlineTeacher',
        from: 2022,
        to: 2024,
        lane: 'a',
        period: '2022 – 2024',
        accent: '#3b9eff',
        sign: {
            'pt-BR': [ 'APPS, WEB & SEBRAE', '2022–2024 · ALI · Casamento' ],
            en: [ 'APPS, WEB & SEBRAE', '2022–2024 · Innovation · Apps' ],
        },
        title: {
            'pt-BR': 'Apps, Web & SEBRAE',
            en: 'Apps, Web & SEBRAE',
        },
        subtitle: {
            'pt-BR': 'Inovação aplicada a negócios, apps e produtos digitais',
            en: 'Applied innovation for businesses, apps and digital products',
        },
        highlights: {
            'pt-BR': [
                '2022 · Sites, apps e sistemas sob medida',
                '2022 · Agente Local de Inovação (ALI) · SEBRAE',
                '2022 · Casamento & novos projetos autorais',
            ],
            en: [
                '2022 · Professional websites, apps & systems',
                '2022 · Local Innovation Agent (ALI) at SEBRAE',
                '2022 · Marriage & new independent products',
            ],
        },
    },
    {
        id: 'arquitetura',
        stone: 'careerFreelancer',
        from: 2022,
        to: null,
        lane: 'c',
        period: { 'pt-BR': '2022 – hoje', en: '2022 – today' },
        accent: '#ffd166',
        sign: {
            'pt-BR': [ 'TRANSFORMAÇÃO DIGITAL', '2022–HOJE · Open Source' ],
            en: [ 'DIGITAL TRANSFORMATION', '2022–TODAY · Open Source' ],
        },
        title: {
            'pt-BR': 'Transformação Digital · GitOps & Open Source',
            en: 'Digital Transformation · GitOps & Open Source',
        },
        subtitle: {
            'pt-BR': 'Infraestrutura declarativa, código aberto e gráficos WebGPU',
            en: 'Declarative infrastructure, open source and WebGPU graphics',
        },
        highlights: {
            'pt-BR': [
                'Kubernetes + Talos Linux + GitOps declarativo',
                'Open Source: dtcg-contrast, snake-arena, js-games',
                'Portfólio & Timeline 3D em Three.js WebGPU + TSL',
            ],
            en: [
                'Kubernetes + Talos Linux + declarative GitOps',
                'Open Source: dtcg-contrast, snake-arena, js-games',
                '3D Portfolio & Timeline in Three.js WebGPU + TSL',
            ],
        },
    },
]
