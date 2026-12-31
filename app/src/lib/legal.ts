import { LEGAL } from './links';

/** Política de privacidad y condiciones de uso, en español e inglés (el resto de idiomas ve el inglés) */
export interface LegalSection { title: string; text: string[] }
export type LegalDoc = 'privacy' | 'terms';

const who = () => `${LEGAL.owner} (${LEGAL.email})`;

const es: Record<LegalDoc, () => LegalSection[]> = {
  privacy: () => [
    { title: 'Quién es el responsable', text: [`El responsable de tus datos es ${who()}. Escríbenos a ese correo para cualquier duda o petición sobre ellos.`] },
    { title: 'Qué datos guardamos', text: [
      'Tu cuenta: correo, nombre y, si te registras con contraseña, la contraseña cifrada. Si entras con Google, recibimos tu nombre, tu correo y tu foto de perfil.',
      'Tu perfil: la foto o el avatar que elijas.',
      'Tu juego: las ligas en las que estás, el nombre y el país de tu equipo, y lo que haces en él (pujas, ofertas, fichajes, inscripciones y puntos).',
      'Datos técnicos: nuestros proveedores registran datos como la dirección IP para que el servicio funcione y sea seguro.',
      'Tus mensajes: si nos escribes, tu correo y lo que nos cuentes.'] },
    { title: 'Para qué los usamos y con qué base legal', text: [
      'Para que puedas jugar y para los correos de tu cuenta (confirmarla o cambiar la contraseña): es necesario para cumplir las condiciones que aceptas al registrarte. Sin el correo y el nombre no podemos crear la cuenta; la foto es opcional.',
      'Para mantener el juego seguro, evitar abusos y responderte: es nuestro interés legítimo.',
      'No mostramos publicidad, no vendemos tus datos y no usamos herramientas de seguimiento. No tomamos decisiones automatizadas que te afecten fuera del juego.'] },
    { title: 'Quién los ve', text: [
      'Los jugadores registrados pueden ver tu nombre y tu foto. Los de tus ligas ven también tu equipo y tu actividad en ellas, salvo lo que el juego mantiene en secreto, como las pujas abiertas. Tu correo no se muestra a otros jugadores.',
      'Trabajamos con Supabase (base de datos y cuentas, con los datos alojados en Irlanda), Resend (envío de los correos de la cuenta), Netlify (alojamiento de la web) y Google (si entras con tu cuenta de Google y para el correo de contacto).',
      'Las banderas se cargan desde Flagcdn y las fotos de quien entra con Google, desde Google: esos servicios reciben la IP de quien las ve, como en cualquier página con imágenes externas.',
      'Algunos de estos proveedores son de Estados Unidos y pueden tratar datos allí, con las garantías del Reglamento General de Protección de Datos: el Marco de Privacidad de Datos UE-EE. UU. o las cláusulas contractuales tipo de la Comisión Europea. Puedes pedirnos más información sobre ellas.'] },
    { title: 'Cuánto tiempo', text: [
      'Mientras tengas la cuenta. Puedes borrarla cuando quieras desde Perfil → Cuenta y seguridad: se eliminan tu perfil, tus fotos y tus equipos. Si no puedes entrar, pídenoslo por correo. Puede quedar una copia de seguridad durante un tiempo limitado.'] },
    { title: 'Tus derechos', text: [
      `Puedes pedir acceder a tus datos, corregirlos, borrarlos, limitar u oponerte a su uso, o llevártelos, escribiendo a ${LEGAL.email}. Te responderemos en un mes como máximo. Si crees que no los tratamos bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).`] },
    { title: 'Datos de los ciclistas', text: [
      `El juego usa datos profesionales y públicos de ciclistas: nombre, nacionalidad, fecha de nacimiento, equipo y resultados. Vienen de webs públicas de resultados y se usan para que el juego funcione, que es nuestro interés legítimo. Los dibujos son ilustraciones, no fotos. Si eres uno de ellos y quieres corregir algo u oponerte, escribe a ${LEGAL.email}.`] },
    { title: 'Cookies y almacenamiento', text: [
      'No usamos cookies de publicidad ni de análisis. En tu navegador solo guardamos lo necesario para que funcione: tu sesión, el idioma, el tema, la liga abierta y la invitación pendiente. Por eso no te pedimos permiso con un aviso. Nuestros proveedores pueden usar alguna cookie técnica de seguridad.'] },
    { title: 'Edad mínima', text: ['Tienes que tener al menos 16 años para crear una cuenta. Si nos enteramos de que alguien es menor de esa edad, borraremos su cuenta.'] },
    { title: 'Cambios', text: ['Si cambiamos algo importante de esta política, avisaremos en la app. Arriba verás la fecha de la última versión.'] },
  ],
  terms: () => [
    { title: 'El juego', text: [
      `Cyclonomy es un juego gratuito de fantasy de ciclismo, gestionado por ${who()}. Al crear una cuenta aceptas estas condiciones.`,
      'El dinero del juego es ficticio: no se puede comprar, canjear ni retirar, y no hay premios ni apuestas con dinero real.'] },
    { title: 'Tu cuenta', text: [
      'Tienes que tener al menos 16 años. Cuida tu contraseña: eres responsable de lo que se haga desde tu cuenta.'] },
    { title: 'Juego limpio', text: [
      'No uses varias cuentas para favorecer a un equipo, no automatices la app ni aproveches fallos: si encuentras uno, cuéntanoslo.',
      'Los nombres y las fotos no pueden ser ofensivos, sexuales, violentos, ilegales ni usar la identidad de otra persona. Solo puedes subir fotos que tengas derecho a usar; siguen siendo tuyas y nos das permiso para mostrarlas en el juego.',
      `Si ves algo que incumple estas normas, denúncialo desde la página de ese jugador o escribe a ${LEGAL.email}. Lo revisaremos, y podemos retirarlo o cerrar la cuenta. Si te afecta, te diremos por qué y podrás pedir que lo revisemos.`] },
    { title: 'Las ligas', text: [
      'Cada liga la gestiona su administrador, que puede cambiar ajustes, anular traspasos, repartir dinero o puntos y expulsar a jugadores. No comprobamos quién hay en cada liga: ten cuidado con lo que compartes con desconocidos.'] },
    { title: 'Datos de las carreras', text: [
      'Los calendarios, plantillas y resultados pueden tener errores o llegar con retraso. Podemos corregirlos, y con ellos los puntos.',
      'Cyclonomy es independiente: no tiene relación con la UCI, los equipos, los ciclistas ni los organizadores. Sus nombres y marcas son de sus dueños y se usan solo para identificarlos.'] },
    { title: 'Cambios y disponibilidad', text: [
      'Hacemos lo posible para que todo funcione, pero no podemos garantizar que no haya cortes o errores. Podemos cambiar o cerrar el juego, o cambiar estas condiciones; si el cambio es importante, avisaremos antes en la app. Puedes dejar de jugar y borrar tu cuenta cuando quieras.'] },
    { title: 'Ley aplicable', text: ['Se aplica la ley española, sin perjuicio de los derechos que te dé la ley de tu país como consumidor.'] },
  ],
};

const en: Record<LegalDoc, () => LegalSection[]> = {
  privacy: () => [
    { title: 'Who is responsible', text: [`${who()} is responsible for your data. Write to that address with any question or request about it.`] },
    { title: 'What we store', text: [
      'Your account: email, name and, if you sign up with a password, the encrypted password. If you use Google, we receive your name, email and profile photo.',
      'Your profile: the photo or avatar you choose.',
      'Your game: the leagues you are in, your team’s name and country, and what you do in it (bids, offers, signings, line-ups and points).',
      'Technical data: our providers log data such as your IP address to keep the service running and secure.',
      'Your messages: if you write to us, your email address and what you tell us.'] },
    { title: 'What we use it for and our legal basis', text: [
      'To let you play and to send your account emails (confirming it or changing your password): this is needed to fulfil the terms you accept when you sign up. We can’t create an account without your email and name; the photo is optional.',
      'To keep the game safe, prevent abuse and reply to you: this is our legitimate interest.',
      'We show no ads, we don’t sell your data and we use no tracking tools. We make no automated decisions that affect you outside the game.'] },
    { title: 'Who sees it', text: [
      'Registered players can see your name and photo. Players in your leagues also see your team and what you do there, except what the game keeps secret, such as open bids. Your email is not shown to other players.',
      'We work with Supabase (database and accounts, with data hosted in Ireland), Resend (sending account emails), Netlify (web hosting) and Google (if you sign in with your Google account, and for our contact email).',
      'Flags are loaded from Flagcdn, and the photos of people who sign in with Google, from Google: those services receive the IP address of whoever sees them, as on any page with external images.',
      'Some of these providers are based in the United States and may process data there, under the safeguards of the General Data Protection Regulation: the EU-US Data Privacy Framework or the European Commission’s standard contractual clauses. You can ask us for more information about them.'] },
    { title: 'For how long', text: [
      'As long as you have an account. You can delete it at any time from Profile → Account and security: your profile, photos and teams are removed. If you can’t sign in, ask us by email. A backup may remain for a limited time.'] },
    { title: 'Your rights', text: [
      `You can ask to access, correct, delete, restrict, object to or take away your data by writing to ${LEGAL.email}. We will reply within one month. If you think we are not handling it properly, you can complain to the Spanish data protection agency (aepd.es) or the one in your country.`] },
    { title: 'Riders’ data', text: [
      `The game uses public, professional data about riders: name, nationality, date of birth, team and results. It comes from public results websites and is used to make the game work, which is our legitimate interest. The drawings are illustrations, not photos. If you are one of them and want to correct something or object, write to ${LEGAL.email}.`] },
    { title: 'Cookies and storage', text: [
      'We use no advertising or analytics cookies. We only keep what is needed in your browser: your session, language, theme, open league and pending invitation. That is why we don’t ask for permission with a banner. Our providers may use a technical security cookie.'] },
    { title: 'Minimum age', text: ['You must be at least 16 to create an account. If we learn that someone is younger, we will delete their account.'] },
    { title: 'Changes', text: ['If we change something important in this policy, we’ll let you know in the app. The date of the latest version is shown above.'] },
  ],
  terms: () => [
    { title: 'The game', text: [
      `Cyclonomy is a free fantasy cycling game run by ${who()}. By creating an account you accept these terms.`,
      'The money in the game is fictional: it can’t be bought, exchanged or withdrawn, and there are no prizes or bets with real money.'] },
    { title: 'Your account', text: [
      'You must be at least 16. Look after your password: you are responsible for what is done from your account.'] },
    { title: 'Fair play', text: [
      'Don’t use several accounts to favour a team, don’t automate the app and don’t exploit bugs: if you find one, tell us.',
      'Names and photos can’t be offensive, sexual, violent, illegal or use someone else’s identity. Only upload photos you have the right to use; they remain yours and you allow us to show them in the game.',
      `If you see something that breaks these rules, report it from that player’s page or write to ${LEGAL.email}. We will review it, and may remove it or close the account. If it affects you, we will tell you why and you can ask us to look at it again.`] },
    { title: 'Leagues', text: [
      'Each league is run by its admin, who can change settings, undo transfers, give or take money and points, and remove players. We don’t check who is in each league: be careful what you share with strangers.'] },
    { title: 'Race data', text: [
      'Calendars, rosters and results may contain errors or arrive late. We may correct them, and the points with them.',
      'Cyclonomy is independent: it has no connection with the UCI, the teams, the riders or the organisers. Their names and trademarks belong to their owners and are used only to identify them.'] },
    { title: 'Changes and availability', text: [
      'We do our best to keep everything working, but we can’t guarantee there will be no outages or errors. We may change or close the game, or change these terms; if the change is important, we’ll let you know in the app beforehand. You can stop playing and delete your account at any time.'] },
    { title: 'Applicable law', text: ['Spanish law applies, without prejudice to the rights your country’s law gives you as a consumer.'] },
  ],
};

export const legalDoc = (doc: LegalDoc, lang: string): LegalSection[] => (lang === 'es' ? es : en)[doc]();
