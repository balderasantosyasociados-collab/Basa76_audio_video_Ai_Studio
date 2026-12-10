import {
  AiSongBlueprint,
  BasaEstrenoPatternPreset,
  BasaEstrenoProject,
  BasaEstrenoScene,
  CreativeProduction,
  ProductionCharacter,
  ProductionScene,
} from '../types/radio';
import { CreativeProductionDraft } from './featuredStoryMovie';

export const BASA_ESTRENO_FOLDERS = [
  '01_GUION',
  '02_PROMPTS',
  '03_STORYBOARD',
  '04_AUDIO',
  '05_VIDEO',
  '06_EXPORT',
] as const;

export interface RealCastMediaPreset {
  id: string;
  name: string;
  role: string;
  url: string;
  cartoonTone: string;
  description: string;
}

export const REAL_CAST_PRESETS: RealCastMediaPreset[] = [
  {
    id: 'pedro_adulto',
    name: 'Pedro Aníbal Baldera',
    role: 'Protagonista · Auditor, Orador y Fundador',
    url: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
    cartoonTone: '#2563EB',
    description:
      'De cargar ladrillos a los 12 años en Matuán a convertirse en auditor financiero, capacitador CICACEP y fundador de Speakers 2020.',
  },
  {
    id: 'wilfrida',
    name: 'Wilfrida D. Santos del Orbe',
    role: 'Esposa y Pilar del Hogar Baldera Santos',
    url: '/assets/aistudio/wilfrida_portrait.jpg',
    cartoonTone: '#EC4899',
    description:
      'Compañera de vida, fortaleza serena y ejemplo de unidad familiar que acompaña cada etapa del crecimiento profesional y humano.',
  },
  {
    id: 'jhonelfri',
    name: 'Jhonelfri Aníbal Baldera Santos',
    role: 'Hijo · Nueva Generación Baldera',
    url: '/assets/aistudio/jhonelfri_portrait.jpg',
    cartoonTone: '#10B981',
    description:
      'Representa la herencia viva del esfuerzo, el estudio disciplinado y el futuro de la familia Baldera Santos.',
  },
  {
    id: 'wilfrianny',
    name: 'Wilfrianny María Baldera Santos',
    role: 'Hija · Alegría y Legado Familiar',
    url: '/assets/aistudio/1.4.5_foto_Wilfrianny_Maria_Baldera_Santos_dc383822.jpeg',
    cartoonTone: '#F59E0B',
    description:
      'Luz del hogar y símbolo de la generación que crece con educación, valores cristianos y propósito.',
  },
  {
    id: 'mayor',
    name: 'Mayor',
    role: 'Referente del Trabajo en Obra',
    url: '/assets/aistudio/MAyor_83967c62.jpeg',
    cartoonTone: '#D97706',
    description:
      'Rostro de la labor física incansable que contrasta con las noches de estudio de Pedro bajo la bombilla.',
  },
  {
    id: 'pedro_infancia_tia_julia',
    name: 'Infancia y Tía Julia',
    role: 'Raíces Familiares de Juventud',
    url: '/assets/aistudio/hijo_de_tia_julias_f49fbdec.jpeg',
    cartoonTone: '#8B5CF6',
    description:
      'Escena histórica de infancia compartida junto a la familia de Tía Julia y primos en República Dominicana.',
  },
  {
    id: 'familia_baldera_rd',
    name: 'Familia Baldera RD',
    role: 'Gran Hermandad y Linaje Baldera',
    url: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
    cartoonTone: '#E11D48',
    description:
      'Encuentro completo de la Familia Baldera bajo el estandarte de hermandad, valores y raíces dominicanas.',
  },
  {
    id: 'hogar_baldera_santos',
    name: 'Hogar Baldera Santos',
    role: 'Retrato Familiar Completo',
    url: '/assets/aistudio/pb_0ec79d47.jpeg',
    cartoonTone: '#06B6D4',
    description:
      'Pedro, Wilfrida y sus tres hijos unidos en el hogar, fruto de años de fe, trabajo y superación.',
  },
  {
    id: 'pimentel_tren',
    name: 'Pimentel Histórico y El Tren',
    role: 'Escenario de Origen · Pimentel, RD',
    url: '/assets/aistudio/15-pimenteltren_66e6990b.jpg',
    cartoonTone: '#B45309',
    description:
      'El histórico ferrocarril y las calles de Pimentel donde nacieron los sueños y el carácter trabajador de la familia.',
  },
];

export const BASA_ESTRENO_PATTERNS: BasaEstrenoPatternPreset[] = [
  {
    id: 'patron_historia_familiar_real',
    name: 'Patrón Historia Real Completa · Fotos y Reparto Real (5K)',
    format: 'series',
    genre: 'Serie Biográfica / Historia Real Familiar 5K',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'Disney & Columbia Pictures prestige realism, real family archival portraits blended with 65mm anamorphic golden hour cinematography, rich film grain',
    soundtrackStyle:
      'Orquesta sinfónica cálida, piano emotivo, cuerdas cinematográficas ascendentes y percusión orgánica caribeña',
    defaultSceneCount: 10,
    continuityRule:
      'Lock real family facial identity from uploaded portraits across childhood, adulthood, Pimentel, Matuán and Speakers 2020.',
    negativePrompt:
      'Distorted faces, inconsistent identity, watermark, blurry low-res frames, plastic textures.',
    description:
      'Estructura crónica de 10 capítulos con fotos reales del reparto, voz natural en español y duración completa lista para descargar.',
  },
  {
    id: 'patron_munequito_serie',
    name: 'Patrón Muñequito Animado 2D · Guía Modelo Disney/Pixar (5K)',
    format: 'series',
    genre: 'Serie Animada 2D / Muñequito Educativo & Familiar',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'Vibrant 2D illustrated animation style like classic Disney & Pixar storybook, expressive animated characters, dynamic clouds, sunlit Dominican townscape, real cameo medallions',
    soundtrackStyle:
      'Música alegre de aventura animada, piano juguetón, marimba tropical, cuerdas cálidas y trompetas triunfales',
    defaultSceneCount: 6,
    continuityRule:
      'Keep cartoon character outfits, color accents, animated props (train, bricks, golden pencil, microphone) consistent across every episode.',
    negativePrompt:
      'Dark gloomy clutter, unreadable speech bubbles, static frames, harsh flicker.',
    description:
      'Guía animada interactiva ("muñequito") para probar y producir cualquier historia, canción o serie educativa con personajes reales.',
  },
  {
    id: 'patron_lapiz_de_cal',
    name: 'Patrón Maestro · El Lápiz de Cal (Drama Real 5K)',
    format: 'movie',
    genre: 'Drama Biográfico / Inspiracional',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'Cinematic realism, natural skin texture, dramatic lighting, emotional storytelling, film color grading',
    soundtrackStyle:
      'Orquesta cinematográfica orgánica, violonchelos, violines, percusión cálida y piano épico esperanzador',
    defaultSceneCount: 5,
    continuityRule: 'Maintain consistent characters, wardrobe, facial features, age and visual identity.',
    negativePrompt:
      'Distorted hands, inconsistent faces, unrealistic anatomy, artificial expressions, unwanted text and watermarks.',
    description:
      'Estructura de 5 actos progresivos (Impacto -> Esperanza -> Sacrificio -> Transformación -> Legado) lista para cine biográfico 5K.',
  },
  {
    id: 'patron_serie_impacto',
    name: 'Patrón Serie Original 5K (Episodios Conectados)',
    format: 'series',
    genre: 'Serie Drama / Emprendimiento & Propósito',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'High-end streaming drama, anamorphic 65mm lens, shallow depth of field, rich film grain, golden hour & night neon contrast',
    soundtrackStyle:
      'Score híbrido moderno con sintetizadores analógicos, cuerdas cinematográficas y pulso rítmico inspiracional',
    defaultSceneCount: 6,
    continuityRule: 'Preserve recurring cast likeness, signature props, color palette and cliffhanger arc across episodes.',
    negativePrompt:
      'Morphed anatomy, flickering lighting, inconsistent wardrobe, plastic skin, subtitles or watermarks.',
    description:
      'Plantilla episódica de 6 capítulos con arcos narrativos en escalada, ganchos finales y prompts 5K por episodio.',
  },
  {
    id: 'patron_accion_thriller',
    name: 'Patrón Thriller & Acción Anamórfica 5K',
    format: 'movie',
    genre: 'Thriller / Acción Cinematográfica',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'IMAX action cinematography, high-contrast chiaroscuro, dynamic tracking shots, rain reflections, gritty realism',
    soundtrackStyle:
      'Percusión épica profunda, bajos subgraves, metales intensos y tensiones orquestales de ritmo rápido',
    defaultSceneCount: 6,
    continuityRule: 'Lock protagonist facial structure, lighting direction, vehicle/prop continuity and dynamic motion clarity.',
    negativePrompt:
      'Blurry faces, extra limbs, warped props, cartoon shading, glitches and watermarks.',
    description:
      'Diseñado para ritmo trepidante con cámara en movimiento, tensión dramática y diseño sonoro de alto impacto.',
  },
  {
    id: 'patron_epico_historico',
    name: 'Patrón Épico Histórico o Mitológico 5K',
    format: 'series',
    genre: 'Épico Histórico / Leyenda Universal',
    resolution: '5120x2880',
    aspectRatio: '16:9',
    visualStyle:
      'Sweeping panoramic cinematography, period-authentic textures, volumetric sunbeams, natural torch & golden hour lighting',
    soundtrackStyle:
      'Coros épicos, cuerdas graves monumentales, tambores tribales orgánicos y arpa cinematográfica',
    defaultSceneCount: 6,
    continuityRule: 'Maintain historical/mythic wardrobe accuracy, architectural scale and consistent character aging.',
    negativePrompt:
      'Modern anachronisms, distorted armor/props, plastic textures, unnatural eyes, text overlays.',
    description:
      'Ideal para epopeyas culturales, mitos ancestrales y crónicas históricas con gran escala visual.',
  },
];

export const EL_LAPIZ_DE_CAL_PROJECT: BasaEstrenoProject = {
  id: 'basa_estreno_el_lapiz_de_cal',
  title: 'EL LAPIZ DE CAL',
  format: 'movie',
  visualMode: 'cinema',
  genre: 'Drama Biografico / Inspiracional',
  resolution: '5120x2880',
  aspect_ratio: '16:9',
  language: 'Espanol dominicano',
  visual_style:
    'Cinematic realism, Dominican Republic, natural skin texture, dramatic lighting, emotional storytelling, film color grading',
  soundtrack:
    'Orquesta cinematografica dominicana, percusion organica, violonchelos, violines y piano epico esperanzador.',
  logline:
    'De cargar ladrillos bajo el sol del cementerio de Matuan a transformar su historia en conferencias, auditoría y legado a través de la Fundación Hermandad Los Baldera.',
  synopsis:
    'Basada en el proyecto modelo EL LAPIZ DE CAL: Pedro comienza a los 12 años cargando ladrillos bajo el intenso sol dominicano en la construcción de bóvedas. Guiado por la voz y el amor de María de Jesús (Masú), descubre que el lápiz pesa más que el pico. Tras noches de estudio y disciplina intelectual, el esfuerzo se transforma en realización profesional en auditoría financiera y en un legado vivo para la juventud en la Fundación Hermandad Los Baldera.',
  lyrics: `[Intro]
Polvo de cal en las manos bajo el sol de Matuán
Doce años cargando sueños que jamás se rendirán

[Verso 1]
En la cocina de Masú una bombilla alumbró
Tus manos son para estudiar, su voz me levantó
Mientras el pico golpeaba yo encendía la razón
El lápiz pesa mucho más que cualquier construcción

[Coro]
El lápiz de cal traza un nuevo porvenir
De los bloques al estrado aprendiendo a construir
El destino es decisión, hoy se escribe la verdad
De la piedra al horizonte en total libertad

[Puente]
Hoy los números respiran, las conferencias dan luz
Hermandad Los Baldera lleva el fruto de la fe y virtud

[Outro]
El destino es decisión, mira el cielo amanecer
Lo que empezó entre ladrillos hoy enseña a florecer.`,
  bpm: 88,
  drumStyle: 'pop',
  chordProgression: [
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [60, 64, 67, 72],
    [55, 59, 62, 67],
  ],
  bassNotes: [45, 45, 41, 41, 48, 48, 43, 43],
  melodyNotes: [69, 72, 76, 74, 72, 69, 67, 69, 72, 76, 79, 77, 76, 74, 72, 69],
  characters: [
    {
      name: 'Pedro Aníbal Baldera (12 años y Adulto)',
      role: 'Protagonista · De Constructor en Matuán a Auditor y Conferencista',
      description:
        'Niño dominicano incansable que pasa de cargar ladrillos bajo el sol a dominar la auditoría financiera y guiar jóvenes.',
      avatarUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      cartoonTone: '#2563EB',
    },
    {
      name: 'María de Jesús (Masú) y Tía Julia',
      role: 'Madre / Guía Espiritual y Moral',
      description:
        'Cuida las manos lastimadas de Pedro bajo la luz cálida de la cocina y siembra la convicción de estudiar.',
      avatarUrl: '/assets/aistudio/hijo_de_tia_julias_f49fbdec.jpeg',
      cartoonTone: '#EC4899',
    },
    {
      name: 'Mayor',
      role: 'Símbolo del Trabajo Físico en Construcción',
      description:
        'Su jornada en obra contrasta en montaje paralelo con la disciplina nocturna de estudio de Pedro.',
      avatarUrl: '/assets/aistudio/MAyor_83967c62.jpeg',
      cartoonTone: '#D97706',
    },
    {
      name: 'Familia & Fundación Hermandad Los Baldera',
      role: 'Generación Heredera del Legado',
      description:
        'Familia Baldera y juventud receptiva que recibe la historia de transformación como impulso para su futuro.',
      avatarUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      cartoonTone: '#10B981',
    },
  ],
  scenes: [
    {
      number: 1,
      title: 'El peso del ladrillo',
      setting: 'Cementerio de Matuan - Dia',
      description:
        'Pedro, 12 anos, carga ladrillos bajo el intenso sol dominicano. Trabaja en la construccion de bovedas. El polvo, el sudor y el silencio representan el peso de su realidad.',
      narrationText:
        'Capítulo uno: El peso del ladrillo. Bajo el sol firme de Matuán, con apenas doce años, Pedro cargaba bloques pensando que sus manos estaban hechas para construir muros, sin imaginar que construiría destinos.',
      emotion: 'Impacto y conflicto',
      camera: 'Wide shot, close-up, slow dolly',
      lighting: 'Hard tropical sunlight',
      sound: 'Cincel, viento y ambiente natural',
      durationLabel: '03:20',
      durationSec: 16,
      imageUrl: '/assets/aistudio/15-pimenteltren_66e6990b.jpg',
      visualMode: 'cinema',
      accentColor: '#F59E0B',
    },
    {
      number: 2,
      title: 'La voz de Masu',
      setting: 'Cocina de Masu - Noche',
      description:
        'Maria de Jesus cuida las manos lastimadas de Pedro. Una bombilla calida ilumina la escena. Le recuerda que su mente esta destinada a estudiar.',
      narrationText:
        'Capítulo dos: La voz de Masú. En la quietud de la cocina nocturna, bajo una bombilla tibia, una voz maternal curó sus manos heridas y sembró una certeza eterna: tu mente nació para estudiar.',
      emotion: 'Amor y esperanza',
      camera: 'Intimate close-up, slow movement',
      lighting: 'Warm tungsten lighting',
      sound: 'Ambiente domestico y piano suave',
      durationLabel: '06:45',
      durationSec: 16,
      imageUrl: '/assets/aistudio/hijo_de_tia_julias_f49fbdec.jpeg',
      visualMode: 'cinema',
      accentColor: '#E11D48',
    },
    {
      number: 3,
      title: 'El lapiz pesa mas que el pico',
      setting: 'Habitacion de Pedro - Madrugada',
      description:
        'Pedro estudia con un lapiz mientras se alternan imagenes de Mayor trabajando en construccion. El esfuerzo fisico contrasta con la disciplina intelectual.',
      narrationText:
        'Capítulo tres: El lápiz pesa más que el pico. Mientras Mayor seguía la faena dura de la mezcla, Pedro vencía el sueño frente al cuaderno, descubriendo que un trazo firme mueve más montañas que cualquier pico y pala.',
      emotion: 'Sacrificio y determinacion',
      camera: 'Cross cutting, macro close-ups',
      lighting: 'Low key cinematic lighting',
      sound: 'Percusion organica y cuerdas',
      durationLabel: '10:15',
      durationSec: 17,
      imageUrl: '/assets/aistudio/MAyor_83967c62.jpeg',
      visualMode: 'cinema',
      accentColor: '#6366F1',
    },
    {
      number: 4,
      title: 'La transformacion',
      setting: 'Oficina de Auditoria - Presente',
      description:
        'Pedro adulto analiza documentos financieros y dirige una conferencia. Sus manos ahora sostienen un boligrafo. La transicion conecta el ladrillo con el conocimiento.',
      narrationText:
        'Capítulo cuatro: La transformación. Aquellas manos curtidas en cal hoy sostienen el bolígrafo del auditor profesional y el micrófono del conferencista, demostrando que los números también cuentan historias de redención.',
      emotion: 'Realizacion y autoridad',
      camera: 'Tracking shot, close-up, wide shot',
      lighting: 'Modern cinematic office lighting',
      sound: 'Cuerdas ascendentes y piano',
      durationLabel: '14:30',
      durationSec: 17,
      imageUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      visualMode: 'cinema',
      accentColor: '#3B82F6',
    },
    {
      number: 5,
      title: 'El destino es decision',
      setting: 'Fundacion Hermandad Los Baldera',
      description:
        'Pedro comparte su experiencia con jovenes. Se arremanga la camisa y mira hacia un horizonte abierto. La historia se transforma en legado.',
      narrationText:
        'Capítulo cinco: El destino es decisión. Frente a toda la Familia Baldera y la juventud que sueña en grande, Pedro deja el sello de su vida: el destino no se hereda, se escribe hoy con lo que tienes en la mano.',
      emotion: 'Inspiracion y trascendencia',
      camera: 'Medium shot, crane up, wide ending',
      lighting: 'Golden hour',
      sound: 'Piano epico y orquesta completa',
      durationLabel: '18:00',
      durationSec: 18,
      imageUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      visualMode: 'cinema',
      accentColor: '#10B981',
    },
  ],
  patternId: 'patron_lapiz_de_cal',
  created: new Date().toISOString(),
};

export const HISTORIA_COMPLETA_BALDERA_PROJECT: BasaEstrenoProject = {
  id: 'basa_historia_completa_los_baldera',
  title: 'HISTORIA COMPLETA DE LOS BALDERA · DEL LADRILLO A LA VOZ',
  format: 'series',
  visualMode: 'cinema',
  genre: 'Serie Biográfica Real 5K · Reparto Real Familiar',
  resolution: '5120x2880',
  aspect_ratio: '16:9',
  language: 'Español dominicano',
  visual_style:
    'Columbia Pictures & Netflix Original prestige cinematography blending authentic family photography of Pimentel, Los Baldera RD, Pedro, Wilfrida, Jhonelfri, Wilfrianny and Mayor into anamorphic 5K sequences.',
  soundtrack:
    'Suite sinfónica dominicana: piano inspirador, violonchelos nobles, tambora y güira sutiles, cuerdas de superación épica.',
  logline:
    'La historia real completa de Pedro Aníbal Baldera y su familia: desde el tren de Pimentel y los ladrillos de Matuán hasta la auditoría, Wilfrida, Jhonelfri, Wilfrianny, CICACEP México y Speakers 2020.',
  synopsis:
    'Obra maestra en diez capítulos reales que narra el camino íntegro de Pedro Aníbal Baldera y el linaje Baldera Santos. Comienza en los rieles históricos de Pimentel y las reuniones llenas de respeto de la Familia Baldera, revive la infancia junto a Tía Julia y la dura faena a los 12 años en el Cementerio de Matuán junto a Mayor.\n\nGuiado por la fe y los consejos de Masú en la madrugada, Pedro cambia la pala por el lápiz, forma un hogar sólido junto a su esposa Wilfrida D. Santos del Orbe y sus hijos Jhonelfri Aníbal y Wilfrianny María, y aprende en años de auditoría que los números cuentan historias.\n\nEn el silencio de la pandemia 2020, su vocación da un salto internacional: se entrena como orador en la Escuela de Tania Báez, funda Asistente de Contabilidad Virtual, se certifica en CICACEP México junto a la Dra. Anayd Urbán y enciende la comunidad Speakers 2020 y la Fundación Hermandad Los Baldera.',
  lyrics: `[Intro]
Desde el tren de Pimentel hasta el cielo brillar
La Familia Baldera aprendió a no parar
Con Wilfrida a mi lado, mis hijos y mi fe
Lo que un niño soñó hoy se mira de pie

[Verso 1]
A los doce en Matuán el sudor me enseñó
Que el ladrillo era duro pero firme soy yo
Masú con su consejo en la noche me habló
Y el lápiz de cal mi destino escribió

[Coro]
Somos Los Baldera, historia y verdad
Del bloque a la cátedra en total libertad
Wilfrida, Jhonelfri, Wilfrianny y hogar
De Pimentel al mundo aprendiendo a enseñar

[Puente]
Mil números hablaban en silencio aquel año
Tania Báez y México abrieron el peldaño
Speakers veinte veinte levantó su canción
El destino se escribe con fe y decisión`,
  bpm: 92,
  drumStyle: 'pop',
  chordProgression: [
    [57, 60, 64, 69],
    [53, 57, 60, 65],
    [60, 64, 67, 72],
    [55, 59, 62, 67],
  ],
  bassNotes: [45, 45, 41, 41, 48, 48, 43, 43],
  melodyNotes: [69, 72, 76, 74, 72, 69, 67, 69, 72, 76, 79, 77, 76, 74, 72, 69],
  characters: REAL_CAST_PRESETS.map((c) => ({
    name: c.name,
    role: c.role,
    description: c.description,
    avatarUrl: c.url,
    cartoonTone: c.cartoonTone,
  })),
  scenes: [
    {
      number: 1,
      title: 'Cap. 1 · Raíces en Pimentel y El Tren',
      setting: 'Pimentel, República Dominicana · Época Histórica',
      description:
        'Locomotora antigua y calles apacibles de Pimentel al alba. El sonido de las vías férreas marca el origen de un linaje honesto que avanza con determinación.',
      narrationText:
        'Capítulo uno: Raíces en Pimentel. Antes de los grandes escenarios, nuestra historia nació entre calles tranquilas y el sonido firme del tren de Pimentel, donde cada jornada comenzaba con dignidad y esperanza.',
      emotion: 'Origen y arraigo',
      camera: 'Wide historical dolly 5K over railway panorama',
      lighting: 'Sepia golden morning nostalgia',
      sound: 'Silbato lejano de tren, brisa y piano acústico',
      durationLabel: '03:00',
      durationSec: 16,
      imageUrl: '/assets/aistudio/15-pimenteltren_66e6990b.jpg',
      visualMode: 'cinema',
      accentColor: '#D97706',
    },
    {
      number: 2,
      title: 'Cap. 2 · Familia Baldera y La Infancia con Tía Julia',
      setting: 'Casa Familiar · Infancia',
      description:
        'Retratos reales de infancia compartida junto a la familia de Tía Julia y primos. Risas humildes, respeto por los mayores y valores sembrados desde la niñez.',
      narrationText:
        'Capítulo dos: Infancia y familia. Entre primos, tíos y el abrazo protector de Tía Julia, aprendimos que la verdadera riqueza no estaba en los bolsillos, sino en la unión inquebrantable de la Familia Baldera.',
      emotion: 'Ternura y pertenencia',
      camera: 'Slow Ken Burns push-in sobre retrato histórico',
      lighting: 'Warm sunlit courtyard',
      sound: 'Guitarra acústica cálida y risas suaves',
      durationLabel: '06:00',
      durationSec: 16,
      imageUrl: '/assets/aistudio/hijo_de_tia_julias_f49fbdec.jpeg',
      visualMode: 'cinema',
      accentColor: '#8B5CF6',
    },
    {
      number: 3,
      title: 'Cap. 3 · Doce Años en Matuán: El Peso del Ladrillo',
      setting: 'Cementerio de Matuán · Mediodía',
      description:
        'Pedro a los 12 años cargando bloques y mezcla bajo el sol ardiente. Junto a Mayor en la obra, cada ladrillo forja un carácter indomable.',
      narrationText:
        'Capítulo tres: El peso del ladrillo. A los doce años en Matuán, el sol calaba fuerte y la cal quemaba las manos. Junto a Mayor en la construcción, cada bloque cargado fortalecía el espíritu de quien se negaba a rendirse.',
      emotion: 'Resiliencia y sacrificio',
      camera: 'Low-angle hero framing 65mm',
      lighting: 'High-contrast tropical sun',
      sound: 'Cuchara de albañil, arena y cuerdas graves',
      durationLabel: '09:30',
      durationSec: 16,
      imageUrl: '/assets/aistudio/MAyor_83967c62.jpeg',
      visualMode: 'cinema',
      accentColor: '#F59E0B',
    },
    {
      number: 4,
      title: 'Cap. 4 · La Voz de Masú y El Lápiz de Cal',
      setting: 'Cocina y Cuarto de Estudio · Madrugada',
      description:
        'Bajo una bombilla cálida, Masú limpia el polvo de las manos de Pedro y le recuerda su llamado al estudio. El lápiz reemplaza al pico y la pala.',
      narrationText:
        'Capítulo cuatro: La voz de Masú. En la madrugada silenciosa, Masú sostuvo sus manos cansadas y dijo las palabras que cambiarían generaciones: tu destino no es quedarte en la piedra, toma el lápiz y escribe tu futuro.',
      emotion: 'Amor maternal y despertar',
      camera: 'Intimate close-up, warm tungsten glow',
      lighting: 'Amber lamp chiaroscuro',
      sound: 'Piano solista emotivo',
      durationLabel: '13:00',
      durationSec: 16,
      imageUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      visualMode: 'cinema',
      accentColor: '#E11D48',
    },
    {
      number: 5,
      title: 'Cap. 5 · Wilfrida D. Santos: Amor y Columna del Hogar',
      setting: 'Hogar Baldera Santos · Nueva Etapa',
      description:
        'Pedro forma un hogar sólido junto a Wilfrida D. Santos del Orbe. Su elegancia, apoyo incondicional y visión compartida multiplican cada logro.',
      narrationText:
        'Capítulo cinco: Wilfrida, pilar de luz. Al lado de Wilfrida D. Santos del Orbe, el esfuerzo se convirtió en hogar firme. Su fe serena y su respaldo fueron el motor silencioso detrás de cada proyecto conquistado.',
      emotion: 'Amor y estabilidad',
      camera: 'Classic Hollywood soft key portrait tracking',
      lighting: 'Soft pearl daylight',
      sound: 'Violines líricos y arpa suave',
      durationLabel: '16:30',
      durationSec: 16,
      imageUrl: '/assets/aistudio/wilfrida_portrait.jpg',
      visualMode: 'cinema',
      accentColor: '#EC4899',
    },
    {
      number: 6,
      title: 'Cap. 6 · Jhonelfri y Wilfrianny: El Legado Familiar',
      setting: 'Sala Familiar Baldera Santos',
      description:
        'Los rostros jóvenes de Jhonelfri Aníbal y Wilfrianny María junto a sus padres muestran el fruto vivo de sembrar libros donde antes hubo polvo y carencia.',
      narrationText:
        'Capítulo seis: La cosecha viva. En las sonrisas de Jhonelfri Aníbal, Wilfrianny María y toda nuestra casa, se comprueba la promesa: sembramos bloques en la tierra, pero cosechamos educación y orgullo en la familia.',
      emotion: 'Orgullo familiar y futuro',
      camera: 'Medium portrait sequence 5K',
      lighting: 'Warm indoor festive light',
      sound: 'Flauta, piano y armonías cálidas',
      durationLabel: '20:00',
      durationSec: 17,
      imageUrl: '/assets/aistudio/pb_0ec79d47.jpeg',
      visualMode: 'cinema',
      accentColor: '#06B6D4',
    },
    {
      number: 7,
      title: 'Cap. 7 · Jhonelfri y Wilfrianny en Primera Persona',
      setting: 'Estudio y Horizonte Juvenil',
      description:
        'Dos perspectivas juveniles que toman la antorcha Baldera Santos hacia la universidad, la tecnología y el liderazgo comunitario.',
      narrationText:
        'Capítulo siete: Nueva generación en marcha. Jhonelfri y Wilfrianny representan el puente entre las raíces de Pimentel y un mundo digital sin fronteras, honrando cada sacrificio de sus padres con excelencia.',
      emotion: 'Juventud y proyección',
      camera: 'Dual portrait showcase 5K',
      lighting: 'Crisp modern daylight',
      sound: 'Pulso moderno pop orquestal',
      durationLabel: '23:30',
      durationSec: 16,
      imageUrl: '/assets/aistudio/1.4.5_foto_Wilfrianny_Maria_Baldera_Santos_dc383822.jpeg',
      visualMode: 'cinema',
      accentColor: '#10B981',
    },
    {
      number: 8,
      title: 'Cap. 8 · Auditoría y Silencio de la Pandemia 2020',
      setting: 'Oficina de Auditoría · Año 2020',
      description:
        'Entre balances contables y calles vacías de 2020, Pedro descubre que los números cuentan historias reales y enciende su micrófono por primera vez.',
      narrationText:
        'Capítulo ocho: El silencio de dos mil veinte. Años auditando proyectos enseñaron que cada cifra es una vida. Cuando el mundo calló en dos mil veinte, nació el curso Asistente de Contabilidad Virtual para abrir puertas desde casa.',
      emotion: 'Propósito y revelación',
      camera: 'Anamorphic office dolly into microphone',
      lighting: 'Cool cobalt blue & warm desk lamp',
      sound: 'Sintetizador atmosférico y piano rítmico',
      durationLabel: '27:00',
      durationSec: 16,
      imageUrl: '/assets/aistudio/jhonelfri_portrait.jpg',
      visualMode: 'cinema',
      accentColor: '#3B82F6',
    },
    {
      number: 9,
      title: 'Cap. 9 · Escuela de Tania Báez y CICACEP México',
      setting: 'Escenario Virtual Internacional · RD & México',
      description:
        'Formación como orador de impacto en la Escuela de Tania Báez y certificación oficial junto a la Dra. Anayd Urbán de CICACEP desde México.',
      narrationText:
        'Capítulo nueve: De los papeles a las personas. En la Escuela de Tania Báez encontró la fuerza de la palabra, y junto a la doctora Anayd Urbán y CICACEP en México selló su certificación internacional como capacitador.',
      emotion: 'Maestría y alcance global',
      camera: 'Split-stage international broadcast 5K',
      lighting: 'Studio key light & gold rim',
      sound: 'Metales suaves y percusión épica',
      durationLabel: '30:30',
      durationSec: 16,
      imageUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      visualMode: 'cinema',
      accentColor: '#6366F1',
    },
    {
      number: 10,
      title: 'Cap. 10 · Familia Baldera, Speakers 2020 y El Legado',
      setting: 'Encuentro Familia Baldera RD & Fundación Hermandad',
      description:
        'Gran reunión familiar bajo el estandarte Bienvenid@s Familia Baldera y escenario lleno de Speakers 2020. El destino no se hereda: se escribe.',
      narrationText:
        'Capítulo diez: El destino se escribe hoy. Rodeado de toda la Familia Baldera y de nuestra comunidad Speakers dos mil veinte, la historia cierra con una verdad imborrable: el destino no se hereda, se escribe cada día con lo que tienes en la mano.',
      emotion: 'Triunfo y legado eterno',
      camera: 'Grand crane up over full family gathering 5K',
      lighting: 'Golden hour triumph',
      sound: 'Orquesta sinfónica completa y clímax coral',
      durationLabel: '35:00',
      durationSec: 19,
      imageUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      visualMode: 'cinema',
      accentColor: '#10B981',
    },
  ],
  patternId: 'patron_historia_familiar_real',
  created: new Date().toISOString(),
};

export const SERIE_MUNEQUITO_GUIA_PROJECT: BasaEstrenoProject = {
  id: 'basa_guia_munequito_baldera',
  title: 'EL LÁPIZ MÁGICO · SERIE MUÑEQUITO GUÍA 2D',
  format: 'series',
  visualMode: 'cartoon',
  genre: 'Serie Animada 2D / Muñequito de Pruebas & Guía Creativa',
  resolution: '5120x2880',
  aspect_ratio: '16:9',
  language: 'Español dominicano',
  visual_style:
    'Vibrant 2D animated cartoon series style like Disney storybook with bright skies, animated train, glowing pencil, comic speech bubbles and real family cameo portraits.',
  soundtrack:
    'Aventura alegre animada con marimba caribeña, piano juguetón, guitarra luminosa y trompetas Disney de triunfo.',
  logline:
    'Serie animada modelo ("muñequito") para probar personajes reales, escenas dinámicas, voz natural y canciones como guía para todas tus futuras películas, series y videos.',
  synopsis:
    'Modelo interactivo en formato Muñequito Animado 2D diseñado para validar historias y canciones antes o durante su producción cinematográfica. Presenta a Pedrito y sus amigos animados viajando desde el Tren de Pimentel hasta el taller del Lápiz Mágico y el gran escenario de Speakers 2020, integrando los rostros reales de la Familia Baldera como guías especiales de cada episodio.',
  lyrics: `[Intro]
Chucu-chú suena el tren de Pimentel hoy
Un lápiz dorado pinta adónde voy

[Coro]
Dibuja tus sueños con alegría y fe
Con familia y amigos todo lo veré
Muñequito vivo de BASA Estreno va
Llevando canciones a toda la ciudad`,
  bpm: 108,
  drumStyle: 'pop',
  chordProgression: [
    [60, 64, 67, 72],
    [55, 59, 62, 67],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
  ],
  bassNotes: [48, 48, 43, 43, 45, 45, 41, 41],
  melodyNotes: [72, 76, 79, 76, 74, 72, 71, 72, 76, 79, 81, 79, 76, 74, 72, 72],
  characters: [
    REAL_CAST_PRESETS[0],
    REAL_CAST_PRESETS[1],
    REAL_CAST_PRESETS[2],
    REAL_CAST_PRESETS[3],
    REAL_CAST_PRESETS[4],
  ].map((c) => ({
    name: c.name,
    role: c.role,
    description: c.description,
    avatarUrl: c.url,
    cartoonTone: c.cartoonTone,
  })),
  scenes: [
    {
      number: 1,
      title: 'Ep. 1 · El Tren Alegre de Pimentel',
      setting: 'Estación Animada de Pimentel · Día Soleado',
      description:
        'El tren animado avanza entre nubes esponjosas y palmeras verdes mientras Pedrito guarda un lápiz brillante en su mochila escolar.',
      narrationText:
        'Episodio uno: El tren alegre de Pimentel. Bienvenidos al muñequito guía de BASA Estreno. Hoy Pedrito aborda el tren de los sueños con una libreta y un lápiz que ilumina todo lo que imagina.',
      emotion: 'Aventura y alegría',
      camera: '2D cartoon pan right following animated train',
      lighting: 'Bright sky cel-shaded sunbeams',
      sound: 'Tren juguetón y marimba alegre',
      durationLabel: '02:30',
      durationSec: 15,
      imageUrl: '/assets/aistudio/15-pimenteltren_66e6990b.jpg',
      visualMode: 'cartoon',
      accentColor: '#F59E0B',
    },
    {
      number: 2,
      title: 'Ep. 2 · El Desafío de los Bloques Gigantes',
      setting: 'Patio de Construcción · Tarde Dorada',
      description:
        'Junto a Mayor animado, Pedrito apila ladrillos mágicos que muestran letras y números cada vez que trabaja en equipo con constancia.',
      narrationText:
        'Episodio dos: El desafío de los bloques. Mayor enseña que cada bloque bien puesto fortalece el corazón, pero aprender cada día hace que los muros se conviertan en puentes.',
      emotion: 'Esfuerzo y compañerismo',
      camera: '2D side-scroller bounce framing',
      lighting: 'Golden cartoon afternoon',
      sound: 'Xilófono rítmico y percusión suave',
      durationLabel: '05:00',
      durationSec: 15,
      imageUrl: '/assets/aistudio/MAyor_83967c62.jpeg',
      visualMode: 'cartoon',
      accentColor: '#D97706',
    },
    {
      number: 3,
      title: 'Ep. 3 · El Consejo Luminoso de Masú',
      setting: 'Casita Estrellada · Noche Cálida',
      description:
        'En una noche llena de luciérnagas animadas, un destello de sabiduría transforma el cuaderno de dibujo en libros luminosos de contabilidad y sueños.',
      narrationText:
        'Episodio tres: El consejo luminoso. Cuando cae la noche, el amor del hogar recuerda a Pedrito que un solo lápiz decidido vale más que mil herramientas sin dirección.',
      emotion: 'Magia familiar y esperanza',
      camera: '2D storybook zoom into glowing desk',
      lighting: 'Firefly warm lamp cartoon palette',
      sound: 'Cajita musical y piano dulce',
      durationLabel: '07:30',
      durationSec: 15,
      imageUrl: '/assets/aistudio/hijo_de_tia_julias_f49fbdec.jpeg',
      visualMode: 'cartoon',
      accentColor: '#EC4899',
    },
    {
      number: 4,
      title: 'Ep. 4 · Equipo Hogar: Wilfrida, Jhonelfri y Wilfrianny',
      setting: 'Parque del Hogar Baldera Santos',
      description:
        'Todo el equipo familiar aparece animado celebrando juntos: Wilfrida, Jhonelfri y Wilfrianny suman ideas y música para ayudar a otros.',
      narrationText:
        'Episodio cuatro: Equipo hogar. Junto a Wilfrida, Jhonelfri y Wilfrianny, el estudio se vuelve una fiesta de creatividad donde cada miembro aporta su talento para servir mejor.',
      emotion: 'Unidad y entusiasmo',
      camera: '2D group dance pan',
      lighting: 'Vibrant rainbow studio light',
      sound: 'Coro juvenil y palmas pop',
      durationLabel: '10:00',
      durationSec: 15,
      imageUrl: '/assets/aistudio/pb_0ec79d47.jpeg',
      visualMode: 'cartoon',
      accentColor: '#06B6D4',
    },
    {
      number: 5,
      title: 'Ep. 5 · El Micrófono del Destino',
      setting: 'Gran Escenario Estelar Speakers 2020',
      description:
        'Estrellas animadas, notas musicales y toda la Familia Baldera aplauden mientras la voz viaja por la radio y el internet llevando inspiración real.',
      narrationText:
        'Episodio cinco: El micrófono del destino. Así funciona esta guía muñequito para todas tus obras futuras: combina tus fotos reales, tu historia, tu voz y tu música en un estreno listo para compartir con el mundo.',
      emotion: 'Triunfo creativo y fiesta',
      camera: '2D grand stage zoom out with confetti particles',
      lighting: 'Spotlight fiesta cartoon sky',
      sound: 'Fanfarria Disney y orquesta alegre',
      durationLabel: '12:30',
      durationSec: 16,
      imageUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      visualMode: 'cartoon',
      accentColor: '#10B981',
    },
  ],
  patternId: 'patron_munequito_serie',
  created: new Date().toISOString(),
};

export const BASA_DEFAULT_PROJECTS: BasaEstrenoProject[] = [
  HISTORIA_COMPLETA_BALDERA_PROJECT,
  EL_LAPIZ_DE_CAL_PROJECT,
  SERIE_MUNEQUITO_GUIA_PROJECT,
];

export function buildCinematicPrompt(project: BasaEstrenoProject, scene: BasaEstrenoScene): string {
  const preset =
    BASA_ESTRENO_PATTERNS.find((p) => p.id === project.patternId) || BASA_ESTRENO_PATTERNS[0];
  return `PROJECT: ${project.title}
SCENE: ${scene.number} - ${scene.title}
VISUAL MODE: ${(scene.visualMode || project.visualMode || 'cinema').toUpperCase()}

SETTING: ${scene.setting}
CAST / PHOTO REF: ${scene.imageUrl || 'Real cast presets'}

VISUAL DESCRIPTION:
${scene.description}

NARRATION / VOICEOVER:
${scene.narrationText || scene.description}

CINEMATOGRAPHY:
${scene.camera}

LIGHTING:
${scene.lighting}

EMOTIONAL DIRECTION:
${scene.emotion}

SOUND DESIGN:
${scene.sound}

GLOBAL STYLE:
${project.visual_style}

OUTPUT:
${project.resolution === '5120x2880' ? '5K' : '4K'}, ${project.resolution}, ${project.aspect_ratio},
professional studio quality.

CONTINUITY:
${preset.continuityRule}

AVOID:
${preset.negativePrompt}`;
}

export function buildScreenplayOutlineText(project: BasaEstrenoProject): string {
  const lines: string[] = [
    project.title,
    '='.repeat(55),
    `${project.genre} (${project.format === 'series' ? 'SERIE' : 'PELÍCULA'} · ${
      project.visualMode === 'cartoon' ? 'MUÑEQUITO ANIMADO 2D' : 'CINE 5K REALISTA'
    })`,
    `Resolución: ${project.resolution} (${project.aspect_ratio})`,
    `Idioma: ${project.language}`,
    '',
    `LOGLINE: ${project.logline}`,
    '',
    'REPARTO Y PERSONAJES REALES:',
    ...(project.characters || []).map(
      (c) => `- ${c.name} (${c.role}) ${c.avatarUrl ? `[Foto: ${c.avatarUrl}]` : ''}\n  ${c.description}`
    ),
  ];

  for (const scene of project.scenes) {
    lines.push(
      '',
      `ESCENA ${scene.number}: ${scene.title} (${scene.durationSec || 16}s)`,
      `LUGAR: ${scene.setting}`,
      scene.imageUrl ? `REFERENCIA VISUAL / FOTO: ${scene.imageUrl}` : 'REFERENCIA VISUAL: Estudio IA',
      '',
      `DESCRIPCIÓN VISUAL:\n${scene.description}`,
      '',
      `LOCUCIÓN / VOZ EN OFF:\n"${scene.narrationText || scene.description}"`,
      '',
      `CÁMARA E ILUMINACIÓN: ${scene.camera} | ${scene.lighting}`,
      `SONIDO: ${scene.sound}`,
      `EMOCIÓN: ${scene.emotion}`,
      '-'.repeat(45)
    );
  }

  return lines.join('\n');
}

export function buildPythonEstrenoScript(project: BasaEstrenoProject): string {
  const safeFolder =
    project.title
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .toUpperCase() || 'BASA_ESTRENO_PROJECT';

  const pyProject = {
    title: project.title,
    format: project.format,
    visualMode: project.visualMode || 'cinema',
    genre: project.genre,
    resolution: project.resolution,
    aspect_ratio: project.aspect_ratio,
    language: project.language,
    visual_style: project.visual_style,
    soundtrack: project.soundtrack,
    logline: project.logline,
    characters: project.characters.map((c) => ({
      name: c.name,
      role: c.role,
      avatarUrl: c.avatarUrl || '',
    })),
    scenes: project.scenes.map((s) => ({
      number: s.number,
      title: s.title,
      setting: s.setting,
      description: s.description,
      narrationText: s.narrationText || s.description,
      emotion: s.emotion,
      camera: s.camera,
      lighting: s.lighting,
      sound: s.sound,
      durationSec: s.durationSec || 16,
      imageUrl: s.imageUrl || '',
    })),
  };

  const preset =
    BASA_ESTRENO_PATTERNS.find((p) => p.id === project.patternId) || BASA_ESTRENO_PATTERNS[0];

  return `import json
from pathlib import Path
from datetime import datetime

PROJECT = ${JSON.stringify(pyProject, null, 4)}


def cinematic_prompt(scene):
    return f"""
PROJECT: {PROJECT['title']}
SCENE: {scene['number']} - {scene['title']}

SETTING: {scene['setting']}
PHOTO REF: {scene.get('imageUrl', '')}

VISUAL DESCRIPTION:
{scene['description']}

VOICEOVER SCRIPT:
{scene.get('narrationText', scene['description'])}

CINEMATOGRAPHY:
{scene['camera']}

LIGHTING:
{scene['lighting']}

EMOTIONAL DIRECTION:
{scene['emotion']}

SOUND DESIGN:
{scene['sound']}

GLOBAL STYLE:
{PROJECT['visual_style']}

OUTPUT:
5K, {PROJECT['resolution']}, {PROJECT['aspect_ratio']},
studio quality.

CONTINUITY:
${preset.continuityRule}

AVOID:
${preset.negativePrompt}
"""


def create_project():
    root = Path("${safeFolder}_AI")
    folders = [
        "01_GUION",
        "02_PROMPTS",
        "03_STORYBOARD",
        "04_AUDIO",
        "05_VIDEO",
        "06_EXPORT"
    ]
    root.mkdir(exist_ok=True)
    for folder in folders:
        (root / folder).mkdir(exist_ok=True)

    metadata = {
        **PROJECT,
        "created": datetime.now().isoformat()
    }
    (root / "project.json").write_text(
        json.dumps(metadata, ensure_ascii=False, indent=4),
        encoding="utf-8"
    )

    for scene in PROJECT["scenes"]:
        filename = f"ESCENA_{scene['number']}_{scene['title'].replace(' ', '_')}.txt"
        (root / "02_PROMPTS" / filename).write_text(
            cinematic_prompt(scene),
            encoding="utf-8"
        )

    screenplay = [
        PROJECT["title"],
        "=" * 50,
        PROJECT["genre"],
        "Resolucion: " + PROJECT["resolution"],
    ]
    for scene in PROJECT["scenes"]:
        screenplay.extend([
            "",
            f"ESCENA {scene['number']}: {scene['title']}",
            f"LUGAR: {scene['setting']}",
            "",
            scene["description"],
            "",
            "LOCUCION: " + scene.get("narrationText", scene["description"]),
            "EMOCION: " + scene["emotion"],
            "-" * 40
        ])
    (root / "01_GUION" / "estructura_guion.txt").write_text(
        "\\n".join(screenplay),
        encoding="utf-8"
    )
    (root / "04_AUDIO" / "soundtrack_prompt.txt").write_text(
        PROJECT["soundtrack"],
        encoding="utf-8"
    )
    print("PROYECTO BASA-ESTRENO GENERADO:", PROJECT["title"], "->", root.resolve())


if __name__ == "__main__":
    create_project()
`;
}

export function convertEstrenoToProductionDraft(
  project: BasaEstrenoProject,
  customId?: string
): CreativeProductionDraft {
  const palette = ['#F59E0B', '#E11D48', '#6366F1', '#3B82F6', '#10B981'];
  const visualMode = project.visualMode || 'cinema';
  const scenes: ProductionScene[] = project.scenes.map((s, idx) => ({
    index: s.number || idx + 1,
    title: s.setting ? `${s.title} (${s.setting})` : s.title,
    durationLabel: s.durationLabel || `0${(idx + 1) * 3}:00`,
    durationSec: s.durationSec || 16,
    visualDescription: `${s.description} [Emoción: ${s.emotion}]`,
    cameraAndLighting: `${s.camera} · ${s.lighting} · Sonido: ${s.sound}`,
    dialogue: s.narrationText || `${s.emotion}: ${s.description}`,
    narrationText: s.narrationText || s.description,
    imageUrl: s.imageUrl,
    visualMode: s.visualMode || visualMode,
    accentColor: s.accentColor || palette[idx % palette.length],
  }));

  return {
    id: customId || project.id,
    format: project.format === 'series' ? 'series' : 'movie',
    sourceBasis: 'real_history',
    studioStyle:
      visualMode === 'cartoon'
        ? 'BASA Muñequito 2D · Guía Animada'
        : 'BASA-Estreno 5K · Columbia & Netflix',
    targetPlatform: 'Netflix, YouTube 5K & BASA Streaming',
    resolution: project.resolution.includes('5120') ? '5K' : '4K',
    promptInput: `${project.title} — ${project.logline}`,
    title: project.title,
    genre: project.genre,
    rating: 'ATP',
    logline: project.logline,
    synopsis: project.synopsis,
    lyrics: project.lyrics,
    soundtrackPrompt: project.soundtrack,
    bpm: project.bpm || 90,
    drumStyle: project.drumStyle || 'pop',
    chordProgression:
      project.chordProgression?.length >= 4
        ? project.chordProgression
        : EL_LAPIZ_DE_CAL_PROJECT.chordProgression,
    bassNotes:
      project.bassNotes?.length >= 4 ? project.bassNotes : EL_LAPIZ_DE_CAL_PROJECT.bassNotes,
    melodyNotes:
      project.melodyNotes?.length >= 8 ? project.melodyNotes : EL_LAPIZ_DE_CAL_PROJECT.melodyNotes,
    characters:
      project.characters?.length > 0 ? project.characters : EL_LAPIZ_DE_CAL_PROJECT.characters,
    scenes,
    visualMode,
    allowDirectDownload: true,
  };
}

export function convertEstrenoToGuestPreview(project: BasaEstrenoProject): CreativeProduction {
  const draft = convertEstrenoToProductionDraft(project);
  return {
    ...draft,
    ownerId: 'basa-estreno',
    ownerName: 'BASA-Estreno 5K Master',
    allowDirectDownload: true,
    contractSigned: true,
    isPaid: true,
    licenseTier: 'series_film_master',
    isPublicCatalog: true,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export function convertEstrenoToSongBlueprint(project: BasaEstrenoProject): AiSongBlueprint {
  return {
    title: `${project.title} (Banda Sonora Oficial)`,
    artist: 'BASA-Estreno Orquesta IA',
    genre: project.genre,
    bpm: project.bpm || 90,
    musicalKey: 'Am',
    mood: 'Cinematográfico, Emotivo y Épico',
    drumStyle: project.drumStyle || 'pop',
    sunoPrompt: project.soundtrack,
    lyrics: project.lyrics,
    vocalHookText: project.logline.slice(0, 140),
    vocalStyle: 'Epic cinematic orchestral & warm narrator',
    youtubeTitle: `${project.title} | Estreno Película & Banda Sonora 5K HD (BASA-Estreno)`,
    youtubeDescription: `${project.logline}\n\n${project.synopsis}`,
    youtubeTags: ['BASAEstreno', 'Cine5K', 'LosBaldera', 'HistoriaReal'],
    socialCaption: `🎬 Estreno Oficial ${project.title} en 5K (${project.resolution}). El destino es decisión.`,
    chordProgression: project.chordProgression,
    bassNotes: project.bassNotes,
    melodyNotes: project.melodyNotes,
  };
}
