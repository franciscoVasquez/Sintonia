// Contenido base extraído del documento "Ideas de App Picante y Tantra para Parejas".
// Mantenerlo aquí (y no en el código de pantallas) facilita moverlo luego a
// DynamoDB/S3 y editarlo sin tocar la UI.
import type { Challenge, Experience, ExploreItem, Recipe, Truth, WeeklyStage } from './types'

export const microDates: string[] = [
  'Al reencontraros hoy, mantened 2 minutos de mirada a los ojos en silencio antes de hablar de las tareas del día.',
  'Envía a tu pareja una frase que empiece por «Hoy me acordé de ti cuando…».',
  'Antes de cenar, abrazo de 20 segundos sin hablar. Notad cómo baja el ritmo.',
  'Elige una canción que te recuerde a vuestra relación y compártela sin explicar por qué.',
  'Pregunta hoy: «¿Qué es lo que más necesitas de mí esta semana?» y solo escucha.',
  'Saluda hoy con un beso más lento de lo habitual. Solo uno, pero presente.',
  'Haz una pausa a media tarde y escribe tres cosas que agradeces de tu pareja.',
]

export const weeklyArc: WeeklyStage[] = [
  {
    days: [1, 2],
    name: 'Reconexión y conversación',
    focus: 'Preguntas de apertura emocional y calibración de expectativas.',
    deep: false,
    prompts: [
      '¿Cómo llegas emocionalmente a esta semana, del 1 al 10, y por qué?',
      '¿Qué momento reciente juntos te hizo sentir más cerca?',
      '¿Qué te gustaría que pasara entre nosotros antes del domingo?',
    ],
  },
  {
    days: [3, 4],
    name: 'Estímulo sensorial',
    focus: 'Notas digitales, anticipación y pequeños gestos táctiles.',
    deep: false,
    prompts: [
      'Escribe una nota de anticipación para el fin de semana (sin desvelar el plan).',
      'Roza su mano o su nuca al pasar, sin decir nada, tres veces hoy.',
      'Elige un aroma para el viernes y déjalo en un lugar donde tu pareja lo encuentre.',
    ],
  },
  {
    days: [5, 6, 0],
    name: 'Inmersión profunda',
    focus: 'Rituales tántricos guiados, respiración sincronizada y juegos de exploración.',
    deep: true,
    prompts: [
      'Preparad el espacio juntos: luz tenue, móviles fuera, temperatura agradable.',
      'Abrid con 3 minutos de respiración sincronizada cara a cara.',
      'Girad la Ruleta de Elementos y dejad que decida el primer reto.',
    ],
  },
]

export const truths: Truth[] = [
  { id: 'v1', category: 'vulnerabilidad', intensity: 1, text: '¿Qué miedo pequeño sobre nosotros nunca te has atrevido a decir en voz alta?' },
  { id: 'v2', category: 'vulnerabilidad', intensity: 2, text: '¿En qué momento te has sentido menos visto/a por mí últimamente?' },
  { id: 'v3', category: 'vulnerabilidad', intensity: 3, text: '¿Qué anhelo tienes que te da vergüenza pedir?' },
  { id: 'v4', category: 'vulnerabilidad', intensity: 4, text: 'Cuéntame una fantasía romántica que tengas guardada desde hace tiempo.' },
  { id: 'v5', category: 'vulnerabilidad', intensity: 5, text: '¿Qué te gustaría que me atreviera a hacer contigo y nunca te he propuesto?' },
  { id: 'a1', category: 'apreciacion', intensity: 1, text: '¿Qué gesto mío de esta semana te ha hecho sentir querido/a?' },
  { id: 'a2', category: 'apreciacion', intensity: 2, text: 'Di tres cosas de mi cuerpo que te gustan y por qué.' },
  { id: 'a3', category: 'apreciacion', intensity: 3, text: '¿Cuándo te has sentido más deseado/a por mí?' },
  { id: 'a4', category: 'apreciacion', intensity: 4, text: 'Describe con detalle el beso que más recuerdas de nosotros.' },
  { id: 'a5', category: 'apreciacion', intensity: 5, text: 'Dime al oído lo que más te atrae de mí ahora mismo.' },
]

export const challenges: Challenge[] = [
  { id: 't1', element: 'tierra', intensity: 1, minutes: 5, title: 'Manos que sostienen', text: 'Masaje de manos y antebrazos, lento, centrado en el peso y la presión. Sin hablar.' },
  { id: 't2', element: 'tierra', intensity: 2, minutes: 10, title: 'Masaje somático', text: 'Masaje de espalda de 10 minutos enfocado en el peso corporal y la relajación muscular, sin expectativa de nada más.' },
  { id: 't3', element: 'tierra', intensity: 3, minutes: 10, title: 'Anclaje', text: 'Quien recibe se tumba boca abajo; quien da apoya las palmas sobre su espalda y respiran juntos sin moverse 2 min antes de empezar el masaje.' },
  { id: 'f1', element: 'fuego', intensity: 2, minutes: 5, title: 'Contraste de ritmo', text: 'Caricias alternando muy lento y algo más rápido cada 30 segundos. Quien recibe dice «más» o «menos».' },
  { id: 'f2', element: 'fuego', intensity: 3, minutes: 8, title: 'Frío y calor', text: 'Juego de temperatura con un cubito de hielo y aceite tibio en hombros, cuello y espalda.' },
  { id: 'f3', element: 'fuego', intensity: 4, minutes: 10, title: 'Fuego lento', text: 'Juego de temperatura con antifaz: quien recibe no sabe si llega frío o calor.' },
  { id: 'f4', element: 'fuego', intensity: 5, minutes: 15, title: 'Llama compartida', text: 'Reto avanzado de temperatura y ritmo; decidid juntos zonas y límites antes de empezar.' },
  { id: 'w1', element: 'agua', intensity: 1, minutes: 5, title: 'Yemas', text: 'Contacto hiper-consciente solo con la yema de los dedos por brazos y rostro durante 5 minutos continuos.' },
  { id: 'w2', element: 'agua', intensity: 2, minutes: 5, title: 'Seda', text: 'Recorrer la piel de tu pareja con una tela suave, a la velocidad más lenta posible.' },
  { id: 'w3', element: 'agua', intensity: 4, minutes: 10, title: 'Marea', text: 'Con antifaz, alternad yemas, tela y respiración sobre la piel. Quien recibe guía con palabras.' },
  { id: 't4', element: 'tierra', intensity: 1, minutes: 5, title: 'Raíces', text: 'Masaje de pies lento, con atención a talones y empeine. Quien recibe solo respira y observa.' },
  { id: 't5', element: 'tierra', intensity: 2, minutes: 5, title: 'Abrazo largo', text: 'Abrazo de pie, sin moveros, hasta que vuestras respiraciones vayan al mismo ritmo.' },
  { id: 't6', element: 'tierra', intensity: 4, minutes: 15, title: 'Cuerpo entero', text: 'Masaje de la cabeza a los pies con aceite tibio. Quien recibe marca el ritmo con una palabra: «quédate» o «sigue».' },
  { id: 't7', element: 'tierra', intensity: 5, minutes: 20, title: 'Templo lento', text: 'Masaje sin prisa y sin meta. Acordad antes dónde sí y dónde no; a mitad, intercambiad los papeles.' },
  { id: 'f5', element: 'fuego', intensity: 1, minutes: 3, title: 'Mirada', text: 'Tres minutos mirándoos a los ojos en silencio, muy cerca, sin apartar la vista.' },
  { id: 'f6', element: 'fuego', intensity: 2, minutes: 5, title: 'Casi beso', text: 'Acercad los labios hasta casi rozaros y quedaos ahí. El primero que besa, pierde.' },
  { id: 'f7', element: 'fuego', intensity: 3, minutes: 10, title: 'Director', text: 'Uno da indicaciones en voz baja sobre dónde y cómo besar; el otro solo obedece. A los 5 minutos, cambiad.' },
  { id: 'f8', element: 'fuego', intensity: 4, minutes: 10, title: 'Manos quietas', text: 'Quien recibe no puede usar las manos; quien da lo explora con besos lentos por cuello y hombros.' },
  { id: 'w4', element: 'agua', intensity: 1, minutes: 5, title: 'Pelo', text: 'Peinar o acariciar el pelo de tu pareja con calma, con su cabeza apoyada en tu regazo.' },
  { id: 'w5', element: 'agua', intensity: 3, minutes: 10, title: 'Dibujos en la piel', text: 'Escribe una palabra con el dedo en su espalda; tiene que adivinarla. Cada acierto, un beso donde elija.' },
  { id: 'w6', element: 'agua', intensity: 3, minutes: 15, title: 'Baño tibio', text: 'Ducha o baño compartido a media luz; uno enjabona al otro despacio, sin prisa por terminar.' },
  { id: 'w7', element: 'agua', intensity: 5, minutes: 15, title: 'Corriente', text: 'Con antifaz, quien recibe solo siente aliento, labios y yemas. Pactad antes una palabra para parar.' },
]

export const nightTricks = {
  breathing: {
    title: 'Sincronización respiratoria',
    text: '3 minutos de respiración diafragmática compartida, pecho con pecho o cara a cara. Seguid el círculo.',
    seconds: 180,
    inhale: 4,
    exhale: 6,
  },
  temple: {
    title: 'Tacto del Templo',
    text: 'Uno es donante y otro receptor. Durante los primeros 10 minutos no se tocan zonas erógenas primarias: despertad la sensibilidad periférica. Después, intercambiad roles.',
    seconds: 600,
  },
}

export const exploreItems: ExploreItem[] = [
  { id: 'tantric_breathwork', label: 'Respiración tántrica guiada', description: 'Sesiones de respiración sincronizada de 3 a 10 minutos.' },
  { id: 'temperature_play', label: 'Juegos de temperatura (Fuego)', description: 'Hielo, aceite tibio y contrastes.' },
  { id: 'blindfold_textures', label: 'Texturas con antifaz', description: 'Privación de la vista y materiales fríos, cálidos, sedosos y rugosos.' },
  { id: 'subtle_dominance', label: 'Dinámicas de dominación sutil', description: 'Uno guía, el otro se deja llevar, con límites acordados.' },
  { id: 'aphrodisiac_tasting', label: 'Cata afrodisíaca a ciegas', description: 'Chocolate negro, higos, miel, especias.' },
  { id: 'tantric_picnic', label: 'Picnic tántrico en el salón', description: 'Cojines, luz tenue, comer en silencio.' },
  { id: 'elements_massage', label: 'Masaje de elementos', description: 'Tierra, Fuego y Agua.' },
  { id: 'public_roleplay', label: 'Juego de roles en lugar público', description: 'Encontrarse como desconocidos en un bar u hotel.' },
  { id: 'remote_toys', label: 'Juguetes a distancia', description: 'Dispositivos coordinados con la respiración.' },
]

export const experiences: Experience[] = [
  { id: 'e1', intensity: 2, title: 'Picnic tántrico en casa', text: 'Cojines en el suelo, luz tenue e incienso. Os dais de comer en absoluto silencio durante los primeros 30 minutos.' },
  { id: 'e2', intensity: 3, title: 'Ruleta de roles', text: 'La app asigna personajes divertidos y os encontráis en la barra de un bar u hotel como si fuerais desconocidos.' },
  { id: 'e3', intensity: 3, title: 'Escolta misterioso', text: 'Uno envía pistas, coordenadas y horas de encuentro a lo largo del día. El otro solo sabe la siguiente pista.' },
  { id: 'e4', intensity: 1, title: 'Cita de las preguntas', text: 'Paseo sin móviles con 5 preguntas de Verdad elegidas al azar.' },
  { id: 'e5', intensity: 4, title: 'Confianza a ciegas', text: 'Velada guiada con antifaz: uno conduce cada paso, el otro solo siente.' },
]

export const roles = [
  'Fotógrafa de viajes de paso por la ciudad',
  'Arquitecto que llega tarde a una conferencia',
  'Sommelier que busca a alguien con quien probar un vino',
  'Escritora de novela negra buscando inspiración',
  'Piloto con escala de una sola noche',
  'Pianista del bar del hotel en su descanso',
]

export const recipes: Recipe[] = [
  {
    id: 'r1',
    title: 'Tapas de azafrán e higo',
    ingredients: ['Higos frescos', 'Queso de cabra', 'Hebras de azafrán', 'Miel', 'Pimienta negra'],
    steps: [
      'Infusiona unas hebras de azafrán en una cucharada de miel templada.',
      'Abre los higos en cruz y rellénalos con un poco de queso de cabra.',
      'Riega con la miel de azafrán y un toque de pimienta. Se comen con las manos.',
    ],
  },
  {
    id: 'r2',
    title: 'Elixir de chocolate negro, canela y cardamomo',
    ingredients: ['Chocolate negro 70 %+', 'Leche o bebida vegetal', 'Canela en rama', 'Cardamomo', 'Una pizca de chile'],
    steps: [
      'Calienta la leche con la canela y dos vainas de cardamomo abiertas.',
      'Retira las especias y funde el chocolate removiendo despacio.',
      'Añade una pizca de chile y sirve en una sola taza para compartir.',
    ],
  },
  {
    id: 'r3',
    title: 'Cata a ciegas',
    ingredients: ['Chocolate negro', 'Higos', 'Miel', 'Fresas', 'Chile o pimienta'],
    steps: [
      'Quien recibe se pone el antifaz.',
      'Ofrece cada sabor en orden: dulce, ácido, intenso, picante.',
      'Antes de cada bocado, describe el aroma; después, deja que tu pareja adivine.',
    ],
  },
]
