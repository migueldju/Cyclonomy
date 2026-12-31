// Manual de Cyclonomy (página «Cómo funciona»): secciones con apartados desplegables. En español y en inglés; los
// idiomas peninsulares ven el español y el resto, el inglés.
import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

export type ManualItem = { q: string; a: string[] };
export type ManualSection = { icon: ComponentProps<typeof Ionicons>['name']; title: string; items: ManualItem[] };

const ES: ManualSection[] = [
  {
    icon: 'flag-outline', title: 'Para empezar',
    items: [
      { q: '¿De qué va esto?', a: [
        'Fichas ciclistas de verdad, los llevas a las carreras y sumas puntos según cómo les vaya. Quien más tenga al final de la temporada, gana.'] },
      { q: '¿Cómo entro en una liga?', a: [
        'Si un amigo ya tiene una, pídele el código o el enlace. Si no, crea la tuya y ponla a vuestro gusto.',
        'Elige bien el país de tu equipo, porque luego no se puede cambiar.',
        'Puedes jugar en varias ligas a la vez. En cada una tienes un equipo, un dinero y una clasificación distintos.'] },
      { q: '¿Con qué empiezo?', a: [
        'Con 8.000.000 € y 20 ciclistas que te tocan al azar y que juntos valen unos 5.000.000 €. A partir de ahí, es cosa tuya.'] },
      { q: '¿Dónde está cada cosa?', a: [
        'Inicio: cómo vas, qué se cuece en la liga y qué se corre hoy y los próximos días.',
        'Mercado: los ciclistas del día, lo que venden los demás y las ofertas.',
        'Mi plantilla: tus ciclistas, con lo que valen, sus puntos y su cláusula.',
        'Clasificación: la de toda la temporada y la de la semana.',
        'Calendario: todas las carreras, con sus etapas y resultados.',
        'Ciclistas: el ranking completo. En el móvil se abre desde Inicio.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'Una liga a vuestro gusto',
    items: [
      { q: '¿Qué sistema de puntos elegimos?', a: [
        'Cyclonomy es el nuestro. Divide el WorldTour en dos: WT A, con las 14 carreras más importantes, y WT B, con el resto.',
        'UCI es el del ranking mundial oficial.',
        'Habladlo antes de crear la liga, porque después no se puede cambiar. Las tablas de puntos están en la normativa.'] },
      { q: '¿Cuántas carreras queremos?', a: [
        '· WT completo: todo el WorldTour, el Mundial y el Campeonato de Europa.',
        '· Hasta .Pro: lo anterior y las carreras .Pro.',
        '· Hasta .1: lo anterior y las carreras .1. Para los que no se pierden ni una.'] },
      { q: '¿Qué más se puede ajustar?', a: [
        'El administrador decide cuántos ciclistas caben en cada equipo (de 20 a 40), cuántos salen al mercado cada día (de 1 a 30), a qué hora y si se permiten los clausulazos.',
        'Puede cambiar de idea cuando quiera, desde la normativa, en «Gestión de la liga».'] },
      { q: '¿Qué puede hacer un administrador?', a: [
        'Anular traspasos, dar y quitar dinero y puntos, nombrar a otros administradores y expulsar jugadores.',
        'Si anula un traspaso, se devuelve el dinero y el ciclista vuelve a su equipo de antes o queda libre. Los puntos ya ganados no se tocan.',
        'Los puntos que da o quita cambian la general, pero no la clasificación de la semana.',
        'Borrar la liga, quitar administradores o expulsar a uno solo puede hacerlo quien la creó.'] },
      { q: '¿Cada cuánto se cobra?', a: [
        'Cada lunes, 1.000 € por cada punto de la semana anterior.',
        'Además, el administrador puede repartir cantidades de dinero en función de los resultados de cada semana, puesto por puesto. Quien no haya puntuado se queda sin su parte, y los empatados cobran lo mismo.',
        'También puede activar una ayuda para los que van por detrás: cada lunes, todos menos el primero cobran 100 € por cada punto que les saca el líder.',
        '¿Para qué? Para evitar el efecto bola de nieve: que quien empieza ganando tenga más dinero, fiche mejor y se escape cada vez más.'] },
      { q: '¿Cómo invito a mis amigos?', a: [
        'Mándales el código o el enlace de la liga. Si acaba en manos de quien no debía, el administrador puede crear uno nuevo y el anterior deja de valer.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'Las carreras',
    items: [
      { q: '¿Cómo leo el calendario?', a: [
        'Cada categoría tiene su color. Una línea es una vuelta y un punto, una clásica.',
        'Toca un día para ver qué se corre, y una carrera para ver sus etapas y resultados.'] },
      { q: '¿Cómo llevo a mis ciclistas a una carrera?', a: [
        'Inscribiéndolos: solo puntúan los que apuntes. Puedes cambiar de idea hasta que empiece la primera etapa.',
        'Caben 8 en el Tour, el Giro, la Vuelta y el Mundial; 7 en el resto del WorldTour y en el Campeonato de Europa; 6 en las .Pro y .1; y 3 en las contrarrelojes de los campeonatos.'] },
      { q: '¿Y si se me olvida?', a: [
        'No pasa nada, elegimos por ti entre tus ciclistas que estén en la lista de salida. Van primero los que más puntos llevan y, si empatan, los más caros.'] },
      { q: '¿Y si vendo a un ciclista en plena carrera?', a: [
        'En las carreras que ya han cerrado inscripciones sigue puntuando para ti. En las que siguen abiertas sale de tu equipo y su nuevo dueño ya puede apuntarlo.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'Los puntos',
    items: [
      { q: '¿Cómo puntúa un ciclista?', a: [
        '· En una clásica, por el puesto en que acaba.',
        '· En una vuelta, por su puesto en cada etapa, por cada día de líder y por la general final.',
        '· Por los puntos y la montaña, según la clasificación final. Con el sistema Cyclonomy, en el Tour, el Giro y la Vuelta también suma cada día que lleva el maillot.',
        'Cuánto se lleva depende de la categoría de la carrera y del sistema de tu liga.'] },
      { q: '¿Los gregarios también puntúan?', a: [
        'Con el sistema Cyclonomy, sí. Cuando alguien gana una etapa, una clásica o la general, sus compañeros se llevan el 10 % de sus puntos.',
        'En el Tour, el Giro y la Vuelta también cuentan los del segundo y el tercero de la general: se llevan el 7 % y el 5 %.'] },
      { q: '¿Y en una contrarreloj por equipos?', a: [
        'Cada corredor se lleva una quinta parte de los puntos que le tocan a su equipo. Los del líder del día van aparte.'] },
      { q: '¿Cuándo veo mis puntos?', a: [
        'Un rato después de la llegada, cuando salen los resultados oficiales. En cada etapa puedes ver cuánto ha sumado cada equipo.'] },
      { q: '¿Cómo va la clasificación de la liga?', a: [
        'Hay dos. La general suma toda la temporada; la semanal empieza el lunes y acaba el domingo.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Fichar y vender',
    items: [
      { q: '¿Cómo funciona el mercado?', a: [
        'Cada día salen ciclistas libres y se cierran las pujas del día anterior. Pujas a ciegas, como mínimo por lo que vale: se lo lleva quien más ofrezca y, si hay empate, quien pujó antes.',
        'Hasta el cierre puedes cambiar tu puja o retirarla. Si ganas, el ciclista llega en ese momento y ya puedes inscribirlo.'] },
      { q: '¿Cuánto puedo gastarme?', a: [
        'Lo que tengas, más un poco de deuda (hasta el 20 % de lo que vale tu plantilla) y menos las pujas que ya tengas puestas.',
        'Puedes quedarte en números rojos, pero ojo con los lunes: si a las 00:00 sigues en negativo, no puntúas en toda la semana.'] },
      { q: '¿Cómo vendo a un ciclista?', a: [
        'Lo pones a la venta durante 48 horas y se lo lleva quien más ofrezca. Si nadie puja, se queda contigo.',
        '12 horas antes del cierre, el juego también te hace una oferta, un 10 % arriba o abajo de su valor. Si la aceptas, cobras y se va al momento.',
        'Si te arrepientes, puedes retirarlo antes del cierre.'] },
      { q: '¿Puedo comprarle uno a otro jugador?', a: [
        'Claro. Entra en su plantilla y hazle una oferta: tiene 48 horas para pensárselo. Si acepta, el ciclista es tuyo al momento.'] },
      { q: '¿Se puede ver quién ha fichado a quién?', a: [
        'Sí, en el histórico está todo, y puedes filtrarlo por jugador.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Cláusulas y blindajes',
    items: [
      { q: '¿Qué es la cláusula?', a: [
        'Lo que tiene que pagarte otro jugador para llevarse a tu ciclista sin preguntarte. Todos tus ciclistas tienen una.',
        'Empieza en el 130 % de lo que pagaste por él o de lo que vale, lo que sea más alto. Si su valor sube y supera lo que pagaste, la cláusula sube con él.'] },
      { q: '¿Puedo cambiarla?', a: [
        'Sí, pon la cantidad que quieras a partir de ese 130 %; no hay máximo. Subirla te cuesta la mitad de lo que subas. Si la bajas, recuperas una cuarta parte de lo que bajes.',
        'Por ejemplo, si vale 2.000.000 €, su cláusula empieza en 2.600.000 €. Subirla a 4.000.000 € te cuesta 700.000 €. Si luego la vuelves a dejar como estaba, recuperas 350.000 €.',
        'Si el ciclista cambia de equipo, su cláusula vuelve al 130 %.'] },
      { q: '¿Qué es un clausulazo?', a: [
        'Pagar la cláusula del ciclista de otro. Se hace desde su plantilla, y ni siquiera hace falta que esté de acuerdo.',
        'El dinero va para su dueño y el ciclista es tuyo al momento. Necesitas dinero suficiente y un hueco en la plantilla.',
        'En las carreras que ya han cerrado inscripciones sigue puntuando para su antiguo dueño. En las demás ya puedes inscribirlo tú.'] },
      { q: '¿Cuándo no se pueden pagar?', a: [
        'Los domingos de 14:00 a 24:00, si el ciclista está blindado o si tu liga ha desactivado los clausulazos.'] },
      { q: '¿Hay un máximo de clausulazos?', a: [
        'Por defecto, no. Pero el administrador puede limitar cuántos paga y cuántos recibe cada jugador a la semana, y hacer que solo se pueda pagar uno por semana al mismo rival.',
        'La cuenta empieza de cero cada lunes.'] },
      { q: '¿Cómo funciona el blindaje?', a: [
        'Mientras un ciclista está blindado, nadie puede pagar su cláusula. Cuesta el 8 % de su valor y cubre la semana siguiente entera, de lunes a domingo.',
        'Ojo: si lo blindas un miércoles, la protección empieza el lunes. Hasta entonces todavía te lo pueden quitar.',
        'A cambio, desde que lo blindas su cláusula vale un 10 % más, así que esos días sale más caro quitártelo. Ese 10 % se pierde cuando termina el blindaje.',
        'Dura solo esa semana. Si quieres mantenerlo, vuelve a blindarlo antes de que acabe y seguirá protegido sin interrupción.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'Cuánto vale un ciclista',
    items: [
      { q: '¿Por qué unos valen más que otros?', a: [
        'Sobre todo por los puntos que han hecho en el último año. La edad también cuenta un poco: los jóvenes valen más.',
        'Si está en racha, sube: miramos los últimos 15 días. También sube cuando se acerca una carrera que se le dio bien la temporada anterior.',
        'Los fichajes y los clausulazos lo encarecen, y las ventas al juego lo abaratan.'] },
      { q: '¿Cambia mucho de un día para otro?', a: [
        'Se actualiza cada día, pero nunca se mueve más de un 5 %. Además, los precios suben en general en torno a un 1 % al mes.',
        'En la ficha de cada ciclista tienes la gráfica.'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Conocer a los ciclistas',
    items: [
      { q: '¿Qué veo en su ficha?', a: [
        'Cuánto vale, qué puntos lleva, sus resultados, de quién es y su cláusula. Si es tuyo, desde ahí lo vendes, lo blindas o le cambias la cláusula.'] },
      { q: '¿Cómo encuentro a uno?', a: [
        'Búscalo por su nombre o su equipo, o filtra por dueño y por precio.',
        'En la web también puedes ordenarlos por puntos, forma, precio o crecimiento.'] },
    ],
  },
];

const EN: ManualSection[] = [
  {
    icon: 'flag-outline', title: 'Getting started',
    items: [
      { q: 'What’s this all about?', a: [
        'You sign real riders, take them to races and score points depending on how they do. Whoever has the most at the end of the season wins.'] },
      { q: 'How do I get into a league?', a: [
        'If a friend already has one, ask for the code or the link. If not, create your own and set it up the way you all like.',
        'Choose your team’s country carefully, because you can’t change it later.',
        'You can play in several leagues at once. Each one has its own team, money and standings.'] },
      { q: 'What do I start with?', a: [
        '€8,000,000 and 20 riders dealt to you at random, worth around €5,000,000 between them. From there, it’s up to you.'] },
      { q: 'Where do I find everything?', a: [
        'Home: how you’re doing, what’s going on in the league, and the races today and coming up.',
        'Market: today’s riders, what other players are selling, and offers.',
        'My squad: your riders, with what they’re worth, their points and their release clause.',
        'Standings: the whole season and the current week.',
        'Calendar: every race, with its stages and results.',
        'Riders: the full ranking. On mobile, open it from Home.'] },
    ],
  },
  {
    icon: 'settings-outline', title: 'A league that suits you',
    items: [
      { q: 'Which points system should we pick?', a: [
        'Cyclonomy is our own. It splits the WorldTour in two: WT A, with the 14 biggest races, and WT B, with the rest.',
        'UCI is the one used for the official world ranking.',
        'Talk it over before you create the league, because it can’t be changed afterwards. The points tables are in the league rules.'] },
      { q: 'How many races do we want?', a: [
        '· Full WT: the whole WorldTour, the Worlds and the European Championships.',
        '· Up to .Pro: all of that plus the .Pro races.',
        '· Up to .1: all of that plus the .1 races. For those who never miss one.'] },
      { q: 'What else can we change?', a: [
        'The admin decides how many riders fit in each team (20 to 40), how many come up for sale each day (1 to 30), at what time, and whether release clauses can be paid.',
        'They can change their mind at any time from the league rules, under “Manage league”.'] },
      { q: 'What can an admin do?', a: [
        'Undo transfers, give and take money and points, appoint other admins and remove players.',
        'If they undo a transfer, the money is returned and the rider goes back to his previous team or becomes free. Points already earned stay as they are.',
        'Points they give or take change the overall standings, but not the weekly ones.',
        'Only the person who created the league can delete it, take the admin role away from someone or remove an admin.'] },
      { q: 'When do we get paid?', a: [
        'Every Monday: €1,000 for each point you scored the week before.',
        'The admin can also hand out money based on each week’s results, position by position. If you didn’t score you miss out, and tied teams get the same.',
        'They can turn on some help for those behind, too: every Monday, everyone except the first gets €100 for each point the leader has on them.',
        'Why? To avoid a snowball effect, where whoever starts out winning has more money, signs better riders and pulls further and further ahead.'] },
      { q: 'How do I invite my friends?', a: [
        'Send them the league code or link. If it ends up in the wrong hands, the admin can create a new one and the old one stops working.'] },
    ],
  },
  {
    icon: 'calendar-outline', title: 'The races',
    items: [
      { q: 'How do I read the calendar?', a: [
        'Each category has its own colour. A line is a stage race and a dot is a one-day race.',
        'Tap a day to see what’s on, and a race to see its stages and results.'] },
      { q: 'How do I take my riders to a race?', a: [
        'By entering them: only the ones you enter score. You can change your mind until the first stage starts.',
        'You can take 8 to the Tour, Giro, Vuelta and Worlds; 7 to the rest of the WorldTour and the European Championships; 6 to .Pro and .1 races; and 3 to championship time trials.'] },
      { q: 'What if I forget?', a: [
        'No problem, we’ll choose for you from your riders on the start list. Those with the most points go first and, if tied, the most valuable.'] },
      { q: 'What if I sell a rider in the middle of a race?', a: [
        'In races where entries have closed, he keeps scoring for you. Where they’re still open, he leaves your line-up and his new owner can enter him right away.'] },
    ],
  },
  {
    icon: 'podium-outline', title: 'The points',
    items: [
      { q: 'How does a rider score?', a: [
        '· In a one-day race, by where he finishes.',
        '· In a stage race, by his position in each stage, for each day in the lead and by the final GC.',
        '· For points and mountains, by the final classification. With the Cyclonomy system, in the Tour, Giro and Vuelta he also scores for each day in the jersey.',
        'How much he gets depends on the race category and your league’s system.'] },
      { q: 'Do domestiques score too?', a: [
        'With the Cyclonomy system, yes. When someone wins a stage, a one-day race or the GC, his teammates get 10% of his points.',
        'In the Tour, Giro and Vuelta, the teammates of second and third overall count too: they get 7% and 5%.'] },
      { q: 'And in a team time trial?', a: [
        'Each rider gets a fifth of the points his team earns. Those for the day’s leader are separate.'] },
      { q: 'When do I see my points?', a: [
        'A while after the finish, once the official results are in. Each stage shows what every team scored.'] },
      { q: 'How do the league standings work?', a: [
        'There are two. The overall adds up the whole season; the weekly one starts on Monday and ends on Sunday.'] },
    ],
  },
  {
    icon: 'pricetags-outline', title: 'Buying and selling',
    items: [
      { q: 'How does the market work?', a: [
        'Every day free riders come up for sale and the bids from the day before close. You bid blind, at least what he’s worth: the highest offer gets him and, if there’s a tie, whoever bid first.',
        'You can change or withdraw your bid until the close. If you win, he joins you right then and you can enter him straight away.'] },
      { q: 'How much can I spend?', a: [
        'What you have, plus a bit of debt (up to 20% of what your squad is worth), minus the bids you’ve already placed.',
        'You can go into the red, but watch out for Mondays: if you’re still there at 00:00, you don’t score all week.'] },
      { q: 'How do I sell a rider?', a: [
        'You put him up for sale for 48 hours and the highest bidder gets him. If nobody bids, he stays with you.',
        '12 hours before the close, the game makes you an offer too, up to 10% above or below his value. Accept it and you’re paid and he leaves at once.',
        'If you change your mind, you can withdraw him before the close.'] },
      { q: 'Can I buy one from another player?', a: [
        'Of course. Go to their squad and make an offer: they have 48 hours to think about it. If they accept, he’s yours at once.'] },
      { q: 'Can I see who signed whom?', a: [
        'Yes, it’s all in the history, and you can filter it by player.'] },
    ],
  },
  {
    icon: 'lock-closed-outline', title: 'Release clauses and locks',
    items: [
      { q: 'What is the release clause?', a: [
        'What another player has to pay you to take your rider without asking. Every one of your riders has one.',
        'It starts at 130% of what you paid for him or of what he’s worth, whichever is higher. If his value climbs above what you paid, the clause goes up with it.'] },
      { q: 'Can I change it?', a: [
        'Yes, set any amount you like from that 130% up; there’s no maximum. Raising it costs you half of the increase. If you lower it, you get back a quarter of the decrease.',
        'For example, if he’s worth €2,000,000, his clause starts at €2,600,000. Raising it to €4,000,000 costs you €700,000. If you later put it back where it was, you get €350,000 back.',
        'If the rider changes team, his clause goes back to 130%.'] },
      { q: 'How do I pay someone else’s clause?', a: [
        'From their squad, and they don’t even have to agree.',
        'The money goes to his owner and he’s yours at once. You need enough money and a free spot in your squad.',
        'In races where entries have closed, he keeps scoring for his former owner. You can enter him in the rest right away.'] },
      { q: 'When can’t clauses be paid?', a: [
        'On Sundays from 14:00 to 24:00, if the rider is locked, or if your league has turned clauses off.'] },
      { q: 'Is there a maximum number of clauses?', a: [
        'Not by default. But the admin can limit how many each player pays and receives per week, and allow only one per week against the same rival.',
        'The count starts from zero every Monday.'] },
      { q: 'How does locking work?', a: [
        'While a rider is locked, nobody can pay his clause. It costs 8% of his value and covers the whole following week, Monday to Sunday.',
        'Careful: if you lock him on a Wednesday, the protection starts on Monday. Until then he can still be taken.',
        'In return, his clause is worth 10% more from the moment you lock him, so taking him in those days costs more. That 10% goes away when the lock ends.',
        'It only lasts that week. To keep it going, lock him again before it ends and he’ll stay protected without a gap.'] },
    ],
  },
  {
    icon: 'trending-up-outline', title: 'What a rider is worth',
    items: [
      { q: 'Why are some worth more than others?', a: [
        'Mostly because of the points they’ve scored over the last year. Age counts a little too: young riders are worth more.',
        'If he’s on a roll, his value goes up: we look at the last 15 days. It also goes up as a race he did well in last season gets closer.',
        'Signings and paid clauses make him more expensive, and sales to the game make him cheaper.'] },
      { q: 'Does it change much from one day to the next?', a: [
        'It’s updated every day, but never moves more than 5%. On top of that, prices rise by around 1% a month overall.',
        'You’ll find the chart on each rider’s page.'] },
    ],
  },
  {
    icon: 'search-outline', title: 'Getting to know the riders',
    items: [
      { q: 'What’s on a rider’s page?', a: [
        'What he’s worth, his points, his results, who owns him and his release clause. If he’s yours, you can sell him, lock him or change his clause from there.'] },
      { q: 'How do I find one?', a: [
        'Search by name or team, or filter by owner and price.',
        'On the web you can also sort them by points, form, price or growth.'] },
    ],
  },
];

/** El manual en el idioma más cercano: español para los peninsulares, inglés para el resto */
export function manualFor(lang: string): ManualSection[] {
  return ['es', 'ca', 'eu', 'gl'].includes(lang) ? ES : EN;
}
