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
      name: 'El Protagonista (El Albañil del Lápiz)',
      role: 'Protagonista · De Constructor a Auditor y Orador',
      description:
        'Nacido en la pobreza, cargó bloques para sobrevivir y levantó el lápiz para liberar su mente, hasta fundar Speakers 2020.',
    },
    {
      name: 'Tania Báez',
      role: 'Mentora · Escuela de Oradores de Impacto',
      description:
        'Guía estratégica que impulsa al protagonista a transformar las cifras silenciosas de auditoría en un mensaje vivo.',
    },
    {
      name: 'Dra. Anayd Urbán',
      role: 'Certificadora Internacional · CICACEP México',
      description:
        'Autoridad académica en México que certifica al protagonista como capacitador profesional con alcance internacional.',
    },
    {
      name: 'Comunidad Speakers 2020',
      role: 'Colectivo Protagonista',
      description:
        'Movimiento de profesionales y emprendedores que convierten experiencias reales en enseñanza y resultados palpables.',
    },
  ];

  const scenes: ProductionScene[] = [
    {
      index: 1,
      title: 'Amanecer Entre Bloques y Libros',
      durationLabel: '06:15',
      visualDescription:
        'Luz dorada del amanecer sobre una obra en construcción. Manos cubiertas de polvo colocan el último bloque en el suelo mientras al lado reposa un cuaderno abierto junto a un lápiz afilado.',
      cameraAndLighting: 'Plano detalle a gran angular IMAX 65mm · Luz dorada de alba con contraste cálido',
      dialogue:
        'Hoy al amanecer me doy cuenta de que sembré bloques en el suelo, pero coseché libros en el alma.',
      accentColor: '#F59E0B',
    },
    {
      index: 2,
      title: 'De la Pala al Lápiz que Traza el Futuro',
      durationLabel: '08:30',
      visualDescription:
        'Transición visual en mesa nocturna iluminada por una lámpara de escritorio: una pala recostada en la sombra cede el foco a un libro de contabilidad y un lápiz trazando proyecciones.',
      cameraAndLighting: 'Travelling lento 5K · Chiaroscuro cálido con reflejos ámbar',
      dialogue:
        'Cambié el peso del bloque por el de un libro, y descubrí que el lápiz podía levantar más futuro que cualquier pico y pala.',
      accentColor: '#E11D48',
    },
    {
      index: 3,
      title: 'Los Números Cuentan Historias',
      durationLabel: '11:45',
      visualDescription:
        'Años de auditoría en oficinas llenas de expedientes, balances y hojas de cálculo. La cámara recorre columnas de cifras que se transforman en rostros, familias y empresas reales.',
      cameraAndLighting: 'Steadicam 50mm anamórfico · Tonos azul acero y acentos dorados',
      dialogue:
        'Años de revisar papeles y auditar proyectos me enseñaron algo: los números cuentan historias.',
      accentColor: '#3B82F6',
    },
    {
      index: 4,
      title: 'El Silencio de la Pandemia 2020',
      durationLabel: '14:20',
      visualDescription:
        'Calles vacías en 2020 vistas desde una ventana al atardecer. En la quietud de la habitación, el protagonista deja el lápiz sobre la mesa y enciende un micrófono frente a la pantalla.',
      cameraAndLighting: 'Plano cerrado atmosférico · Iluminación azul nocturna y monitor cálido',
      dialogue:
        'En el silencio de la pandemia de 2020 entendí que mi país necesitaba escuchar esas historias en voz alta.',
      accentColor: '#6366F1',
    },
    {
      index: 5,
      title: 'Escuela de Tania Báez y Contabilidad Virtual',
      durationLabel: '17:10',
      visualDescription:
        'Montaje paralelo vibrante: sesiones intensas de oratoria en la Escuela de Tania Báez intercaladas con la grabación del curso Asistente de Contabilidad Virtual llegando a cientos de hogares.',
      cameraAndLighting: 'Edición dinámica 5K · Iluminación cinematográfica de escenario y estudio',
      dialogue:
        'No estaba dejando atrás mi historia: estaba escribiendo una que podía construir más que paredes... podía levantar vidas.',
      accentColor: '#10B981',
    },
    {
      index: 6,
      title: 'Certificación CICACEP desde México',
      durationLabel: '19:40',
      visualDescription:
        'Conexión internacional en vivo con México junto a la Dra. Anayd Urbán y el respaldo de CICACEP. El certificado de capacitador sella años de disciplina y estudio incansable.',
      cameraAndLighting: 'Doble plano dividido anamórfico · Colores nítidos de transmisión internacional',
      dialogue:
        'Pasé de trabajar con papeles a conectar con personas, de guardar conocimiento a compartir propósito.',
      accentColor: '#F59E0B',
    },
    {
      index: 7,
      title: 'El Nacimiento de Speakers 2020',
      durationLabel: '21:15',
      visualDescription:
        'Escenario lleno de energía con decenas de voces conectadas formando la comunidad Speakers 2020. Testimonios de crecimiento, aprendizaje compartido y logros reales en pantalla grande.',
      cameraAndLighting: 'Grúa panorámica 5K · Baño de luces cálidas y aplausos envolventes',
      dialogue:
        'El músculo aguanta hasta que se rompe; la mente aguanta hasta que se libera. Quien no aprende y acciona, repite el mismo día toda la vida.',
      accentColor: '#E11D48',
    },
    {
      index: 8,
      title: 'El Destino No Se Hereda, Se Escribe',
      durationLabel: '23:00',
      visualDescription:
        'Cierre épico al amanecer frente al horizonte de la ciudad. El protagonista sostiene un lápiz frente a un auditorio atento, recordando que migrar de mentalidad abre cualquier camino.',
      cameraAndLighting: 'Plano final en 5K High HD · Amanecer dorado épico con bengalas de luz natural',
      dialogue:
        'El destino no se hereda. Se escribe. Y se empieza hoy, con lo que tienes en la mano.',
      accentColor: '#10B981',
    },
  ];

  return {
    id: customId || 'pelicula_modelo_del_bloque_a_la_voz',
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
