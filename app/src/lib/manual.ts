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
        'Un fantasy de ciclismo: diriges un equipo de ciclistas profesionales reales, los fichas y los vendes en un mercado compartido con tus amigos y sumas puntos con sus resultados reales en las carreras del calendario UCI.',
        'Gana quien más puntos acumula a lo largo de la temporada en su liga.'] },
      { q: 'Crear una cuenta', a: [
        'Puedes registrarte con tu correo y una contraseña o con tu cuenta de Google. Si usas el correo, te llegará un código para confirmarlo.',
        'Desde tu perfil puedes cambiar tu nombre, tu foto, el idioma (17 disponibles), el tema claro u oscuro y los datos de acceso.'] },
      { q: 'Crear una liga o unirte a una', a: [
        'Al crear una liga eliges su nombre y sus parámetros (sistema de puntuación, calendario, mercado, clausulazos y reparto de dinero). Quien la crea es su administrador.',
        'Para entrar en una liga de otro necesitas su código de invitación o su enlace. Al unirte eliges el nombre de tu equipo y tu país, y el país no se puede cambiar después.',
        'Puedes estar en varias ligas a la vez; cada una es independiente, con su propio equipo, dinero y clasificación.'] },
      { q: 'Con qué empiezas', a: [
        'Cada jugador empieza con 8.000.000 € de saldo y 16 ciclistas al azar que suman alrededor de 4.000.000 € de valor.',
        'A partir de ahí, todo depende de lo que fiches, vendas e inscribas en cada carrera.'] },
      { q: 'Las pantallas de la app', a: [
        'Inicio: tu puesto y tus puntos, las noticias de la liga, los mejores ciclistas, las carreras de hoy y las próximas.',
        'Mercado: los ciclistas que salen cada día, las ventas de otros jugadores y tus ofertas.',
        'Mi plantilla: tus ciclistas con su valor, sus puntos, su cláusula y sus avisos.',
        'Clasificación: la general y la de la semana. Calendario: todas las carreras del año, con sus etapas, inscripciones y resultados.',
        'En la barra superior tienes tu foto (abre tu perfil), tu equipo, tu puesto y tu dinero.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'La liga y sus parámetros',
    items: [
      { q: 'Sistema de puntuación', a: [
        'Cyclonomy: el sistema propio del juego, con sus categorías. El WorldTour se divide en WT A (las 14 carreras WorldTour más importantes: Strade Bianche, París-Niza, Tirreno, Catalunya…) y WT B (el resto).',
        'UCI: el baremo oficial de la UCI, con los mismos puntos que el ranking mundial, también por etapa y por liderar la general.',
        'Se elige al crear la liga y no se puede cambiar después. En la ficha de normativa de la liga ves la tabla completa de puntos de cada categoría.'] },
      { q: 'Profundidad del calendario', a: [
        'Decide qué carreras cuentan en la liga:',
        '· WT de primer nivel: Tour, Giro, Vuelta, Monumentos, WT A y Mundial.',
        '· WT completo: todo el WorldTour, más los campeonatos continentales y nacionales.',
        '· Hasta .Pro: lo anterior más las carreras .Pro.',
        '· Hasta .1: todo el calendario hasta las carreras .1.'] },
      { q: 'Plantilla y mercado', a: [
        'Máximo de ciclistas por equipo (22 por defecto): no puedes fichar si ya tienes el máximo.',
        'Ciclistas nuevos en el mercado cada día y hora a la que se actualiza (por defecto, 10 ciclistas a las 08:00).'] },
      { q: 'Clausulazos', a: [
        'El administrador puede activarlos o desactivarlos. Con ellos activados puedes pagar la cláusula de un ciclista de otro jugador para quedártelo (ver la sección «Cláusulas, clausulazos y blindajes»).'] },
      { q: 'Reparto de dinero', a: [
        'Cada lunes la liga paga a cada jugador por la semana anterior, según el modo elegido:',
        '· Por punto: una cantidad fija por cada punto conseguido en la semana (por defecto, 200 € por punto).',
        '· Por puesto: una cantidad según tu puesto en la clasificación de la semana.',
        '· Mixto: una parte por punto y otra por puesto.'] },
      { q: 'Invitar a otros y cambiar parámetros', a: [
        'Desde la normativa de la liga compartes el código o el enlace de invitación, o generas un código nuevo si quieres que el anterior deje de valer.',
        'El administrador puede editar los parámetros de la liga desde esa misma pantalla, salvo el sistema de puntuación.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'Calendario e inscripciones',
    items: [
      { q: 'Las carreras y sus categorías', a: [
        'Cada carrera tiene una categoría, con su color en el calendario: Tour de Francia, Grandes Vueltas (Giro y Vuelta), Monumentos, Mundial, WT A, WT B, continentales, nacionales, .Pro y .1.',
        'En el calendario las vueltas por etapas se ven como una línea que cruza sus días y las clásicas como un punto. Tocando un día ves sus carreras; tocando una carrera, sus etapas y sus resultados.'] },
      { q: 'Inscribir ciclistas en una carrera', a: [
        'Para puntuar en una carrera tienes que inscribir a tus ciclistas en ella. Cada categoría tiene un máximo de inscritos: 8 en el Tour, Giro, Vuelta y Mundial; 7 en Monumentos, WorldTour y continentales; 6 en nacionales, .Pro y .1; 3 en las contrarrelojes de los campeonatos.',
        'La inscripción cierra cuando empieza la primera etapa. Mientras está abierta puedes cambiarla cuantas veces quieras.',
        'Conviene inscribir a ciclistas que estén en la lista de salida: el que no corre, no puntúa.'] },
      { q: 'Si no te inscribes', a: [
        'Al cerrar la inscripción, si no te has inscrito, el sistema lo hace por ti: elige de tu plantilla a los ciclistas que están en la lista de salida, primero los que más puntos llevan en la temporada y después por valor.'] },
      { q: 'Ciclistas que llegan o se van', a: [
        'Un ciclista que acabas de fichar se puede inscribir en cuanto llega a tu plantilla.',
        'Si un ciclista cambia de equipo con la inscripción de una carrera ya cerrada en la que estaba inscrito, sigue puntuando en ella para su antiguo dueño.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'Puntuación',
    items: [
      { q: 'Cómo puntúa un ciclista', a: [
        'Los puntos salen de los resultados oficiales de cada carrera:',
        '· Clásicas: según el puesto en la carrera.',
        '· Vueltas por etapas: según el puesto en cada etapa, más los puntos de líder de la general de cada día y de los maillots de puntos y montaña de cada día, y al final, la general final y las clasificaciones finales de puntos y montaña.',
        'Cuántos puntos da cada puesto depende de la categoría de la carrera y del sistema de la liga; las tablas completas están en la normativa de la liga.'] },
      { q: 'Puntos para los compañeros del ganador', a: [
        'Los compañeros de equipo del ganador de una etapa o una clásica, y de la general final, se llevan cada uno el 10 % de los puntos del ganador.',
        'En el Tour, el Giro y la Vuelta, los compañeros del podio final se llevan el 10 %, el 7 % y el 5 % de los puntos del 1.º, el 2.º y el 3.º.'] },
      { q: 'Tus puntos', a: [
        'Sumas los puntos de los ciclistas que tenías inscritos en cada carrera. Los ciclistas no inscritos no te dan puntos aunque ganen.',
        'Los puntos de cada etapa se calculan cuando llegan sus resultados, normalmente poco después de terminar. En «Hoy en carrera» y en la ficha de cada etapa ves cuántos ha sumado cada equipo de la liga.'] },
      { q: 'Clasificación de la liga', a: [
        'La general suma todos tus puntos de la temporada; la de la semana, solo los de la semana en curso (de lunes a domingo).',
        'Tu puesto lo ves con un maillot: amarillo el líder, plata el 2.º y bronce el 3.º.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Mercado y fichajes',
    items: [
      { q: 'El mercado diario', a: [
        'Cada día, a la hora fijada por la liga, salen ciclistas libres nuevos al mercado y se cierran los del día anterior.',
        'Para ficharlos se puja a ciegas: nadie ve tu cantidad. El mínimo es su valor de mercado. Gana la puja más alta y, si dos empatan, la que se hizo antes.',
        'Puedes cambiar o retirar tu puja hasta el cierre. Los fichajes llegan a tu plantilla al cerrar el mercado y ya se pueden inscribir.'] },
      { q: 'Cuánto puedes gastar', a: [
        '«Puedes gastar» es tu saldo más lo que puedes endeudarte (hasta el 20 % del valor de tu plantilla), descontando lo que ya tienes comprometido en pujas.'] },
      { q: 'Vender un ciclista', a: [
        'Si pones un ciclista a la venta, sale al mercado durante 48 horas y los demás jugadores pueden pujar a ciegas por él (mínimo, su valor).',
        '12 horas antes del cierre el juego te ofrece su valor ±10 %, y puedes aceptarlo hasta el cierre: el ciclista se va y cobras en el momento.',
        'Si hay pujas, gana la más alta y el ciclista cambia de dueño al cierre. Si no hay pujas ni aceptas la oferta del juego, sigue siendo tuyo.',
        'Puedes quitarlo de la venta antes del cierre; las pujas recibidas se anulan.'] },
      { q: 'Ofertas a otros jugadores', a: [
        'Desde la plantilla de otro jugador puedes hacer una oferta por cualquiera de sus ciclistas. Su dueño tiene 48 horas para aceptarla o rechazarla.',
        'Las ofertas que recibes y las que has hecho aparecen en el mercado.'] },
      { q: 'Historial de movimientos', a: [
        'En «Histórico» ves todos los fichajes, compras, clausulazos y ventas al juego de la liga, y puedes filtrarlos por jugador.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Cláusulas, clausulazos y blindajes',
    items: [
      { q: 'La cláusula de cada ciclista', a: [
        'Cada ciclista tiene una cláusula: el precio que otro jugador tiene que pagarte para llevárselo.',
        'La base es lo que pagaste por él o, si su valor de mercado es mayor, su valor de mercado (se actualiza cada día). Al ficharlo, la cláusula es el 130 % de esa base.'] },
      { q: 'Subir o bajar la cláusula', a: [
        'Puedes cambiarla de 1 en 1 %, hasta el 700 % de la base.',
        'Subirla cuesta la mitad de lo que sube y bajarla te devuelve un cuarto de lo que baja.'] },
      { q: 'Pagar la cláusula (clausulazo)', a: [
        'Si la liga los tiene activados, puedes pagar la cláusula de un ciclista de otro jugador. El dinero va a su dueño y el ciclista pasa a tu plantilla en el momento, listo para inscribirlo.',
        'En las carreras con la inscripción ya cerrada donde estaba inscrito, sigue puntuando para su antiguo dueño.',
        'Los clausulazos están cerrados los domingos de 14:00 a 24:00.'] },
      { q: 'Blindar un ciclista', a: [
        'Puedes blindar a un ciclista para la semana siguiente pagando el 8 % de su valor de mercado (se paga durante la semana anterior).',
        'Esa semana pueden pagar igualmente su cláusula y tú cobras en el momento, pero el ciclista se queda contigo, sigue puntuando para ti y no pasa al equipo del fichador hasta el lunes siguiente.'] },
      { q: 'Avisos en la plantilla', a: [
        'Junto al nombre de cada ciclista aparecen iconos: el que llega o se va el lunes, el que está a la venta, el que está blindado esta semana o la siguiente y el que tiene una oferta del juego.'] },
    ],
  },
  {
    icon: 'wallet-outline', title: 'Dinero, deuda y sanciones',
    items: [
      { q: 'De dónde sale y a dónde va el dinero', a: [
        'Entra dinero por el reparto semanal de la liga, por las ventas, por los clausulazos que te pagan y por bajar cláusulas.',
        'Sale por los fichajes, las ofertas aceptadas, los clausulazos que pagas, subir cláusulas y blindar ciclistas.'] },
      { q: 'Deuda', a: [
        'Puedes quedarte en negativo hasta el 20 % del valor de tu plantilla. Tu saldo aparece en rojo cuando es negativo.'] },
      { q: 'Sanción por saldo negativo', a: [
        'Si el lunes a las 00:00 tu saldo es negativo, no puntúas en toda esa semana: tus ciclistas corren, pero sus puntos no cuentan para ti.',
        'Para evitarlo, vende o deja de pujar y vuelve a positivo antes del lunes.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'Valor de mercado',
    items: [
      { q: 'Cómo se calcula', a: [
        'El valor de cada ciclista depende de los puntos que consigue: cuantos más puntos, más vale. También cuenta la edad: los jóvenes valen algo más y los veteranos, algo menos.',
        'Al empezar la temporada sale de los puntos de la temporada anterior, que van pesando menos a medida que avanza el año y se suman los de la nueva.'] },
      { q: 'Cómo cambia cada día', a: [
        'Cada día el valor se acerca un poco al que le corresponde por sus puntos, como mucho un 5 % al día: sube tras buenos resultados y baja si pasa tiempo sin puntuar.',
        'Los movimientos del mercado también influyen: si muchos jugadores lo fichan o pagan su cláusula, sube; si lo venden al juego, baja.'] },
      { q: 'Dónde verlo', a: [
        'En el mercado y en tu plantilla, una flecha indica si su valor ha subido, bajado o se mantiene en la última semana.',
        'En la ficha de cada ciclista tienes la gráfica de su valor (3 días, 1 semana, 1 mes, 3 meses o todo).'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Ciclistas y ranking',
    items: [
      { q: 'La ficha de un ciclista', a: [
        'Tiene su equipo, su edad, su valor, sus puntos de la temporada, su dueño en la liga y su cláusula, la gráfica de su valor y sus resultados.',
        'Si es tuyo, desde ahí lo gestionas: venderlo, cambiar su cláusula o blindarlo. Si es de otro, puedes ver su plantilla, hacerle una oferta o pagar su cláusula.'] },
      { q: 'Ranking de ciclistas', a: [
        'Todos los ciclistas del juego ordenados por sus puntos de la temporada. El puesto que ves es siempre el del ranking completo, aunque filtres.',
        'Buscador: escribe el nombre de un ciclista o de su equipo profesional (no importan las tildes ni las mayúsculas) y la lista se filtra al momento.',
        'Propietario: muestra todos, solo los libres (sin dueño en la liga, los que pueden salir en el mercado), solo los tuyos o los de un jugador concreto de la liga.',
        'Valor de mercado: con la barra de dos extremos eliges un rango de valor (desde, hasta o entre dos cifras) para encontrar oportunidades que encajen en tu presupuesto.',
        'Los filtros se combinan entre sí, y tocando cualquier ciclista abres su ficha.'] },
    ],
  },
];

const EN: ManualSection[] = [
  {
    icon: 'flag-outline', title: 'Getting started',
    items: [
      { q: 'What is Cyclonomy?', a: [
        'A cycling fantasy game: you run a team of real professional riders, buy and sell them on a market shared with your friends, and score points from their real results in the races of the UCI calendar.',
        'Whoever gathers the most points over the season in their league wins.'] },
      { q: 'Creating an account', a: [
        'You can sign up with your email and a password or with your Google account. With email, you will receive a code to confirm it.',
        'From your profile you can change your name, photo, language (17 available), light or dark theme and sign-in details.'] },
      { q: 'Creating or joining a league', a: [
        'When you create a league you choose its name and settings (scoring system, calendar, market, release clauses and prize money). Its creator is the league admin.',
        "To join someone else's league you need its invite code or link. When joining you pick your team name and your country; the country can't be changed later.",
        'You can be in several leagues at once; each one is independent, with its own team, money and standings.'] },
      { q: 'What you start with', a: [
        'Every player starts with a €8,000,000 balance and 16 random riders worth around €4,000,000 in total.',
        'From there, everything depends on who you sign, sell and enter in each race.'] },
      { q: 'The screens', a: [
        'Home: your position and points, league news, top riders, today’s and upcoming races.',
        'Market: the riders coming up each day, other players’ sales and your offers.',
        'My squad: your riders with their value, points, release clause and notices.',
        'Standings: overall and weekly. Calendar: every race of the year, with stages, entries and results.',
        'The top bar shows your photo (opens your profile), your team, your position and your money.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'The league and its settings',
    items: [
      { q: 'Scoring system', a: [
        'Cyclonomy: the game’s own system and categories. The WorldTour is split into WT A (the 14 most important WorldTour races: Strade Bianche, Paris-Nice, Tirreno, Catalunya…) and WT B (the rest).',
        'UCI: the official UCI scale, with the same points as the world ranking, also per stage and for leading the GC.',
        'It is chosen when creating the league and cannot be changed later. The league rules page shows the full points table of each category.'] },
      { q: 'Calendar depth', a: [
        'Decides which races count in the league:',
        '· Top-level WT: Tour, Giro, Vuelta, Monuments, WT A and Worlds.',
        '· Full WT: the whole WorldTour, plus continental and national championships.',
        '· Up to .Pro: the above plus .Pro races.',
        '· Up to .1: the whole calendar down to .1 races.'] },
      { q: 'Squad and market', a: [
        'Maximum riders per team (22 by default): you can’t sign if you already have the maximum.',
        'New riders on the market each day and the time it updates (by default, 10 riders at 08:00).'] },
      { q: 'Release clauses', a: [
        'The admin can turn them on or off. When on, you can pay the release clause of another player’s rider to take him (see “Release clauses and shields”).'] },
      { q: 'Prize money', a: [
        'Every Monday the league pays each player for the previous week, depending on the chosen mode:',
        '· Per point: a fixed amount for each point scored in the week (by default, €200 per point).',
        '· By position: an amount according to your place in the weekly standings.',
        '· Mixed: part per point and part by position.'] },
      { q: 'Inviting others and changing settings', a: [
        'From the league rules you share the invite code or link, or generate a new code so the old one stops working.',
        'The admin can edit the league settings from that same screen, except the scoring system.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'Calendar and entries',
    items: [
      { q: 'Races and categories', a: [
        'Each race has a category with its own colour in the calendar: Tour de France, Grand Tours (Giro and Vuelta), Monuments, Worlds, WT A, WT B, continental, national, .Pro and .1.',
        'In the calendar, stage races are a line across their days and one-day races a dot. Tap a day to see its races; tap a race to see its stages and results.'] },
      { q: 'Entering riders in a race', a: [
        'To score in a race you must enter your riders in it. Each category has a maximum: 8 in the Tour, Giro, Vuelta and Worlds; 7 in Monuments, WorldTour and continental championships; 6 in national, .Pro and .1 races; 3 in championship time trials.',
        'Entries close when the first stage starts. While open you can change them as often as you like.',
        'Enter riders who are on the start list: a rider who doesn’t race doesn’t score.'] },
      { q: 'If you don’t enter', a: [
        'When entries close, if you haven’t entered, the system does it for you: it picks the riders of your squad who are on the start list, those with the most season points first, then by value.'] },
      { q: 'Riders arriving or leaving', a: [
        'A rider you have just signed can be entered as soon as he joins your squad.',
        'If a rider changes team after the entries of a race he was entered in have closed, he keeps scoring there for his former owner.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'Scoring',
    items: [
      { q: 'How a rider scores', a: [
        'Points come from the official results of each race:',
        '· One-day races: by finishing position.',
        '· Stage races: by position in each stage, plus points for leading the GC each day and for the daily points and mountains jerseys, and at the end the final GC and the final points and mountains classifications.',
        'How many points each place gives depends on the race category and the league’s system; the full tables are on the league rules page.'] },
      { q: 'Points for the winner’s teammates', a: [
        'The teammates of the winner of a stage or one-day race, and of the final GC, each get 10% of the winner’s points.',
        'In the Tour, Giro and Vuelta, the teammates of the final podium get 10%, 7% and 5% of the points of the 1st, 2nd and 3rd.'] },
      { q: 'Your points', a: [
        'You add up the points of the riders you had entered in each race. Riders not entered give you no points, even if they win.',
        'Each stage is scored when its results arrive, usually shortly after the finish. “Racing today” and each stage page show how many points each team in the league scored.'] },
      { q: 'League standings', a: [
        'The overall standings add up all your season points; the weekly ones only the current week (Monday to Sunday).',
        'Your position is shown with a jersey: yellow for the leader, silver for 2nd and bronze for 3rd.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Market and transfers',
    items: [
      { q: 'The daily market', a: [
        'Every day, at the time set by the league, new free riders come up on the market and the previous day’s close.',
        'Bidding is blind: nobody sees your amount. The minimum is the rider’s market value. The highest bid wins and, if two are tied, the earlier one.',
        'You can change or withdraw your bid until the market closes. Signings join your squad when the market closes and can be entered right away.'] },
      { q: 'How much you can spend', a: [
        '“You can spend” is your balance plus what you can borrow (up to 20% of your squad value), minus what you already have committed in bids.'] },
      { q: 'Selling a rider', a: [
        'If you put a rider up for sale, he goes on the market for 48 hours and the other players can bid blind for him (minimum, his value).',
        '12 hours before the close the game offers you his value ±10%, which you can accept until the close: the rider leaves and you get paid at once.',
        'If there are bids, the highest wins and the rider changes owner at the close. With no bids and no accepted game offer, he stays yours.',
        'You can take him off the market before the close; any bids are cancelled.'] },
      { q: 'Offers to other players', a: [
        'From another player’s squad you can make an offer for any of his riders. The owner has 48 hours to accept or reject it.',
        'Offers you receive and make appear on the market.'] },
      { q: 'Transfer history', a: [
        '“History” shows every signing, purchase, release clause and sale to the game in the league, and you can filter it by player.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Release clauses and shields',
    items: [
      { q: 'Each rider’s release clause', a: [
        'Every rider has a release clause: the price another player has to pay you to take him.',
        'The base is what you paid for him or, if his market value is higher, his market value (updated daily). When you sign him, the clause is 130% of that base.'] },
      { q: 'Raising or lowering the clause', a: [
        'You can change it in steps of 1%, up to 700% of the base.',
        'Raising it costs half of the increase and lowering it gives you back a quarter of the decrease.'] },
      { q: 'Paying a release clause', a: [
        'If the league has them on, you can pay the release clause of another player’s rider. The money goes to the owner and the rider joins your squad at once, ready to be entered.',
        'In races whose entries had already closed and he was entered in, he keeps scoring for his former owner.',
        'Release clauses are closed on Sundays from 14:00 to 24:00.'] },
      { q: 'Shielding a rider', a: [
        'You can shield a rider for the following week by paying 8% of his market value (paid during the week before).',
        'That week his clause can still be paid and you get the money at once, but the rider stays with you, keeps scoring for you and only joins the buyer’s team the next Monday.'] },
      { q: 'Notices in your squad', a: [
        'Icons next to each rider’s name show who arrives or leaves on Monday, who is for sale, who is shielded this week or next and who has an offer from the game.'] },
    ],
  },
  {
    icon: 'wallet-outline', title: 'Money, debt and penalties',
    items: [
      { q: 'Where money comes from and goes', a: [
        'Money comes in from the league’s weekly prize money, sales, release clauses paid to you and lowering clauses.',
        'It goes out on signings, accepted offers, release clauses you pay, raising clauses and shielding riders.'] },
      { q: 'Debt', a: [
        'You can go into the red up to 20% of your squad value. Your balance shows in red when it is negative.'] },
      { q: 'Penalty for a negative balance', a: [
        'If your balance is negative on Monday at 00:00, you don’t score for that whole week: your riders race, but their points don’t count for you.',
        'To avoid it, sell or stop bidding and get back into the black before Monday.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'Market value',
    items: [
      { q: 'How it is calculated', a: [
        'Each rider’s value depends on the points he scores: the more points, the more he is worth. Age also counts: young riders are worth a bit more and veterans a bit less.',
        'At the start of the season it comes from the previous season’s points, which weigh less as the year goes on while the new season’s are added.'] },
      { q: 'How it changes each day', a: [
        'Every day the value moves a little towards what his points are worth, at most 5% a day: it rises after good results and falls if he goes a while without scoring.',
        'Market moves also matter: if many players sign him or pay his clause, it rises; if he is sold to the game, it falls.'] },
      { q: 'Where to see it', a: [
        'On the market and in your squad, an arrow shows whether his value went up, down or stayed flat over the last week.',
        'Each rider’s page has the chart of his value (3 days, 1 week, 1 month, 3 months or all).'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Riders and ranking',
    items: [
      { q: 'A rider’s page', a: [
        'It shows his team, age, value, season points, his owner in the league and release clause, the chart of his value and his results.',
        'If he is yours, you manage him from there: sell him, change his clause or shield him. If he belongs to someone else, you can see that squad, make an offer or pay his clause.'] },
      { q: 'Rider ranking', a: [
        'Every rider in the game sorted by season points. The position shown is always the one in the full ranking, even when you filter.',
        'Search: type the name of a rider or of his pro team (accents and capitals don’t matter) and the list filters instantly.',
        'Owner: show everyone, only free riders (no owner in the league, the ones who can appear on the market), only yours or those of a specific player in the league.',
        'Market value: with the two-handle slider pick a value range (from, up to or between two amounts) to find bargains that fit your budget.',
        'Filters combine with each other, and tapping any rider opens his page.'] },
    ],
  },
];

/** El manual en el idioma más cercano: español para los peninsulares, inglés para el resto */
export function manualFor(lang: string): ManualSection[] {
  return ['es', 'ca', 'eu', 'gl'].includes(lang) ? ES : EN;
}
