// Manual de Cyclonomy (página «Cómo funciona»): secciones con apartados desplegables. En español y en inglés; los
// idiomas peninsulares ven el español y el resto, el inglés.
import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

export type ManualItem = { q: string; a: string[] };
export type ManualSection = { icon: ComponentProps<typeof Ionicons>['name']; title: string; items: ManualItem[] };

const ES: ManualSection[] = [
  {
    icon: 'flag-outline', title: 'Primeros pasos',
    items: [
      { q: '¿Qué es Cyclonomy?', a: [
        'Un fantasy de ciclismo: fichas ciclistas reales, los inscribes en las carreras y sumas puntos con sus resultados. Gana quien más puntos acumule en la temporada.'] },
      { q: 'Crear una liga o unirte a una', a: [
        'Crea la tuya y elige sus parámetros, o entra en otra con su código o su enlace. El país de tu equipo no se puede cambiar después.',
        'Puedes estar en varias ligas: cada una tiene su equipo, su dinero y su clasificación.'] },
      { q: 'Con qué empiezas', a: [
        '8.000.000 € y 20 ciclistas al azar que suman unos 5.000.000 €.'] },
      { q: 'Las pantallas', a: [
        'Inicio: tu puesto, las noticias de la liga y las carreras de hoy y las próximas.',
        'Mercado: ciclistas del día, ventas de otros jugadores y ofertas.',
        'Mi plantilla: tus ciclistas, con su valor, sus puntos y su cláusula.',
        'Clasificación: la general y la de la semana.',
        'Calendario: todas las carreras, con sus etapas y resultados.',
        'Ciclistas: el ranking completo. En el móvil se abre desde Inicio.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'La liga y sus parámetros',
    items: [
      { q: 'Sistema de puntuación', a: [
        'Cyclonomy: el del juego. El WorldTour se divide en WT A (las 14 carreras más importantes) y WT B (el resto).',
        'UCI: el baremo oficial del ranking mundial.',
        'Se elige al crear la liga y no se puede cambiar. Las tablas de puntos están en la normativa.'] },
      { q: 'Profundidad del calendario', a: [
        '· WT completo: todo el WorldTour, el Mundial y el Campeonato de Europa.',
        '· Hasta .Pro: lo anterior más las carreras .Pro.',
        '· Hasta .1: lo anterior más las carreras .1.'] },
      { q: 'Plantilla, mercado y clausulazos', a: [
        'El administrador decide el máximo de ciclistas por equipo (de 20 a 40), cuántos salen al mercado cada día (de 1 a 30), a qué hora y si hay clausulazos.',
        'Puede cambiarlo cuando quiera desde la normativa, en «Gestión de la liga».'] },
      { q: 'Gestionar la liga', a: [
        'Los administradores pueden anular traspasos, dar dinero, nombrar a otros administradores y expulsar jugadores.',
        'Al anular un traspaso, el ciclista vuelve a su equipo anterior o queda libre y se devuelve el dinero. Los puntos ya conseguidos no cambian.',
        'Solo el creador puede borrar la liga, quitar administradores o expulsar a uno.'] },
      { q: 'Reparto de dinero', a: [
        'Cada lunes cobras 1.000 € por cada punto de la semana anterior.',
        'El administrador puede añadir premios de la semana: un importe para el 1.º, el 2.º, etc. de la clasificación semanal. Un equipo sin puntos esa semana no cobra premio, y los empatados cobran lo mismo.',
        'También puede activar la compensación por desventaja: cada lunes, todos los equipos menos el primero cobran 100 € por cada punto que les saca el líder de la general.'] },
      { q: 'Invitar a otros', a: [
        'Comparte el código o el enlace de la liga. El administrador puede generar un código nuevo para anular el anterior.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'Calendario e inscripciones',
    items: [
      { q: 'El calendario', a: [
        'Cada categoría tiene su color. Las vueltas se ven como una línea y las clásicas, como un punto.',
        'Toca un día para ver sus carreras y una carrera para ver sus etapas y resultados.'] },
      { q: 'Inscribir ciclistas', a: [
        'Solo puntúan los ciclistas que inscribes. Puedes cambiarlos hasta que empieza la primera etapa.',
        'Máximo de inscritos: 8 en Tour, Giro, Vuelta y Mundial; 7 en el resto del WorldTour y en el Campeonato de Europa; 6 en .Pro y .1; 3 en las contrarrelojes de los campeonatos.'] },
      { q: 'Si no te inscribes', a: [
        'El sistema elige por ti entre tus ciclistas de la lista de salida: primero los que más puntos llevan y, si empatan, los de más valor.'] },
      { q: 'Si un ciclista cambia de equipo', a: [
        'En las carreras ya cerradas sigue puntuando para su antiguo dueño. En las abiertas sale de su inscripción y el nuevo dueño ya puede inscribirlo.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'Puntuación',
    items: [
      { q: 'Cómo puntúa un ciclista', a: [
        '· Clásicas: por su puesto.',
        '· Vueltas: por su puesto en cada etapa, por cada día de líder y por la general final.',
        '· Puntos y montaña: por la clasificación final. Con el sistema Cyclonomy, en Tour, Giro y Vuelta también por cada día con el maillot.',
        'Los puntos dependen de la categoría de la carrera y del sistema de la liga.'] },
      { q: 'Compañeros del ganador', a: [
        'Solo con el sistema Cyclonomy: los compañeros del ganador de una etapa, una clásica o la general final se llevan el 10 % de sus puntos.',
        'En Tour, Giro y Vuelta, los del podio final se llevan el 10 %, el 7 % y el 5 %.'] },
      { q: 'Contrarreloj por equipos', a: [
        'Cada corredor se lleva la quinta parte de los puntos del puesto de su equipo. El líder del día cuenta aparte.'] },
      { q: 'Cuándo se suman', a: [
        'Al cargarse los resultados oficiales, un rato después de la llegada. En cada etapa ves lo que ha sumado cada equipo.'] },
      { q: 'Clasificación de la liga', a: [
        'La general suma toda la temporada; la semanal va de lunes a domingo.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Mercado y fichajes',
    items: [
      { q: 'El mercado diario', a: [
        'Cada día salen ciclistas libres y se cierran los del anterior. Puja a ciegas desde su valor: gana la más alta y, si empatan, la primera.',
        'Puedes cambiar o retirar tu puja hasta el cierre. Los fichajes llegan al cerrar y ya se pueden inscribir.'] },
      { q: 'Cuánto puedes gastar', a: [
        'Tu saldo más la deuda permitida (el 20 % del valor de tu plantilla), menos tus pujas en curso.'] },
      { q: 'Vender un ciclista', a: [
        'Sale al mercado 48 horas y se lo lleva la puja más alta. Si no hay pujas, sigue siendo tuyo.',
        '12 horas antes del cierre, el juego te ofrece su valor ±10 %: si aceptas, cobras y se va al momento.',
        'Puedes retirarlo antes del cierre.'] },
      { q: 'Ofertas a otros jugadores', a: [
        'Haz una oferta desde la plantilla de otro jugador: tiene 48 horas para responder. Si acepta, se paga y el ciclista es tuyo al momento.'] },
      { q: 'Histórico', a: [
        'Todos los movimientos de la liga, con filtro por jugador.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Cláusulas y blindajes',
    items: [
      { q: 'La cláusula', a: [
        'Es lo que otro jugador tiene que pagarte para llevarse a tu ciclista. Empieza en el 130 % de lo que pagaste o de su valor de mercado, lo que sea mayor.'] },
      { q: 'Subirla o bajarla', a: [
        'Escribes la cantidad que quieras, desde el 130 % y sin máximo. Subirla cuesta la mitad de la subida; bajarla te devuelve un cuarto de la bajada.'] },
      { q: 'Pagar una cláusula (clausulazo)', a: [
        'El dinero va a su dueño y el ciclista es tuyo al momento.',
        'No se puede los domingos de 14:00 a 24:00 ni si la liga los tiene desactivados.'] },
      { q: 'Blindar un ciclista', a: [
        'Cuesta el 8 % de su valor y dura toda la semana siguiente. Si pagan su cláusula, cobras al momento, pero sigue contigo y puntúa para ti hasta el lunes de después.'] },
    ],
  },
  {
    icon: 'wallet-outline', title: 'Dinero y deuda',
    items: [
      { q: 'Ingresos y gastos', a: [
        'Ganas dinero con el reparto semanal, las ventas, las cláusulas que te pagan y al bajar las tuyas.',
        'Lo gastas en fichajes, ofertas, cláusulas y blindajes.'] },
      { q: 'Saldo negativo', a: [
        'Puedes endeudarte hasta el 20 % del valor de tu plantilla. Si el lunes a las 00:00 estás en negativo, no puntúas en toda la semana.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'Valor de mercado',
    items: [
      { q: 'De qué depende', a: [
        'De los puntos del último año y, un poco, de la edad: los jóvenes valen más.',
        'Los fichajes y clausulazos lo suben; las ventas al juego lo bajan.'] },
      { q: 'Cómo cambia', a: [
        'Se actualiza cada día y se mueve como mucho un 5 %. En la ficha de cada ciclista tienes la gráfica.'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Ciclistas',
    items: [
      { q: 'La ficha', a: [
        'Su valor, sus puntos, sus resultados, su dueño y su cláusula. Si es tuyo, desde ahí lo vendes, lo blindas o cambias su cláusula.'] },
      { q: 'Buscar y filtrar', a: [
        'Busca por nombre o equipo y filtra por propietario y valor de mercado.',
        'En la web también puedes ordenar por puntos, forma, precio o crecimiento.'] },
    ],
  },
];

const EN: ManualSection[] = [
  {
    icon: 'flag-outline', title: 'Getting started',
    items: [
      { q: 'What is Cyclonomy?', a: [
        'A cycling fantasy game: sign real riders, enter them in races and score with their results. Whoever has the most points at the end of the season wins.'] },
      { q: 'Creating or joining a league', a: [
        'Create your own and choose its settings, or join another with its code or link. Your team’s country can’t be changed later.',
        'You can be in several leagues: each has its own team, money and standings.'] },
      { q: 'What you start with', a: [
        '€8,000,000 and 20 random riders worth around €5,000,000 in total.'] },
      { q: 'The screens', a: [
        'Home: your position, league news, and today’s and upcoming races.',
        'Market: today’s riders, other players’ sales and offers.',
        'My squad: your riders, with their value, points and release clause.',
        'Standings: overall and weekly.',
        'Calendar: every race, with its stages and results.',
        'Riders: the full ranking. On mobile, open it from Home.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'The league and its settings',
    items: [
      { q: 'Scoring system', a: [
        'Cyclonomy: the game’s own. The WorldTour is split into WT A (the 14 biggest races) and WT B (the rest).',
        'UCI: the official world ranking scale.',
        'It is chosen when creating the league and can’t be changed. The points tables are in the league rules.'] },
      { q: 'Calendar depth', a: [
        '· Full WT: the whole WorldTour, the Worlds and the European Championships.',
        '· Up to .Pro: the above plus .Pro races.',
        '· Up to .1: the above plus .1 races.'] },
      { q: 'Squad, market and release clauses', a: [
        'The admin sets the maximum riders per team (20 to 40), how many come up on the market each day (1 to 30), at what time, and whether release clauses can be paid.',
        'These can be changed at any time from the league rules, under “Manage league”.'] },
      { q: 'Managing the league', a: [
        'Admins can undo transfers, give money, appoint other admins and remove players.',
        'When a transfer is undone, the rider goes back to their previous team or becomes free, and the money is returned. Points already earned do not change.',
        'Only the creator can delete the league, or remove admins from their role or from the league.'] },
      { q: 'Prize money', a: [
        'Every Monday you get €1,000 for each point scored the previous week.',
        'The admin can add weekly prizes: an amount for 1st, 2nd and so on in the weekly standings. A team with no points that week gets no prize, and tied teams get the same.',
        'The admin can also turn on catch-up money: every Monday, every team except the first gets €100 for each point it trails the overall leader by.'] },
      { q: 'Inviting others', a: [
        'Share the league code or link. The admin can generate a new code to cancel the old one.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'Calendar and entries',
    items: [
      { q: 'The calendar', a: [
        'Each category has its own colour. Stage races are a line and one-day races a dot.',
        'Tap a day to see its races, and a race to see its stages and results.'] },
      { q: 'Entering riders', a: [
        'Only the riders you enter score. You can change them until the first stage starts.',
        'Maximum entries: 8 in the Tour, Giro, Vuelta and Worlds; 7 in the rest of the WorldTour and the European Championships; 6 in .Pro and .1 races; 3 in championship time trials.'] },
      { q: 'If you don’t enter', a: [
        'The system picks for you among your riders on the start list: those with the most points first and, if tied, the most valuable.'] },
      { q: 'If a rider changes team', a: [
        'In races already closed he keeps scoring for his former owner. In open ones he leaves that entry and the new owner can enter him right away.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'Scoring',
    items: [
      { q: 'How a rider scores', a: [
        '· One-day races: by position.',
        '· Stage races: by position in each stage, for each day leading and by the final GC.',
        '· Points and mountains: by the final classification. With the Cyclonomy system, in the Tour, Giro and Vuelta also for each day in the jersey.',
        'Points depend on the race category and the league’s system.'] },
      { q: 'The winner’s teammates', a: [
        'Cyclonomy system only: teammates of the winner of a stage, a one-day race or the final GC get 10% of the winner’s points.',
        'In the Tour, Giro and Vuelta, those of the final podium get 10%, 7% and 5%.'] },
      { q: 'Team time trials', a: [
        'Each rider gets a fifth of the points for his team’s position. The day’s leader is counted separately.'] },
      { q: 'When points are added', a: [
        'When the official results are loaded, some time after the finish. Each stage shows what every team scored.'] },
      { q: 'League standings', a: [
        'The overall adds up the whole season; the weekly runs from Monday to Sunday.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Market and transfers',
    items: [
      { q: 'The daily market', a: [
        'Every day free riders come up and the previous ones close. Bid blind from his value: the highest wins and, if tied, the earliest.',
        'You can change or withdraw your bid until the close. Signings arrive then and can be entered right away.'] },
      { q: 'How much you can spend', a: [
        'Your balance plus the allowed debt (20% of your squad value), minus your open bids.'] },
      { q: 'Selling a rider', a: [
        'He goes on the market for 48 hours and the highest bid takes him. With no bids, he stays yours.',
        '12 hours before the close the game offers you his value ±10%: accept and you get paid and he leaves at once.',
        'You can withdraw him before the close.'] },
      { q: 'Offers to other players', a: [
        'Make an offer from another player’s squad: they have 48 hours to answer. If accepted, it is paid and the rider is yours at once.'] },
      { q: 'History', a: [
        'Every move in the league, with a filter by player.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Release clauses and locks',
    items: [
      { q: 'The release clause', a: [
        'What another player has to pay you to take your rider. It starts at 130% of what you paid or of his market value, whichever is higher.'] },
      { q: 'Raising or lowering it', a: [
        'Enter any amount you like, from 130% with no maximum. Raising it costs half the increase; lowering it refunds a quarter of the decrease.'] },
      { q: 'Paying a release clause', a: [
        'The money goes to the owner and the rider is yours at once.',
        'Not possible on Sundays from 14:00 to 24:00, or if the league has them turned off.'] },
      { q: 'Locking a rider', a: [
        'It costs 8% of his value and lasts the whole following week. If his clause is paid, you get the money at once, but he stays and scores for you until the Monday after.'] },
    ],
  },
  {
    icon: 'wallet-outline', title: 'Money and debt',
    items: [
      { q: 'Income and spending', a: [
        'You earn from the weekly prize money, sales, clauses paid to you and lowering your own.',
        'You spend on signings, offers, clauses and locks.'] },
      { q: 'Negative balance', a: [
        'You can go into debt up to 20% of your squad value. If you are in the red on Monday at 00:00, you don’t score all week.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'Market value',
    items: [
      { q: 'What it depends on', a: [
        'On the last year’s points and, slightly, on age: young riders are worth more.',
        'Signings and release clauses push it up; sales to the game bring it down.'] },
      { q: 'How it changes', a: [
        'It updates daily and moves 5% at most. Each rider’s page has the chart.'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Riders',
    items: [
      { q: 'The rider page', a: [
        'His value, points, results, owner and release clause. If he is yours, sell him, lock him or change his clause from there.'] },
      { q: 'Searching and filtering', a: [
        'Search by name or team and filter by owner and market value.',
        'On the web you can also sort by points, form, price or growth.'] },
    ],
  },
];

/** El manual en el idioma más cercano: español para los peninsulares, inglés para el resto */
export function manualFor(lang: string): ManualSection[] {
  return ['es', 'ca', 'eu', 'gl'].includes(lang) ? ES : EN;
}
