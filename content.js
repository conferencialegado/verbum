// Conteúdo de apoio do Verbum: tipos de compromisso, esboços prontos e glossário.
// O glossário é inicial: revise as entradas com uma fonte acadêmica (ex.: Strong, BDB, Louw-Nida)
// antes de usar em público.

const EVENT_TYPES = [
  { id: 'pastoral', label: 'Reunião pastoral', color: '#3b82f6' },
  { id: 'pregacao', label: 'Pregação na igreja local', color: '#f97316' },
  { id: 'missao', label: 'Viagem missionária', color: '#22c55e' },
  { id: 'externa', label: 'Agenda externa', color: '#a855f7' },
];

const PARTS = ['Introdução', 'Desenvolvimento', 'Aplicação', 'Conclusão'];

const OUTLINES = [
  {
    title: 'Graça que transforma',
    subtitle: 'Salvos para uma vida nova',
    verse: 'Efésios 2:8-10',
    duration: 30,
    folder: 'Pregação',
    topics: [
      { part: 'Introdução', title: 'A graça não se compra', body: 'Ninguém conquista o favor de Deus pelo próprio esforço. A graça é um presente que chega antes de qualquer mérito.' },
      { part: 'Desenvolvimento', title: 'Salvos pela graça', body: 'Pela graça fomos salvos, mediante a fé. A salvação é obra de Deus, recebida com confiança.' },
      { part: 'Desenvolvimento', title: 'Criados para boas obras', body: 'Somos feitura de Deus, criados para as boas obras que ele preparou. A obediência nasce da graça e não a produz.' },
      { part: 'Aplicação', title: 'Viver na graça', body: 'Onde estou tentando merecer o que já foi dado? Escolha uma atitude concreta de gratidão nesta semana.' },
      { part: 'Conclusão', title: 'Um convite', body: 'Quem recebeu a graça é chamado a estendê-la. Feche com oração e um convite para a decisão de fé.' },
    ],
  },
  {
    title: 'Confiança em tempos difíceis',
    subtitle: 'Quando o chão treme',
    verse: 'Salmos 46:1-3',
    duration: 40,
    folder: 'Pregação',
    topics: [
      { part: 'Introdução', title: 'Quando tudo parece instável', body: 'Todos enfrentamos momentos em que o chão parece se mover. A pergunta é onde colocamos a confiança.' },
      { part: 'Desenvolvimento', title: 'Deus é nosso refúgio', body: 'Refúgio é um lugar seguro para onde se corre. Deus é esse lugar antes, durante e depois da tempestade.' },
      { part: 'Desenvolvimento', title: 'A paz que vem da presença', body: 'A paz (shālôm) não depende da ausência de problemas. Ela nasce de estar em paz com Deus e de confiar nele.' },
      { part: 'Aplicação', title: 'Permaneça firme', body: 'Escolha um hábito de oração e de leitura da Palavra para os dias difíceis, antes que eles cheguem.' },
      { part: 'Conclusão', title: 'Deus está no meio', body: 'O Senhor dos Exércitos está conosco. Termine declarando essa verdade e orando por quem está em crise.' },
    ],
  },
  {
    title: 'A Palavra que cria',
    subtitle: 'O Verbo que se fez carne',
    verse: 'João 1:1-5',
    duration: 50,
    folder: 'Estudo Bíblico',
    topics: [
      { part: 'Introdução', title: 'No princípio era a Palavra', body: 'O evangelho de João começa com a mesma frase do Gênesis. Quem é a Palavra que estava com Deus desde o princípio?' },
      { part: 'Desenvolvimento', title: 'A Palavra é Deus', body: 'O Logos não é um som ou uma ideia. É a própria pessoa de Jesus, eterna e divina.' },
      { part: 'Desenvolvimento', title: 'A vida e a luz', body: 'Nela estava a vida, e a vida era a luz dos homens. Toda criação e toda revelação passam por ela.' },
      { part: 'Desenvolvimento', title: 'A luz que as trevas não venceram', body: 'As trevas não prevaleceram sobre a luz. Isso sustenta a esperança de quem vive em um mundo confuso.' },
      { part: 'Aplicação', title: 'Ouça e responda', body: 'Ouvir a Palavra exige resposta. Defina um texto para meditar durante a semana e compartilhe o que Deus falou.' },
      { part: 'Conclusão', title: 'A Palavra habita entre nós', body: 'Ele habitou entre nós. Feche lembrando que a presença de Deus é uma realidade para hoje.' },
    ],
  },
  {
    title: 'Esperança para orar',
    subtitle: 'O Espírito intercede por nós',
    verse: 'Romanos 8:26-28',
    duration: 20,
    folder: 'Devocional',
    topics: [
      { part: 'Introdução', title: 'Não sabemos orar como convém', body: 'Há dias em que as palavras faltam. Paulo lembra que não estamos sozinhos nessa fraqueza.' },
      { part: 'Desenvolvimento', title: 'O Espírito intercede', body: 'O Espírito (pneuma) intercede por nós com gemidos que não se podem exprimir. Deus conhece o coração de quem ora.' },
      { part: 'Desenvolvimento', title: 'Abba, Pai', body: 'Abba é uma palavra aramaica íntima, usada por Jesus (Marcos 14:36). Ela mostra que a oração é uma relação de filho.' },
      { part: 'Aplicação', title: 'Ore com simplicidade', body: 'Não é preciso ser eloquente. Escolha uma pessoa para interceder por ela hoje, com palavras simples.' },
      { part: 'Conclusão', title: 'Todas as coisas cooperam', body: 'Deus age para o bem de quem o ama. Encerre com uma oração de confiança e entrega.' },
    ],
  },
];

// Glossário: palavras do português (keys) ligadas ao termo original.
const GLOSSARY = [
  { keys: ['amor', 'amar', 'amado'], term: 'ἀγάπη', lang: 'Grego (NT)', translit: 'agapē', meaning: 'Amor de escolha e entrega, que age em favor do outro.', note: 'Em 1Coríntios 13 é o amor que suporta e persevera. Diferente de eros (paixão) e filia (afeto entre amigos). No AT, o termo hebraico é ʾahavâ (אַהֲבָה).' },
  { keys: ['graça', 'graca'], term: 'χάρις', lang: 'Grego (NT)', translit: 'charis', meaning: 'Favor imerecido, presente dado sem mérito.', note: 'Liga-se ao hebraico ḥen (חֵן), que significa favor ou agrado. Em Efésios 2:8 é o fundamento da salvação.' },
  { keys: ['misericórdia', 'misericordia', 'fidelidade', 'bondade'], term: 'חֶסֶד', lang: 'Hebraico (AT)', translit: 'ḥesed', meaning: 'Amor leal da aliança, fidelidade que se mantém mesmo quando o outro falha.', note: 'Um dos termos centrais do AT para descrever o caráter de Deus (ex.: Salmo 136).' },
  { keys: ['paz'], term: 'שָׁלוֹם', lang: 'Hebraico (AT)', translit: 'shālôm', meaning: 'Plenitude, integridade e bem-estar completo, com Deus e com o próximo.', note: 'Não é apenas ausência de conflito. No grego do NT: εἰρήνη (eirēnē).' },
  { keys: ['fé', 'fe'], term: 'πίστις', lang: 'Grego (NT)', translit: 'pistis', meaning: 'Confiança, fidelidade e convicção que leva à ação.', note: 'No AT, o termo é ʾemûnāh (אֱמוּנָה), que indica firmeza e fidelidade.' },
  { keys: ['espírito', 'espirito', 'sopro'], term: 'πνεῦμα', lang: 'Grego (NT)', translit: 'pneuma', meaning: 'Espírito, sopro, vento.', note: 'O hebraico rûaḥ (רוּחַ) tem o mesmo sentido básico de sopro e vento (Gênesis 1:2).' },
  { keys: ['palavra', 'palavras', 'verbo'], term: 'λόγος', lang: 'Grego (NT)', translit: 'logos', meaning: 'Palavra, razão, discurso que expressa o pensamento.', note: 'Em João 1:1 designa a Palavra eterna. Quando a palavra é falada num momento específico, aparece como rhēma (ῥῆμα). O hebraico dābār (דָּבָר) significa palavra, coisa e acontecimento.' },
  { keys: ['igreja', 'igrejas'], term: 'ἐκκλησία', lang: 'Grego (NT)', translit: 'ekklēsia', meaning: 'Assembleia convocada, reunião dos chamados.', note: 'Designa o povo reunido, e não um prédio. Vem de ek (para fora) e kaleō (chamar).' },
  { keys: ['arrependimento', 'arrepender', 'arrependa', 'arrepende'], term: 'μετάνοια', lang: 'Grego (NT)', translit: 'metanoia', meaning: 'Mudança de mente e de direção.', note: 'Vai além da tristeza: é uma reorientação de vida. O hebraico usa shûḇ (שׁוּב), que significa voltar.' },
  { keys: ['salvação', 'salvacao', 'salvar', 'salva'], term: 'σωτηρία', lang: 'Grego (NT)', translit: 'sōtēria', meaning: 'Libertação, livramento e preservação integral.', note: 'O hebraico yəshûʿâ (יְשׁוּעָה) indica livramento e vitória.' },
  { keys: ['verdade', 'verdadeiro'], term: 'אֱמֶת', lang: 'Hebraico (AT)', translit: 'ʾemet', meaning: 'Firmeza e estabilidade, aquilo que se sustenta.', note: 'No NT, o grego alētheia (ἀλήθεια) significa, literalmente, o que não está oculto.' },
  { keys: ['santo', 'santidade', 'santos'], term: 'קָדוֹשׁ', lang: 'Hebraico (AT)', translit: 'qādôsh', meaning: 'Separado, distinto, dedicado.', note: 'O grego hagios (ἅγιος) tem a mesma ideia de separação para Deus.' },
  { keys: ['justiça', 'justica', 'justo', 'justificado'], term: 'צֶדֶק', lang: 'Hebraico (AT)', translit: 'ṣedeq', meaning: 'Retidão nas relações e fidelidade à aliança.', note: 'No grego, dikaiosynē (δικαιοσύνη). Em Paulo, liga-se à justificação pela fé.' },
  { keys: ['aliança', 'alianca'], term: 'בְּרִית', lang: 'Hebraico (AT)', translit: 'bərîṯ', meaning: 'Pacto, compromisso firmado entre partes.', note: 'O grego diathēkē (διαθήκη) também significa testamento.' },
  { keys: ['glória', 'gloria', 'glorificar'], term: 'כָּבוֹד', lang: 'Hebraico (AT)', translit: 'kābôd', meaning: 'Peso, importância e honra; a manifestação visível de quem Deus é.', note: 'O grego doxa (δόξα) originalmente remete a opinião e reputação.' },
  { keys: ['pecado', 'pecados', 'pecador'], term: 'חַטָּאת', lang: 'Hebraico (AT)', translit: 'ḥaṭṭāʾt', meaning: 'Errar o alvo, desviar-se do caminho.', note: 'O grego hamartia (ἁμαρτία) tem o mesmo sentido de errar o alvo.' },
  { keys: ['oração', 'oracao', 'orar', 'ore'], term: 'προσευχή', lang: 'Grego (NT)', translit: 'proseuchē', meaning: 'Conversa dirigida a Deus, súplica e louvor.', note: 'No AT, o hebraico tĕfillāh (תְּפִלָּה) indica oração e intercessão.' },
  { keys: ['discípulo', 'discipulo', 'discípulos', 'discipulos'], term: 'μαθητής', lang: 'Grego (NT)', translit: 'mathētēs', meaning: 'Aprendiz, alguém que segue e aprende com um mestre.', note: 'Discipular é um processo de ensino e imitação.' },
  { keys: ['sabedoria', 'sábio', 'sabio'], term: 'חָכְמָה', lang: 'Hebraico (AT)', translit: 'ḥokhmāh', meaning: 'Habilidade prática para viver bem diante de Deus.', note: 'No grego, sophia (σοφία).' },
  { keys: ['ouvir', 'ouça', 'ouca', 'escuta', 'escutai', 'ouvi'], term: 'שָׁמַע', lang: 'Hebraico (AT)', translit: 'shāmaʿ', meaning: 'Ouvir com atenção e obedecer.', note: 'Em Deuteronômio 6:4 (Shemá), ouvir inclui agir conforme o que foi ouvido.' },
  { keys: ['abba'], term: 'אַבָּא', lang: 'Aramaico', translit: 'abbā', meaning: 'Pai, em tom íntimo e afetuoso.', note: 'Usada por Jesus (Marcos 14:36) e citada por Paulo (Romanos 8:15; Gálatas 4:6).' },
  { keys: ['maranata', 'maranatha'], term: 'מָרָנָא תָּא', lang: 'Aramaico', translit: 'marānā thā', meaning: '"Senhor, vem" (ou "nosso Senhor chegou").', note: 'Aparece em 1Coríntios 16:22. A leitura depende da divisão das palavras, e ambas são aceitas.' },
  { keys: ['talita', 'talitha'], term: 'טְלִיתָא קוּמִי', lang: 'Aramaico', translit: 'ṭəlîṯā qûmî', meaning: '"Menina, levanta-te" (Marcos 5:41).', note: 'Palavras que Jesus dirigiu à filha de Jairo.' },
  { keys: ['efatá', 'efata', 'ephphatha'], term: 'ἐφφαθά', lang: 'Aramaico (transliterado no grego)', translit: 'ephphatha', meaning: '"Abre-te" (Marcos 7:34).', note: 'Palavra que Jesus disse ao surdo-mudo.' },
  { keys: ['aleluia', 'aleluya'], term: 'הַלְלוּיָהּ', lang: 'Hebraico (AT)', translit: 'halĕlûyāh', meaning: '"Louvai a Iah" (forma abreviada do nome de Deus).', note: 'Muito usada nos Salmos, como no Salmo 150.' },
  { keys: ['amém', 'amem'], term: 'אָמֵן', lang: 'Hebraico (AT)', translit: 'ʾāmēn', meaning: 'Firme, verdadeiro, assim seja.', note: 'Confirmação e concordância com o que foi dito.' },
  { keys: ['hosana', 'hosanna'], term: 'הוֹשִׁיעָה נָּא', lang: 'Hebraico (AT)', translit: 'hôšîʿâ nāʾ', meaning: '"Salva, peço" (Salmo 118:25).', note: 'Virou expressão de louvor e aclamação.' },
  { keys: ['cristo', 'messias', 'ungido'], term: 'Χριστός · מָשִׁיחַ', lang: 'Grego e hebraico', translit: 'Christos · māšîaḥ', meaning: 'Ungido.', note: 'Ungir era separar alguém para uma função: rei, sacerdote ou profeta.' },
  { keys: ['consolador', 'paráclito', 'paraclito'], term: 'παράκλητος', lang: 'Grego (NT)', translit: 'paraklētos', meaning: 'Aquele chamado ao lado para ajudar, defender ou consolar.', note: 'Usado para o Espírito Santo em João 14:16.' },
  { keys: ['lei'], term: 'תּוֹרָה', lang: 'Hebraico (AT)', translit: 'tôrāh', meaning: 'Instrução, ensino e orientação.', note: 'Mais que um código: é o caminho que Deus ensina ao povo.' },
];
