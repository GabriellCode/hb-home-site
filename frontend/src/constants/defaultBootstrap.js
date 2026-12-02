export const DEFAULT_BOOTSTRAP = {
  projects: [
    {
      slug: 'meu-comercio',
      name: 'Meu Comércio',
      tagline: 'E-commerce & Gestão Comercial',
      description:
        'Plataforma web completa voltada para vendas online, organização de catálogo de produtos e gestão comercial, exemplificando nossa entrega em soluções de e-commerce ágeis e orientadas à conversão.',
      language: 'E-commerce / Web',
      githubUrl: 'https://github.com/GabriellCode',
      tags: ['E-commerce', 'Catálogo', 'Gestão Comercial', 'Alta Conversão']
    },
    {
      slug: 'hb-desk-help',
      name: 'HbDeskHelp',
      tagline: 'SaaS & Suporte Técnico',
      description:
        'Sistema de help desk e gerenciamento de chamados técnicos, ilustrando a construção de plataformas SaaS robustas focadas em produtividade e fluxo de atendimento estruturado.',
      language: 'Java / SaaS',
      githubUrl: 'https://github.com/GabriellCode/HbDeskHelp',
      tags: ['SaaS', 'Help Desk', 'Java', 'Produtividade']
    },
    {
      slug: 'cornelius-ai',
      name: 'Cornelius-AI',
      tagline: 'Automação & Inteligência Artificial',
      description:
        'Assistente inteligente e solução de automação integrada, refletindo nossa capacidade de incorporar inteligência artificial e automação moderna a produtos digitais.',
      language: 'Java 21 / IA',
      githubUrl: '/cornelius',
      tags: ['Inteligência Artificial', 'Automação', 'Java 21', 'RAG Local']
    },
    {
      slug: 'errorcause',
      name: 'ErrorCause',
      tagline: 'Detecção e Depuração de Erros com Cornelius AI',
      description:
        'Módulo de diagnóstico técnico integrado ao Cornelius.AI que analisa stack traces e logs (Java, Spring Boot, React/Node.js, PostgreSQL, JavaFX e Python), cruza com a Base de Erros Local e entrega a causa raiz e passo a passo de correção.',
      language: 'IA / DevTools',
      githubUrl: '/errorcause',
      tags: ['Detecção de Erros', 'Cornelius AI', 'Base RAG', 'Diagnóstico']
    },
    {
      slug: 'desafio-planos-de-aula',
      name: 'Desafio Planos de Aula',
      tagline: 'Plataforma Web & EdTech',
      description:
        'Aplicação full-stack de gestão educacional com sistema de recomendações inteligentes, demonstrando experiência no desenvolvimento de plataformas web dinâmicas com foco em usabilidade e banco de dados relacional.',
      language: 'Full-Stack / EdTech',
      githubUrl: 'https://github.com/GabriellCode/Desafio-Planos-de-aula',
      tags: ['EdTech', 'Full-Stack', 'Recomendações', 'Banco Relacional']
    },
    {
      slug: 'constituicao-inteligente',
      name: 'Constituição Inteligente',
      tagline: 'Portal de Conteúdo & Busca Estruturada',
      description:
        'Plataforma web desenvolvida para consulta rápida e navegação intuitiva de conteúdo jurídico, comprovando nossa expertise na arquitetura de portais de conteúdo, blogs e sistemas de busca eficiente.',
      language: 'Portal / Search',
      githubUrl: 'https://github.com/GabriellCode',
      tags: ['Portal Jurídico', 'Busca Estruturada', 'SEO', 'UX Intuitiva']
    }
  ],
  founder: {
    name: 'Gabriell Cavalcanti Correia',
    handle: 'GabriellCode',
    roles: ['Fundador', 'CEO', 'Responsável Técnico', 'Programador'],
    nationality: 'Brasileiro',
    location: 'Camaragibe, Pernambuco — Brasil',
    company: 'HB HeadBlack | Tech & Security (HB HeadBlack LTDA)',
    slogan: '"Do código ao componente." — Performance e proteção para você.',
    pillars: 'Hardware • Software • Cyber',
    githubUrl: 'https://github.com/GabriellCode',
    bio: 'A HB HeadBlack | Tech & Security é uma empresa de tecnologia e segurança da informação projetada para entregar soluções digitais e físicas de alta performance. Atuamos no desenvolvimento de sites e aplicativos para qualquer modelo de negócio — incluindo blogs, lojas virtuais (e-commerce), plataformas SaaS e portais sob medida — aliados à segurança completa de aplicações web e à engenharia e manutenção de hardware.'
  },
  channels: {
    discordUrl: 'https://discord.gg/cornelius-hb',
    instagramHb: 'https://www.instagram.com/hb.headblack/',
    instagramCornelius: 'https://www.instagram.com/corneliusai.1/',
    whatsappNumber: '5581991422131',
    whatsappDisplay: '(81) 99142-2131'
  },
  cornelius: {
    online: true,
    connectionMode: 'CLUSTER_HYBRID_BRIDGE',
    hardwareProfile: 'Notebook Dedicado (Intel Core i7 2th Gen • 8GB RAM • SSD • Java 21 LTS)',
    osName: 'Node Dedicado (i7-2th • 8GB RAM • SSD)',
    cpuCores: 4,
    powerTier: 'OPTIMIZED_8GB_SSD',
    ram: { totalRamGb: 8.0, jvmPercent: 22 },
    vault: { savingsRatio: '68.4% (LZ77 + Huffman)', filesCount: 218 }
  }
};
