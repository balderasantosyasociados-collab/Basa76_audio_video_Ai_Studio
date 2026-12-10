import { CreativeProduction, ProductionCharacter, ProductionScene } from '../types/radio';

export const SPEAKERS_2020_STORY_TEXT = `Hoy al amanecer me doy cuenta de que sembré bloques en el suelo, pero coseché libros en el alma. Cambié la pala que levantaba paredes por el lápiz que traza el futuro. Era actuar para cambiar, o dejarme llevar por el destino como una marioneta.
Cambié el peso del bloque por el de un libro, y descubrí que el lápiz podía levantar más futuro que cualquier pico y pala.
Años de revisar papeles y auditar proyectos me enseñaron algo: los números cuentan historias. Pero en el silencio de la pandemia de 2020 entendí que mi país necesitaba escuchar esas historias en voz alta.
No podía quedarme solo con el lápiz en la mano. Tenía que usar la voz. Me formé como orador de impacto en la Escuela de Tania Báez y, al mismo tiempo, creé el curso Asistente de Contabilidad Virtual. Con el apoyo de CICACEP y de la Dra. Anayd Urbán, desde México, quien me certificó como capacitador, entendí algo esencial: no estaba dejando atrás mi historia, estaba escribiendo una que podía construir más que paredes... podía levantar vidas.
Hoy formamos la comunidad Speakers 2020, donde no solo aprendemos, sino que crecemos juntos. "El destino no se hereda. Se escribe. Y se empieza hoy, con lo que tienes en la mano."`;

export type CreativeProductionDraft = Omit<
  CreativeProduction,
  | 'ownerId'
  | 'ownerName'
  | 'contractSigned'
  | 'isPaid'
  | 'licenseTier'
  | 'isPublicCatalog'
  | 'createdAtMs'
  | 'updatedAtMs'
>;

export function createSpeakers2020MovieDraft(customId?: string): CreativeProductionDraft {
  const characters: ProductionCharacter[] = [
    {
      name: 'Pedro Aníbal Baldera (El Albañil del Lápiz)',
      role: 'Protagonista · De Constructor a Auditor y Orador',
      description:
        'Nacido en la pobreza, cargó bloques para sobrevivir y levantó el lápiz para liberar su mente, hasta fundar Speakers 2020.',
      avatarUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      cartoonTone: '#2563EB',
    },
    {
      name: 'Wilfrida D. Santos y Familia Baldera',
      role: 'Esposa, Hijos (Jhonelfri & Wilfrianny) y Hogar',
      description:
        'El motor familiar que acompaña la transformación desde los años de estudio hasta los grandes escenarios internacionales.',
      avatarUrl: '/assets/aistudio/pb_0ec79d47.jpeg',
      cartoonTone: '#EC4899',
    },
    {
      name: 'Tania Báez & Dra. Anayd Urbán (CICACEP México)',
      role: 'Mentora de Oratoria y Certificadora Internacional',
      description:
        'Guían al protagonista en el salto de las cifras silenciosas de auditoría a capacitar internacionalmente.',
      avatarUrl: '/assets/aistudio/wilfrida_portrait.jpg',
      cartoonTone: '#F59E0B',
    },
    {
      name: 'Comunidad Speakers 2020 & Familia Baldera RD',
      role: 'Colectivo Protagonista',
      description:
        'Movimiento de profesionales, familiares y emprendedores que convierten experiencias reales en enseñanza.',
      avatarUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      cartoonTone: '#10B981',
    },
  ];

  const scenes: ProductionScene[] = [
    {
      index: 1,
      title: 'Amanecer Entre Bloques y Libros',
      durationLabel: '06:15',
      durationSec: 15,
      visualDescription:
        'Luz dorada del amanecer sobre una obra en construcción y las vías de Pimentel. Manos cubiertas de polvo colocan el último bloque en el suelo mientras al lado reposa un cuaderno abierto junto a un lápiz afilado.',
      cameraAndLighting: 'Plano detalle a gran angular IMAX 65mm · Luz dorada de alba con contraste cálido',
      dialogue:
        'Hoy al amanecer me doy cuenta de que sembré bloques en el suelo, pero coseché libros en el alma.',
      narrationText:
        'Hoy al amanecer me doy cuenta de que sembré bloques en el suelo, pero coseché libros en el alma.',
      imageUrl: '/assets/aistudio/15-pimenteltren_66e6990b.jpg',
      visualMode: 'cinema',
      accentColor: '#F59E0B',
    },
    {
      index: 2,
      title: 'De la Pala al Lápiz que Traza el Futuro',
      durationLabel: '08:30',
      durationSec: 15,
      visualDescription:
        'Transición visual en mesa nocturna iluminada por una lámpara de escritorio: una pala recostada en la sombra cede el foco a un libro de contabilidad y un lápiz trazando proyecciones.',
      cameraAndLighting: 'Travelling lento 5K · Chiaroscuro cálido con reflejos ámbar',
      dialogue:
        'Cambié el peso del bloque por el de un libro, y descubrí que el lápiz podía levantar más futuro que cualquier pico y pala.',
      narrationText:
        'Cambié el peso del bloque por el de un libro, y descubrí que el lápiz podía levantar más futuro que cualquier pico y pala.',
      imageUrl: '/assets/aistudio/MAyor_83967c62.jpeg',
      visualMode: 'cinema',
      accentColor: '#E11D48',
    },
    {
      index: 3,
      title: 'Los Números Cuentan Historias',
      durationLabel: '11:45',
      durationSec: 15,
      visualDescription:
        'Años de auditoría en oficinas llenas de expedientes, balances y hojas de cálculo. La cámara recorre columnas de cifras que se transforman en rostros, familias y empresas reales.',
      cameraAndLighting: 'Steadicam 50mm anamórfico · Tonos azul acero y acentos dorados',
      dialogue:
        'Años de revisar papeles y auditar proyectos me enseñaron algo: los números cuentan historias.',
      narrationText:
        'Años de revisar papeles y auditar proyectos me enseñaron algo: los números cuentan historias.',
      imageUrl: '/assets/aistudio/1.5_FOTO_PEDRO_ANIBAL_BALDERA_R_fe9785cb.jpg',
      visualMode: 'cinema',
      accentColor: '#3B82F6',
    },
    {
      index: 4,
      title: 'El Silencio de la Pandemia 2020',
      durationLabel: '14:20',
      durationSec: 15,
      visualDescription:
        'Calles vacías en 2020 vistas desde una ventana al atardecer junto al hogar Baldera Santos. En la quietud de la habitación, el protagonista deja el lápiz sobre la mesa y enciende un micrófono.',
      cameraAndLighting: 'Plano cerrado atmosférico · Iluminación azul nocturna y monitor cálido',
      dialogue:
        'En el silencio de la pandemia de 2020 entendí que mi país necesitaba escuchar esas historias en voz alta.',
      narrationText:
        'En el silencio de la pandemia de dos mil veinte entendí que mi país necesitaba escuchar esas historias en voz alta.',
      imageUrl: '/assets/aistudio/pb_0ec79d47.jpeg',
      visualMode: 'cinema',
      accentColor: '#6366F1',
    },
    {
      index: 5,
      title: 'Escuela de Tania Báez y Contabilidad Virtual',
      durationLabel: '17:10',
      durationSec: 16,
      visualDescription:
        'Montaje paralelo vibrante: sesiones intensas de oratoria en la Escuela de Tania Báez intercaladas con la grabación del curso Asistente de Contabilidad Virtual.',
      cameraAndLighting: 'Edición dinámica 5K · Iluminación cinematográfica de escenario y estudio',
      dialogue:
        'No estaba dejando atrás mi historia: estaba escribiendo una que podía construir más que paredes... podía levantar vidas.',
      narrationText:
        'Me formé en la Escuela de Tania Báez y creé Asistente de Contabilidad Virtual. No dejaba atrás mi historia: estaba levantando vidas.',
      imageUrl: '/assets/aistudio/wilfrida_portrait.jpg',
      visualMode: 'cinema',
      accentColor: '#10B981',
    },
    {
      index: 6,
      title: 'Certificación CICACEP desde México',
      durationLabel: '19:40',
      durationSec: 15,
      visualDescription:
        'Conexión internacional en vivo con México junto a la Dra. Anayd Urbán y el respaldo de CICACEP. El certificado de capacitador sella años de disciplina y estudio incansable.',
      cameraAndLighting: 'Doble plano dividido anamórfico · Colores nítidos de transmisión internacional',
      dialogue:
        'Pasé de trabajar con papeles a conectar con personas, de guardar conocimiento a compartir propósito.',
      narrationText:
        'Con el apoyo de CICACEP y de la doctora Anayd Urbán desde México, pasé de trabajar con papeles a conectar con personas y compartir propósito.',
      imageUrl: '/assets/aistudio/jhonelfri_portrait.jpg',
      visualMode: 'cinema',
      accentColor: '#F59E0B',
    },
    {
      index: 7,
      title: 'El Nacimiento de Speakers 2020',
      durationLabel: '21:15',
      durationSec: 16,
      visualDescription:
        'Escenario lleno de energía con decenas de voces conectadas formando la comunidad Speakers 2020 junto a la juventud y familia.',
      cameraAndLighting: 'Grúa panorámica 5K · Baño de luces cálidas y aplausos envolventes',
      dialogue:
        'El músculo aguanta hasta que se rompe; la mente aguanta hasta que se libera. Quien no aprende y acciona, repite el mismo día toda la vida.',
      narrationText:
        'Hoy formamos la comunidad Speakers dos mil veinte. El músculo aguanta hasta que se rompe, la mente aguanta hasta que se libera.',
      imageUrl: '/assets/aistudio/1.4.5_foto_Wilfrianny_Maria_Baldera_Santos_dc383822.jpeg',
      visualMode: 'cinema',
      accentColor: '#E11D48',
    },
    {
      index: 8,
      title: 'El Destino No Se Hereda, Se Escribe',
      durationLabel: '23:00',
      durationSec: 18,
      visualDescription:
        'Cierre épico al amanecer frente al horizonte junto a toda la Familia Baldera RD. El destino no se hereda, se escribe hoy con lo que tienes en la mano.',
      cameraAndLighting: 'Plano final en 5K High HD · Amanecer dorado épico con bengalas de luz natural',
      dialogue:
        'El destino no se hereda. Se escribe. Y se empieza hoy, con lo que tienes en la mano.',
      narrationText:
        'El destino no se hereda. Se escribe. Y se empieza hoy, con lo que tienes en la mano.',
      imageUrl: '/assets/aistudio/Los_baldera_RD_589180d8.jpg',
      visualMode: 'cinema',
      accentColor: '#10B981',
    },
  ];

  return {
    id: customId || 'pelicula_modelo_del_bloque_a_la_voz',
    allowDirectDownload: true,
    visualMode: 'cinema',
    format: 'movie',
    sourceBasis: 'real_history',
    studioStyle: 'Sony / Columbia Pictures',
    targetPlatform: 'Netflix & Streaming',
    resolution: '5K',
    promptInput: SPEAKERS_2020_STORY_TEXT.slice(0, 1450),
    title: 'Del Bloque al Lápiz y la Voz · Historia Speakers 2020',
    genre: 'Drama Biográfico · Superación Real',
    rating: 'ATP',
    logline:
      'Nacido en la pobreza entre bloques de construcción, un auditor transforma el silencio de 2020 en voz de impacto, creando el curso Asistente de Contabilidad Virtual y la comunidad Speakers 2020.',
    synopsis: `Basada en hechos reales (Páginas 169-171):

Hoy al amanecer queda claro que quien sembró bloques en el suelo terminó cosechando libros en el alma. Cambiando la pala que levantaba paredes por el lápiz que traza el futuro, el protagonista descubre que el trabajo da comida, pero el conocimiento da salida.

Tras años de revisar papeles y auditar proyectos descubriendo que los números cuentan historias, llega el silencio de la pandemia de 2020. En ese instante comprende que su historia no podía quedarse solo en cifras: debía convertirse en voz. Se forma como orador de impacto en la Escuela de Tania Báez, crea el curso Asistente de Contabilidad Virtual y obtiene la certificación internacional de capacitador junto a CICACEP y la Dra. Anayd Urbán desde México.

De esa decisión nace la comunidad Speakers 2020, demostrando que el destino no se hereda: se escribe hoy, con lo que tienes en la mano.`,
    lyrics: `[Intro]
Sembré bloques en el suelo al amanecer
Pero en el alma un libro empezó a crecer

[Verso 1]
Cambié la pala por el lápiz del saber
De auditar cifras a otro mundo encender
Silencio del veinte veinte me habló claro al fin
Las historias de mi tierra tienen que salir

[Coro]
El destino no se hereda, se escribe hoy
Con lo que tienes en la mano sabes adónde voy
De los bloques a la voz, mente libre en acción
Speakers veinte veinte canta esta canción

[Puente]
De Tania Báez al vuelo, México y CICACEP
Construyendo vidas nuevas sin volver a caer

[Outro]
El destino no se hereda, se escribe hoy
Con el lápiz y la voz en pie estoy.`,
    soundtrackPrompt:
      'Orquestal cinematográfico inspirador estilo Hans Zimmer mezclado con piano cálido, cuerdas ascendentes y percusión épica moderna a 96 BPM.',
    bpm: 96,
    drumStyle: 'pop',
    chordProgression: [
      [57, 60, 64, 69],
      [53, 57, 60, 65],
      [60, 64, 67, 72],
      [55, 59, 62, 67],
    ],
    bassNotes: [45, 45, 41, 41, 48, 48, 43, 43],
    melodyNotes: [69, 72, 76, 74, 72, 69, 67, 69, 72, 76, 79, 77, 76, 74, 72, 69],
    characters,
    scenes,
  };
}

export function createSpeakers2020GuestPreview(): CreativeProduction {
  const draft = createSpeakers2020MovieDraft();
  return {
    ...draft,
    ownerId: 'guest',
    ownerName: 'Modelo Pre-Cargado (Listo para Guardar Online)',
    contractSigned: false,
    isPaid: false,
    licenseTier: 'none',
    isPublicCatalog: false,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}
