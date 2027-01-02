import type { Locale } from "@/lib/i18n"

type Section = { title: string; body: string[] }
type PrivacyCopy = {
  eyebrow: string
  title: string
  description: string
  updated: string
  sections: Section[]
}

const CONTACT = "railly@crafterstation.com"

const en: PrivacyCopy = {
  eyebrow: "Legal",
  title: "Privacy policy",
  description: "What crafter.run collects, why, and how to ask us to delete it.",
  updated: "Last updated: January 1, 2027",
  sections: [
    {
      title: "Who we are",
      body: [
        "crafter.run is the website of Crafter Station, an open source community of builders based in Peru. This policy covers crafter.run and the sign-in apps it uses, including our LinkedIn app.",
        "Crafter Station is operated by Crafter Commons, LLC, a Delaware limited liability company doing business as Crafter Station. Crafter Commons, LLC is the controller of the personal data described in this policy.",
      ],
    },
    {
      title: "What we collect",
      body: [
        "Account: when you sign in, our authentication provider Clerk gives us your name, email address and profile photo. If you sign in with GitHub or LinkedIn, we receive the basic profile you approve on that screen: name, profile photo and email address.",
        "What you publish: your profile, the projects you ship and any text or images you add. This is public by design.",
        "Events: to confirm you are registered for an event, we match the email on your account against the event's guest list on Luma. If you create an event badge, we store the photo you upload.",
        "Hot Reload tour: we store your country vote, optional city and language to plan stops. A random cookie remembers guest votes for up to a year. Signed-in votes use your account ID. If you request an email, we record your consent and the ID of your verified address to notify you about registration in that country. You can turn off alerts or remove your vote on the tour form.",
        "Newsletter: if you subscribe, we keep your email address and preferred language.",
        "Weekly launches email: if you sign up, we store your email address, language, signup source (the page or link you came from), the consent text you accepted and when you accepted it. We also record delivery, bounce and unsubscribe events for the emails we send you.",
        "Analytics: we use Vercel Analytics, which counts page views in aggregate and does not use tracking cookies.",
      ],
    },
    {
      title: "How we use it",
      body: [
        "We use this data to sign you in, show your public profile and projects, give you access to events you registered for, send the newsletter or weekly launches email you asked for, and understand which pages people use.",
        "We do not sell your data and we do not use it for advertising.",
      ],
    },
    {
      title: "LinkedIn",
      body: [
        "If you connect LinkedIn, we only receive the data you approve on LinkedIn's consent screen. We use it to sign you in and to fill in your profile. We never post on LinkedIn on your behalf without an explicit action from you. You can revoke access at any time from your LinkedIn settings.",
      ],
    },
    {
      title: "Who processes it",
      body: [
        "We rely on these providers to run the site: Clerk (sign-in), Vercel (hosting, analytics and file storage), Neon (database), Resend (email), Amazon Web Services (email) and Luma (event registration). Each one processes data only to provide its service to us.",
      ],
    },
    {
      title: "How long we keep it",
      body: [
        "We keep your account data while your account exists. Newsletter data stays until you unsubscribe. For the weekly launches email, we keep a record after you unsubscribe so we respect your choice and can show that you consented. Event data stays as part of the record of that event.",
      ],
    },
    {
      title: "Your choices",
      body: [
        `You can ask us to access, correct or delete your data at any time by writing to ${CONTACT}. You can unsubscribe from the newsletter or the weekly launches email with the link in any email.`,
      ],
    },
    {
      title: "Contact",
      body: [
        `Questions about this policy: Crafter Commons, LLC (DBA Crafter Station), https://crafter.run, ${CONTACT}.`,
      ],
    },
  ],
}

const es: PrivacyCopy = {
  eyebrow: "Legal",
  title: "Política de privacidad",
  description: "Qué datos recoge crafter.run, para qué los usa y cómo pedirnos que los borremos.",
  updated: "Última actualización: 1 de enero de 2027",
  sections: [
    {
      title: "Quiénes somos",
      body: [
        "crafter.run es el sitio de Crafter Station, una comunidad open source de builders con base en Perú. Esta política cubre crafter.run y las apps de inicio de sesión que usa, incluida nuestra app de LinkedIn.",
        "Crafter Station es operada por Crafter Commons, LLC, una sociedad de responsabilidad limitada de Delaware que opera bajo el nombre comercial Crafter Station. Crafter Commons, LLC es la responsable de los datos personales descritos en esta política.",
      ],
    },
    {
      title: "Qué datos recogemos",
      body: [
        "Cuenta: cuando inicias sesión, nuestro proveedor de autenticación Clerk nos da tu nombre, tu correo y tu foto de perfil. Si entras con GitHub o LinkedIn, recibimos el perfil básico que apruebas en esa pantalla: nombre, foto de perfil y correo.",
        "Lo que publicas: tu perfil, los proyectos que compartes y los textos o imágenes que agregues. Esto es público por diseño.",
        "Eventos: para confirmar que estás inscrito en un evento, comparamos el correo de tu cuenta con la lista de invitados del evento en Luma. Si creas un badge del evento, guardamos la foto que subes.",
        "Gira de Hot Reload: guardamos tu voto por país, la ciudad opcional y el idioma para planear la ruta. Sin sesión, una cookie aleatoria recuerda tu voto por hasta un año. Con sesión usamos el identificador de tu cuenta. Si pides un aviso, guardamos tu consentimiento y el identificador del correo verificado para avisarte sobre inscripciones en ese país. Puedes cancelar el aviso o borrar tu voto en el formulario de la gira.",
        "Newsletter: si te suscribes, guardamos tu correo y tu idioma preferido.",
        "Correo semanal de lanzamientos: si te suscribes, guardamos tu correo, tu idioma, el origen de la suscripción (la página o el enlace desde donde llegaste), el texto de consentimiento que aceptaste y cuándo lo aceptaste. También registramos los eventos de entrega, rebote y baja de los correos que te enviamos.",
        "Analítica: usamos Vercel Analytics, que cuenta las visitas de forma agregada y no usa cookies de seguimiento.",
      ],
    },
    {
      title: "Para qué los usamos",
      body: [
        "Usamos estos datos para iniciar tu sesión, mostrar tu perfil y tus proyectos públicos, darte acceso a los eventos en los que te inscribiste, enviarte el newsletter o el correo semanal de lanzamientos que pediste y entender qué páginas se usan.",
        "No vendemos tus datos ni los usamos para publicidad.",
      ],
    },
    {
      title: "LinkedIn",
      body: [
        "Si conectas LinkedIn, solo recibimos los datos que apruebas en la pantalla de consentimiento de LinkedIn. Los usamos para iniciar tu sesión y completar tu perfil. Nunca publicamos en LinkedIn en tu nombre sin una acción explícita tuya. Puedes revocar el acceso cuando quieras desde la configuración de LinkedIn.",
      ],
    },
    {
      title: "Quién los procesa",
      body: [
        "Nos apoyamos en estos proveedores para que el sitio funcione: Clerk (inicio de sesión), Vercel (hosting, analítica y almacenamiento de archivos), Neon (base de datos), Resend (correo), Amazon Web Services (correo) y Luma (inscripción a eventos). Cada uno procesa los datos solo para darnos su servicio.",
      ],
    },
    {
      title: "Cuánto tiempo los guardamos",
      body: [
        "Guardamos los datos de tu cuenta mientras la cuenta exista. Los del newsletter, hasta que te des de baja. En el correo semanal de lanzamientos conservamos un registro después de tu baja para respetar tu decisión y poder demostrar tu consentimiento. Los de eventos quedan como parte del registro de ese evento.",
      ],
    },
    {
      title: "Tus opciones",
      body: [
        `Puedes pedirnos acceder, corregir o borrar tus datos cuando quieras escribiendo a ${CONTACT}. Puedes darte de baja del newsletter o del correo semanal de lanzamientos con el link de cualquier correo.`,
      ],
    },
    {
      title: "Contacto",
      body: [
        `Preguntas sobre esta política: Crafter Commons, LLC (DBA Crafter Station), https://crafter.run, ${CONTACT}.`,
      ],
    },
  ],
}

export function privacyCopy(locale: Locale): PrivacyCopy {
  return locale === "es" ? es : en
}
