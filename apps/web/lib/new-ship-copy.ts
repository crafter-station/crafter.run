import type { Locale } from "@/lib/i18n"
import type { ImportErrorKey, ShipErrorKey } from "@/lib/new-ship-draft"

export type NewShipCopy = {
  eyebrow: string
  title: string
  lede: string
  stepOf: string
  steps: [string, string, string]
  link: {
    title: string
    lede: string
    label: string
    placeholder: string
    import: string
    importing: string
    manual: string
    fromGithub: string
    fromSite: string
    partial: string
    githubUnlinked: string
    githubUnlinkedAction: string
    yourRepos: string
    yourReposLede: string
    filter: string
    filterPlaceholder: string
    showMore: string
    noMatch: string
    readyOne: string
    readyMany: string
    readyLede: string
    hasShip: string
    orGithub: string
    owners: string
    orgChip: string
    orgPlaceholder: string
    orgGo: string
    orgRepos: string
    ownerNotFound: string
    reposFailed: string
    retry: string
    noRepos: string
    noOrgs: string
    loadingRepos: string
    multiHint: string
    invalidLink: string
    removeLink: string
    importMany: string
  }
  details: {
    title: string
    lede: string
    name: string
    namePlaceholder: string
    slug: string
    slugHint: string
    tagline: string
    taglineHint: string
    taglinePlaceholder: string
    description: string
    descriptionPlaceholder: string
    image: string
    imageHint: string
    imageUpload: string
    imageReplace: string
    imageRemove: string
    imageError: string
    repository: string
    website: string
    urlPlaceholder: string
    more: string
    social: string
    socialHint: string
  }
  preview: {
    title: string
    lede: string
    cover: string
    by: string
    reviewTitle: string
    reviewBody: string
    publishTitle: string
    publishBody: string
    draftNote: string
    topicTip: string
  }
  nav: {
    next: string
    back: string
    publish: string
    review: string
    saveDraft: string
    publishing: string
    reviewing: string
    savingDraft: string
    fixFields: string
    sessionExpired: string
    saveFailed: string
    draftSaved: string
  }
  done: {
    publishedTitle: string
    publishedBody: string
    view: string
    pendingTitle: string
    pendingBody: string
    all: string
    another: string
    topicTitle: string
    topicBody: string
    autoAction: string
    autoOn: string
    autoOnBody: string
  }
  batch: {
    selectToggle: string
    selectCancel: string
    selectLede: string
    selectAll: string
    selected: string
    review: string
    reviewTitle: string
    reviewLede: string
    importing: string
    ready: string
    needs: string
    needsHint: string
    retry: string
    remove: string
    showPreview: string
    hidePreview: string
    publishReady: string
    skipped: string
    back: string
    queued: string
    publishing: string
    published: string
    inReview: string
    failed: string
    slugDuplicate: string
    slugTaken: string
    waiting: string
    waitingNote: string
    stop: string
    doneTitle: string
    countPublished: string
    countReview: string
    countNotPublished: string
    publishRemaining: string
    view: string
    topicTip: string
    addSeveral: string
    empty: string
  }
  agent: { title: string; body: string; copy: string; copied: string }
  errors: Record<ShipErrorKey | ImportErrorKey, string>
  loading: string
}

export const newShipCopy: Record<Locale, NewShipCopy> = {
  en: {
    eyebrow: "New Ship",
    title: "Show what you built.",
    lede: "Paste a link and we fill in the rest. Check it, preview it, publish.",
    stepOf: "Step {n} of {total}",
    steps: ["Link", "Details", "Preview"],
    link: {
      title: "Start with a link",
      lede: "A GitHub repository or a website. We read its name, description and cover.",
      label: "Repository or website",
      placeholder: "github.com/you/project",
      import: "Fill it in",
      importing: "Reading...",
      manual: "No link yet? Fill it by hand",
      fromGithub: "Filled from your GitHub repository. Check every field.",
      fromSite: "Filled from your website. Check every field.",
      partial: "We could only read part of that page. Complete the rest.",
      githubUnlinked: "Updates from GitHub releases need a linked GitHub account.",
      githubUnlinkedAction: "Link GitHub",
      yourRepos: "Your repositories",
      yourReposLede: "Pick one and we fill in the rest. Most recently updated first.",
      filter: "Filter your repositories",
      filterPlaceholder: "Filter by name or language",
      showMore: "Show more",
      noMatch: "No repository matches that filter.",
      readyOne: "1 repository ready to publish",
      readyMany: "{n} repositories ready to publish",
      readyLede: "Tagged crafter-ship and not on a Ship yet.",
      hasShip: "Has a Ship",
      orGithub: "Or import from GitHub",
      owners: "GitHub account",
      orgChip: "An organization",
      orgPlaceholder: "organization-name",
      orgGo: "Show repositories",
      orgRepos: "{owner} repositories",
      ownerNotFound: "We couldn't find that account on GitHub.",
      reposFailed: "We couldn't load the repositories. Try again or paste the link.",
      retry: "Try again",
      noRepos: "No public repositories here.",
      noOrgs: "GitHub doesn't show your organizations publicly. Type the name.",
      loadingRepos: "Loading repositories...",
      multiHint: "Several projects? Press Enter after each link, or paste them all at once.",
      invalidLink: "Not a link we can read: {value}. Use a GitHub repository or a website.",
      removeLink: "Remove {link}",
      importMany: "Review {n}",
    },
    details: {
      title: "Check the details",
      lede: "This is what people will see. Edit anything.",
      name: "Name",
      namePlaceholder: "Cinema Seats",
      slug: "Address",
      slugHint: "Lowercase letters, numbers and hyphens. 3 to 80 characters.",
      tagline: "Tagline",
      taglineHint: "One short line saying what it does, not keywords.",
      taglinePlaceholder: "Find showtimes with good seats without checking every cinema",
      description: "Description",
      descriptionPlaceholder: "What it does, who it is for and why you built it.",
      image: "Cover",
      imageHint:
        "Optional. If you skip it, we capture your website or repository when you publish.",
      imageUpload: "Upload an image",
      imageReplace: "Replace",
      imageRemove: "Remove",
      imageError: "Use a JPG, PNG, WebP or GIF image up to 8 MB.",
      repository: "Repository",
      website: "Website",
      urlPlaceholder: "https://",
      more: "Add a social post",
      social: "Social post",
      socialHint: "A LinkedIn, Instagram, X, YouTube or Substack post about it.",
    },
    preview: {
      title: "Preview and publish",
      lede: "This is how your Ship looks in the list.",
      cover: "We capture a cover from your site when you publish.",
      by: "by",
      reviewTitle: "Your first Ship is reviewed",
      reviewBody:
        "Only the first one is reviewed, to catch spam and abuse. After that, your Ships publish right away.",
      publishTitle: "Ready to publish",
      publishBody: "It goes public as soon as you publish.",
      draftNote: "Not ready? Save it as a private draft and finish later.",
      topicTip:
        "Tip: add the GitHub topic crafter-ship to your repository and each release becomes an update.",
    },
    nav: {
      next: "Continue",
      back: "Back",
      publish: "Publish Ship",
      review: "Send for review",
      saveDraft: "Save as draft",
      publishing: "Publishing...",
      reviewing: "Sending...",
      savingDraft: "Saving...",
      fixFields: "Fix the highlighted fields to continue.",
      sessionExpired: "Your session expired. Sign in again.",
      saveFailed: "We could not save your Ship.",
      draftSaved: "Draft saved.",
    },
    done: {
      publishedTitle: "Your Ship is live",
      publishedBody: "Share it. People can vote and follow its updates.",
      view: "View your Ship",
      pendingTitle: "Sent for review",
      pendingBody:
        "A Crafter Station admin checks it for spam and abuse. It goes public once approved, and your next Ships publish directly.",
      all: "See all Ships",
      another: "Add another",
      topicTitle: "Turn releases into updates",
      topicBody:
        "Add the crafter-ship topic from the gear next to About on your repository. Each new release will post as an update.",
      autoAction: "Turn on automatic updates",
      autoOn: "Automatic updates are on",
      autoOnBody: "Each new release of this repository posts as an update on your Ship.",
    },
    batch: {
      selectToggle: "Select several",
      selectCancel: "Pick one instead",
      selectLede:
        "Tick the projects you want to publish together. You fix what is missing on the next screen.",
      selectAll: "Select all {n}",
      selected: "{n} selected",
      review: "Review",
      reviewTitle: "Review your Ships",
      reviewLede: "Fix what is missing, then publish the ready ones together.",
      importing: "Reading the repository...",
      ready: "Ready",
      needs: "Needs details",
      needsHint: "Fill in what is missing to publish this one.",
      retry: "Retry",
      remove: "Remove",
      showPreview: "Show preview",
      hidePreview: "Hide preview",
      publishReady: "Publish {n} ready",
      skipped: "Skipped: {n}",
      back: "Back to repositories",
      queued: "Queued",
      publishing: "Publishing",
      published: "Published",
      inReview: "In review",
      failed: "Failed",
      slugDuplicate: "Another Ship in this batch uses this address.",
      slugTaken: "You already have a Ship at this address. Pick another.",
      waiting: "Continues in {n}s",
      waitingNote: "Ships are limited per minute. Publishing resumes on its own.",
      stop: "Stop",
      doneTitle: "Batch finished",
      countPublished: "{n} published",
      countReview: "{n} in review",
      countNotPublished: "{n} not published",
      publishRemaining: "Publish remaining",
      view: "View",
      topicTip:
        "{n} of these repositories lack the crafter-ship topic. Add it on GitHub and each release becomes an update.",
      addSeveral: "Add several",
      empty: "No repositories left. Go back to pick more.",
    },
    agent: {
      title: "Let your agent do it",
      body: "Paste this into Claude Code, Codex or any coding agent, from your project folder. It drafts the Ship with the Crafter CLI and waits for you to confirm before publishing.",
      copy: "Copy prompt",
      copied: "Copied",
    },
    errors: {
      nameRequired: "Add a name of up to 100 characters.",
      slugInvalid: "Use 3 to 80 lowercase letters, numbers and inner hyphens.",
      taglineShort: "The tagline needs at least 4 characters.",
      taglineLong: "The tagline can have at most 180 characters.",
      descriptionShort: "The description needs at least 20 characters.",
      descriptionLong: "The description can have at most 5000 characters.",
      urlInvalid: "Use a valid web address.",
      imageInvalid: "The cover must be a valid web address.",
      invalidUrl: "Paste a valid web address, like github.com/you/project.",
      repoNotFound: "We could not find that public GitHub repository.",
      rateLimited:
        "GitHub is limiting requests right now. Try again in a minute or fill it by hand.",
      importFailed: "We could not read that link. Fill it by hand.",
      siteUnreachable: "We couldn't reach that website. Check that the link is spelled right.",
    },
    loading: "Loading the new Ship page",
  },
  es: {
    eyebrow: "Nuevo Ship",
    title: "Muestra lo que construiste.",
    lede: "Pega un enlace y completamos el resto. Revísalo, míralo en vista previa y publícalo.",
    stepOf: "Paso {n} de {total}",
    steps: ["Enlace", "Detalles", "Vista previa"],
    link: {
      title: "Empieza con un enlace",
      lede: "Un repositorio de GitHub o un sitio web. Leemos su nombre, descripción y portada.",
      label: "Repositorio o sitio web",
      placeholder: "github.com/tu-usuario/proyecto",
      import: "Completar",
      importing: "Leyendo...",
      manual: "¿Aún no tienes enlace? Complétalo a mano",
      fromGithub: "Completado desde tu repositorio de GitHub. Revisa cada campo.",
      fromSite: "Completado desde tu sitio web. Revisa cada campo.",
      partial: "Solo pudimos leer parte de esa página. Completa el resto.",
      githubUnlinked:
        "Las actualizaciones desde los releases de GitHub necesitan una cuenta de GitHub vinculada.",
      githubUnlinkedAction: "Vincular GitHub",
      yourRepos: "Tus repositorios",
      yourReposLede:
        "Elige uno y completamos el resto. Los actualizados más recientemente van primero.",
      filter: "Filtra tus repositorios",
      filterPlaceholder: "Filtra por nombre o lenguaje",
      showMore: "Ver más",
      noMatch: "Ningún repositorio coincide con ese filtro.",
      readyOne: "1 repositorio listo para publicar",
      readyMany: "{n} repositorios listos para publicar",
      readyLede: "Tienen el tema crafter-ship y aún no están en un Ship.",
      hasShip: "Ya tiene un Ship",
      orGithub: "O importa desde GitHub",
      owners: "Cuenta de GitHub",
      orgChip: "Una organización",
      orgPlaceholder: "nombre-de-la-org",
      orgGo: "Ver repositorios",
      orgRepos: "Repositorios de {owner}",
      ownerNotFound: "No encontramos esa cuenta en GitHub.",
      reposFailed: "No pudimos cargar los repositorios. Reintenta o pega el enlace.",
      retry: "Reintentar",
      noRepos: "No hay repositorios públicos aquí.",
      noOrgs: "GitHub no muestra tus organizaciones en público. Escribe el nombre.",
      loadingRepos: "Cargando repositorios...",
      multiHint: "¿Varios proyectos? Presiona Enter después de cada enlace o pégalos todos juntos.",
      invalidLink:
        "No podemos leer esto como enlace: {value}. Usa un repositorio de GitHub o un sitio web.",
      removeLink: "Quitar {link}",
      importMany: "Revisar {n}",
    },
    details: {
      title: "Revisa los detalles",
      lede: "Esto es lo que verá la gente. Edita lo que quieras.",
      name: "Nombre",
      namePlaceholder: "Butacas de cine",
      slug: "Dirección",
      slugHint: "Minúsculas, números y guiones. De 3 a 80 caracteres.",
      tagline: "Frase corta",
      taglineHint: "Una línea corta que diga qué hace, no palabras clave.",
      taglinePlaceholder: "Encuentra funciones con buenas butacas sin revisar cada cine",
      description: "Descripción",
      descriptionPlaceholder: "Qué hace, para quién es y por qué lo construiste.",
      image: "Portada",
      imageHint: "Opcional. Si la omites, capturamos tu sitio web o tu repositorio al publicar.",
      imageUpload: "Subir una imagen",
      imageReplace: "Cambiar",
      imageRemove: "Quitar",
      imageError: "Usa una imagen JPG, PNG, WebP o GIF de hasta 8 MB.",
      repository: "Repositorio",
      website: "Sitio web",
      urlPlaceholder: "https://",
      more: "Agregar una publicación en redes",
      social: "Publicación en redes",
      socialHint:
        "Una publicación de LinkedIn, Instagram, X, YouTube o Substack sobre el proyecto.",
    },
    preview: {
      title: "Vista previa y publicación",
      lede: "Así se verá tu Ship en la lista.",
      cover: "Capturamos una portada de tu sitio al publicar.",
      by: "por",
      reviewTitle: "Tu primer Ship se revisa",
      reviewBody:
        "Solo se revisa el primero, para detectar spam y abuso. Después, tus Ships se publican al instante.",
      publishTitle: "Listo para publicar",
      publishBody: "Se hace público en cuanto lo publicas.",
      draftNote: "¿No está listo? Guárdalo como borrador privado y termínalo después.",
      topicTip:
        "Consejo: agrega el tema crafter-ship de GitHub a tu repositorio y cada release se vuelve una actualización.",
    },
    nav: {
      next: "Continuar",
      back: "Atrás",
      publish: "Publicar Ship",
      review: "Enviar a revisión",
      saveDraft: "Guardar borrador",
      publishing: "Publicando...",
      reviewing: "Enviando...",
      savingDraft: "Guardando...",
      fixFields: "Corrige los campos marcados para continuar.",
      sessionExpired: "Tu sesión expiró. Vuelve a iniciar sesión.",
      saveFailed: "No pudimos guardar tu Ship.",
      draftSaved: "Borrador guardado.",
    },
    done: {
      publishedTitle: "Tu Ship ya está publicado",
      publishedBody: "Compártelo. La gente puede votar y seguir sus actualizaciones.",
      view: "Ver tu Ship",
      pendingTitle: "Enviado a revisión",
      pendingBody:
        "Un administrador de Crafter Station lo revisa por spam y abuso. Se hace público al aprobarse, y tus próximos Ships se publican directamente.",
      all: "Ver todos los Ships",
      another: "Agregar otro",
      topicTitle: "Convierte tus releases en actualizaciones",
      topicBody:
        "Agrega el tema crafter-ship desde el engranaje junto a About en tu repositorio. Cada nuevo release se publicará como una actualización.",
      autoAction: "Activar updates automáticos",
      autoOn: "Updates automáticos activos",
      autoOnBody:
        "Cada nuevo release de este repositorio se publica como una actualización en tu Ship.",
    },
    batch: {
      selectToggle: "Seleccionar varios",
      selectCancel: "Elegir solo uno",
      selectLede:
        "Marca los proyectos que quieres publicar juntos. En la siguiente pantalla completas lo que falte.",
      selectAll: "Seleccionar los {n}",
      selected: "{n} seleccionados",
      review: "Revisar",
      reviewTitle: "Revisa tus Ships",
      reviewLede: "Completa lo que falte y publica juntos los que están listos.",
      importing: "Leyendo el repositorio...",
      ready: "Listo",
      needs: "Faltan datos",
      needsHint: "Completa lo que falta para publicar este.",
      retry: "Reintentar",
      remove: "Quitar",
      showPreview: "Ver vista previa",
      hidePreview: "Ocultar vista previa",
      publishReady: "Publicar {n} listos",
      skipped: "Omitidos: {n}",
      back: "Volver a los repositorios",
      queued: "En cola",
      publishing: "Publicando",
      published: "Publicado",
      inReview: "En revisión",
      failed: "Falló",
      slugDuplicate: "Otro Ship de este lote usa esta dirección.",
      slugTaken: "Ya tienes un Ship en esta dirección. Elige otra.",
      waiting: "Continúa en {n} s",
      waitingNote: "Los Ships tienen un límite por minuto. La publicación sigue sola.",
      stop: "Detener",
      doneTitle: "Lote terminado",
      countPublished: "{n} publicados",
      countReview: "{n} en revisión",
      countNotPublished: "{n} sin publicar",
      publishRemaining: "Publicar los restantes",
      view: "Ver",
      topicTip:
        "{n} de estos repositorios no tienen el topic crafter-ship. Agrégalo en GitHub y cada release se vuelve una actualización.",
      addSeveral: "Agregar varios",
      empty: "No quedan repositorios. Vuelve para elegir más.",
    },
    agent: {
      title: "Que lo haga tu agente",
      body: "Pega esto en Claude Code, Codex o cualquier agente de código, desde la carpeta de tu proyecto. Arma el borrador del Ship con la CLI de Crafter y espera tu confirmación antes de publicar.",
      copy: "Copiar prompt",
      copied: "Copiado",
    },
    errors: {
      nameRequired: "Agrega un nombre de hasta 100 caracteres.",
      slugInvalid: "Usa de 3 a 80 minúsculas, números y guiones internos.",
      taglineShort: "La frase corta necesita al menos 4 caracteres.",
      taglineLong: "La frase corta puede tener como máximo 180 caracteres.",
      descriptionShort: "La descripción necesita al menos 20 caracteres.",
      descriptionLong: "La descripción puede tener como máximo 5000 caracteres.",
      urlInvalid: "Usa una dirección web válida.",
      imageInvalid: "La portada debe ser una dirección web válida.",
      invalidUrl: "Pega una dirección web válida, como github.com/tu-usuario/proyecto.",
      repoNotFound: "No encontramos ese repositorio público de GitHub.",
      rateLimited:
        "GitHub está limitando las solicitudes ahora. Intenta de nuevo en un minuto o complétalo a mano.",
      importFailed: "No pudimos leer ese enlace. Complétalo a mano.",
      siteUnreachable: "No encontramos ese sitio. Revisa que el enlace esté bien escrito.",
    },
    loading: "Cargando la página de nuevo Ship",
  },
  pt: {
    eyebrow: "Novo Ship",
    title: "Mostre o que você construiu.",
    lede: "Cole um link e preenchemos o resto. Revise, veja a prévia e publique.",
    stepOf: "Passo {n} de {total}",
    steps: ["Link", "Detalhes", "Prévia"],
    link: {
      title: "Comece com um link",
      lede: "Um repositório do GitHub ou um site. Lemos o nome, a descrição e a capa.",
      label: "Repositório ou site",
      placeholder: "github.com/voce/projeto",
      import: "Preencher",
      importing: "Lendo...",
      manual: "Ainda sem link? Preencha à mão",
      fromGithub: "Preenchido a partir do seu repositório do GitHub. Revise cada campo.",
      fromSite: "Preenchido a partir do seu site. Revise cada campo.",
      partial: "Só conseguimos ler parte dessa página. Complete o resto.",
      githubUnlinked:
        "As atualizações a partir dos releases do GitHub precisam de uma conta do GitHub vinculada.",
      githubUnlinkedAction: "Vincular GitHub",
      yourRepos: "Seus repositórios",
      yourReposLede:
        "Escolha um e preenchemos o resto. Os atualizados mais recentemente vêm primeiro.",
      filter: "Filtre seus repositórios",
      filterPlaceholder: "Filtre por nome ou linguagem",
      showMore: "Ver mais",
      noMatch: "Nenhum repositório corresponde a esse filtro.",
      readyOne: "1 repositório pronto para publicar",
      readyMany: "{n} repositórios prontos para publicar",
      readyLede: "Têm o tópico crafter-ship e ainda não estão em um Ship.",
      hasShip: "Já tem um Ship",
      orGithub: "Ou importe do GitHub",
      owners: "Conta do GitHub",
      orgChip: "Uma organização",
      orgPlaceholder: "nome-da-org",
      orgGo: "Ver repositórios",
      orgRepos: "Repositórios de {owner}",
      ownerNotFound: "Não encontramos essa conta no GitHub.",
      reposFailed: "Não conseguimos carregar os repositórios. Tente de novo ou cole o link.",
      retry: "Tentar de novo",
      noRepos: "Nenhum repositório público aqui.",
      noOrgs: "O GitHub não mostra suas organizações publicamente. Digite o nome.",
      loadingRepos: "Carregando repositórios...",
      multiHint: "Vários projetos? Pressione Enter depois de cada link ou cole todos de uma vez.",
      invalidLink:
        "Não conseguimos ler isto como link: {value}. Use um repositório do GitHub ou um site.",
      removeLink: "Remover {link}",
      importMany: "Revisar {n}",
    },
    details: {
      title: "Confira os detalhes",
      lede: "É isso que as pessoas vão ver. Edite o que quiser.",
      name: "Nome",
      namePlaceholder: "Poltronas de cinema",
      slug: "Endereço",
      slugHint: "Letras minúsculas, números e hifens. De 3 a 80 caracteres.",
      tagline: "Frase curta",
      taglineHint: "Uma linha curta dizendo o que faz, não palavras-chave.",
      taglinePlaceholder: "Encontre sessões com bons assentos sem olhar cada cinema",
      description: "Descrição",
      descriptionPlaceholder: "O que faz, para quem é e por que você construiu.",
      image: "Capa",
      imageHint: "Opcional. Se você pular, capturamos seu site ou repositório ao publicar.",
      imageUpload: "Enviar uma imagem",
      imageReplace: "Trocar",
      imageRemove: "Remover",
      imageError: "Use uma imagem JPG, PNG, WebP ou GIF de até 8 MB.",
      repository: "Repositório",
      website: "Site",
      urlPlaceholder: "https://",
      more: "Adicionar um post em rede social",
      social: "Post em rede social",
      socialHint: "Um post do LinkedIn, Instagram, X, YouTube ou Substack sobre o projeto.",
    },
    preview: {
      title: "Prévia e publicação",
      lede: "É assim que seu Ship aparece na lista.",
      cover: "Capturamos uma capa do seu site ao publicar.",
      by: "por",
      reviewTitle: "Seu primeiro Ship é revisado",
      reviewBody:
        "Só o primeiro é revisado, para evitar spam e abuso. Depois disso, seus Ships são publicados na hora.",
      publishTitle: "Pronto para publicar",
      publishBody: "Ele fica público assim que você publica.",
      draftNote: "Não está pronto? Salve como rascunho privado e termine depois.",
      topicTip:
        "Dica: adicione o tópico crafter-ship do GitHub ao seu repositório e cada release vira uma atualização.",
    },
    nav: {
      next: "Continuar",
      back: "Voltar",
      publish: "Publicar Ship",
      review: "Enviar para revisão",
      saveDraft: "Salvar rascunho",
      publishing: "Publicando...",
      reviewing: "Enviando...",
      savingDraft: "Salvando...",
      fixFields: "Corrija os campos destacados para continuar.",
      sessionExpired: "Sua sessão expirou. Entre novamente.",
      saveFailed: "Não conseguimos salvar seu Ship.",
      draftSaved: "Rascunho salvo.",
    },
    done: {
      publishedTitle: "Seu Ship está no ar",
      publishedBody: "Compartilhe. As pessoas podem votar e acompanhar as atualizações.",
      view: "Ver seu Ship",
      pendingTitle: "Enviado para revisão",
      pendingBody:
        "Um administrador da Crafter Station verifica spam e abuso. Ele fica público quando aprovado, e seus próximos Ships são publicados direto.",
      all: "Ver todos os Ships",
      another: "Adicionar outro",
      topicTitle: "Transforme releases em atualizações",
      topicBody:
        "Adicione o tópico crafter-ship pela engrenagem ao lado de About no seu repositório. Cada novo release será publicado como uma atualização.",
      autoAction: "Ativar atualizações automáticas",
      autoOn: "Atualizações automáticas ativas",
      autoOnBody:
        "Cada novo release deste repositório é publicado como uma atualização no seu Ship.",
    },
    batch: {
      selectToggle: "Selecionar vários",
      selectCancel: "Escolher só um",
      selectLede:
        "Marque os projetos que você quer publicar juntos. Na próxima tela você completa o que faltar.",
      selectAll: "Selecionar os {n}",
      selected: "{n} selecionados",
      review: "Revisar",
      reviewTitle: "Revise seus Ships",
      reviewLede: "Complete o que faltar e publique juntos os que estão prontos.",
      importing: "Lendo o repositório...",
      ready: "Pronto",
      needs: "Faltam dados",
      needsHint: "Complete o que falta para publicar este.",
      retry: "Tentar de novo",
      remove: "Remover",
      showPreview: "Ver prévia",
      hidePreview: "Ocultar prévia",
      publishReady: "Publicar {n} prontos",
      skipped: "Ignorados: {n}",
      back: "Voltar aos repositórios",
      queued: "Na fila",
      publishing: "Publicando",
      published: "Publicado",
      inReview: "Em revisão",
      failed: "Falhou",
      slugDuplicate: "Outro Ship deste lote usa este endereço.",
      slugTaken: "Você já tem um Ship neste endereço. Escolha outro.",
      waiting: "Continua em {n} s",
      waitingNote: "Os Ships têm um limite por minuto. A publicação continua sozinha.",
      stop: "Parar",
      doneTitle: "Lote concluído",
      countPublished: "{n} publicados",
      countReview: "{n} em revisão",
      countNotPublished: "{n} não publicados",
      publishRemaining: "Publicar os restantes",
      view: "Ver",
      topicTip:
        "{n} destes repositórios não têm o tópico crafter-ship. Adicione no GitHub e cada release vira uma atualização.",
      addSeveral: "Adicionar vários",
      empty: "Não restam repositórios. Volte para escolher mais.",
    },
    agent: {
      title: "Deixe seu agente fazer",
      body: "Cole isto no Claude Code, no Codex ou em qualquer agente de código, na pasta do seu projeto. Ele monta o rascunho do Ship com a CLI da Crafter e espera sua confirmação antes de publicar.",
      copy: "Copiar prompt",
      copied: "Copiado",
    },
    errors: {
      nameRequired: "Adicione um nome de até 100 caracteres.",
      slugInvalid: "Use de 3 a 80 letras minúsculas, números e hifens internos.",
      taglineShort: "A frase curta precisa de pelo menos 4 caracteres.",
      taglineLong: "A frase curta pode ter no máximo 180 caracteres.",
      descriptionShort: "A descrição precisa de pelo menos 20 caracteres.",
      descriptionLong: "A descrição pode ter no máximo 5000 caracteres.",
      urlInvalid: "Use um endereço web válido.",
      imageInvalid: "A capa deve ser um endereço web válido.",
      invalidUrl: "Cole um endereço web válido, como github.com/voce/projeto.",
      repoNotFound: "Não encontramos esse repositório público do GitHub.",
      rateLimited:
        "O GitHub está limitando as solicitações agora. Tente de novo em um minuto ou preencha à mão.",
      importFailed: "Não conseguimos ler esse link. Preencha à mão.",
      siteUnreachable: "Não encontramos esse site. Confira se o link está escrito certo.",
    },
    loading: "Carregando a página de novo Ship",
  },
  zh: {
    eyebrow: "新 Ship",
    title: "展示你做的东西。",
    lede: "粘贴一个链接，其余的我们来填。检查、预览，然后发布。",
    stepOf: "第 {n} 步，共 {total} 步",
    steps: ["链接", "详情", "预览"],
    link: {
      title: "从一个链接开始",
      lede: "GitHub 仓库或网站都可以。我们会读取名称、描述和封面。",
      label: "仓库或网站",
      placeholder: "github.com/你/项目",
      import: "自动填写",
      importing: "读取中...",
      manual: "还没有链接？手动填写",
      fromGithub: "已根据你的 GitHub 仓库填写。请检查每个字段。",
      fromSite: "已根据你的网站填写。请检查每个字段。",
      partial: "只读取到该页面的一部分，请补全其余内容。",
      githubUnlinked: "通过 GitHub release 自动更新需要关联 GitHub 账号。",
      githubUnlinkedAction: "关联 GitHub",
      yourRepos: "你的仓库",
      yourReposLede: "选一个，其余的我们来填。最近更新的排在前面。",
      filter: "筛选你的仓库",
      filterPlaceholder: "按名称或语言筛选",
      showMore: "显示更多",
      noMatch: "没有仓库符合这个筛选。",
      readyOne: "1 个仓库可以发布",
      readyMany: "{n} 个仓库可以发布",
      readyLede: "已有 crafter-ship 话题，还没有对应的 Ship。",
      hasShip: "已有 Ship",
      orGithub: "或从 GitHub 导入",
      owners: "GitHub 账户",
      orgChip: "组织",
      orgPlaceholder: "组织名",
      orgGo: "查看仓库",
      orgRepos: "{owner} 的仓库",
      ownerNotFound: "在 GitHub 上找不到该账户。",
      reposFailed: "无法加载仓库。请重试或粘贴链接。",
      retry: "重试",
      noRepos: "这里没有公开仓库。",
      noOrgs: "GitHub 不公开显示你的组织。请输入名称。",
      loadingRepos: "正在加载仓库...",
      multiHint: "多个项目？每个链接后按 Enter，或一次性全部粘贴。",
      invalidLink: "无法识别为链接：{value}。请使用 GitHub 仓库或网站。",
      removeLink: "移除 {link}",
      importMany: "审核 {n} 个",
    },
    details: {
      title: "检查详情",
      lede: "这是别人会看到的内容，可以随意修改。",
      name: "名称",
      namePlaceholder: "影院选座",
      slug: "地址",
      slugHint: "小写字母、数字和连字符，3 到 80 个字符。",
      tagline: "一句话介绍",
      taglineHint: "用一句短话说明它能做什么，不要堆关键词。",
      taglinePlaceholder: "不用逐家查看，就能找到座位好的场次",
      description: "描述",
      descriptionPlaceholder: "它做什么、适合谁、你为什么做它。",
      image: "封面",
      imageHint: "可选。不上传的话，发布时我们会截取你的网站或仓库。",
      imageUpload: "上传图片",
      imageReplace: "更换",
      imageRemove: "移除",
      imageError: "请使用不超过 8 MB 的 JPG、PNG、WebP 或 GIF 图片。",
      repository: "仓库",
      website: "网站",
      urlPlaceholder: "https://",
      more: "添加社交媒体帖子",
      social: "社交媒体帖子",
      socialHint: "关于该项目的 LinkedIn、Instagram、X、YouTube 或 Substack 帖子。",
    },
    preview: {
      title: "预览并发布",
      lede: "你的 Ship 在列表中会是这个样子。",
      cover: "发布时我们会截取你网站的封面。",
      by: "作者",
      reviewTitle: "你的第一个 Ship 需要审核",
      reviewBody: "只有第一个需要审核，用于拦截垃圾内容和滥用。之后你的 Ship 会立即发布。",
      publishTitle: "可以发布了",
      publishBody: "发布后会立即公开。",
      draftNote: "还没准备好？先存为私密草稿，稍后再完成。",
      topicTip: "提示：给你的仓库添加 GitHub 话题 crafter-ship，每次 release 都会变成一条更新。",
    },
    nav: {
      next: "继续",
      back: "返回",
      publish: "发布 Ship",
      review: "提交审核",
      saveDraft: "保存草稿",
      publishing: "发布中...",
      reviewing: "提交中...",
      savingDraft: "保存中...",
      fixFields: "请先修正标出的字段。",
      sessionExpired: "登录已过期，请重新登录。",
      saveFailed: "无法保存你的 Ship。",
      draftSaved: "草稿已保存。",
    },
    done: {
      publishedTitle: "你的 Ship 已上线",
      publishedBody: "分享出去吧。大家可以投票并关注它的更新。",
      view: "查看你的 Ship",
      pendingTitle: "已提交审核",
      pendingBody:
        "Crafter Station 管理员会检查是否有垃圾内容和滥用。通过后会公开，之后你的 Ship 将直接发布。",
      all: "查看全部 Ship",
      another: "再添加一个",
      topicTitle: "把 release 变成更新",
      topicBody:
        "在仓库页面 About 旁边的齿轮里添加 crafter-ship 话题。之后每次新的 release 都会作为一条更新发布。",
      autoAction: "开启自动更新",
      autoOn: "自动更新已开启",
      autoOnBody: "这个仓库的每次新 release 都会作为更新发布在你的 Ship 上。",
    },
    batch: {
      selectToggle: "选择多个",
      selectCancel: "改为只选一个",
      selectLede: "勾选想一起发布的项目。下一步再补全缺少的内容。",
      selectAll: "全选 {n} 个",
      selected: "已选 {n} 个",
      review: "检查",
      reviewTitle: "检查你的 Ship",
      reviewLede: "补全缺少的内容，然后一起发布已就绪的项目。",
      importing: "正在读取仓库...",
      ready: "已就绪",
      needs: "需要补充",
      needsHint: "补全缺少的内容后才能发布。",
      retry: "重试",
      remove: "移除",
      showPreview: "查看预览",
      hidePreview: "收起预览",
      publishReady: "发布 {n} 个已就绪",
      skipped: "跳过 {n} 个",
      back: "返回仓库列表",
      queued: "排队中",
      publishing: "发布中",
      published: "已发布",
      inReview: "审核中",
      failed: "失败",
      slugDuplicate: "这批 Ship 中有另一个使用了该地址。",
      slugTaken: "你已经有一个使用该地址的 Ship。请换一个。",
      waiting: "{n} 秒后继续",
      waitingNote: "Ship 每分钟有数量限制。发布会自动继续。",
      stop: "停止",
      doneTitle: "批量发布完成",
      countPublished: "已发布 {n} 个",
      countReview: "审核中 {n} 个",
      countNotPublished: "未发布 {n} 个",
      publishRemaining: "发布剩余项目",
      view: "查看",
      topicTip:
        "其中 {n} 个仓库没有 crafter-ship 主题。在 GitHub 上添加后，每次发布版本都会成为一条更新。",
      addSeveral: "批量添加",
      empty: "没有剩余的仓库。返回继续选择。",
    },
    agent: {
      title: "让你的智能体来做",
      body: "在项目文件夹中，把这段粘贴到 Claude Code、Codex 或任何编程智能体。它会用 Crafter CLI 生成 Ship 草稿，并在发布前等你确认。",
      copy: "复制提示词",
      copied: "已复制",
    },
    errors: {
      nameRequired: "请填写名称，最多 100 个字符。",
      slugInvalid: "请使用 3 到 80 个小写字母、数字和中间的连字符。",
      taglineShort: "一句话介绍至少需要 4 个字符。",
      taglineLong: "一句话介绍最多 180 个字符。",
      descriptionShort: "描述至少需要 20 个字符。",
      descriptionLong: "描述最多 5000 个字符。",
      urlInvalid: "请使用有效的网址。",
      imageInvalid: "封面必须是有效的网址。",
      invalidUrl: "请粘贴有效的网址，例如 github.com/你/项目。",
      repoNotFound: "找不到这个公开的 GitHub 仓库。",
      rateLimited: "GitHub 目前在限制请求。请一分钟后再试，或手动填写。",
      importFailed: "无法读取这个链接，请手动填写。",
      siteUnreachable: "无法访问该网站。请检查链接是否拼写正确。",
    },
    loading: "正在加载新建 Ship 页面",
  },
  ja: {
    eyebrow: "新しい Ship",
    title: "つくったものを見せよう。",
    lede: "リンクを貼れば残りは自動で入ります。確認して、プレビューして、公開。",
    stepOf: "ステップ {n} / {total}",
    steps: ["リンク", "詳細", "プレビュー"],
    link: {
      title: "リンクから始める",
      lede: "GitHub リポジトリかウェブサイト。名前、説明、カバーを読み取ります。",
      label: "リポジトリまたはサイト",
      placeholder: "github.com/あなた/プロジェクト",
      import: "自動入力",
      importing: "読み取り中...",
      manual: "リンクがまだない？手入力する",
      fromGithub: "GitHub リポジトリから入力しました。各項目を確認してください。",
      fromSite: "ウェブサイトから入力しました。各項目を確認してください。",
      partial: "ページの一部しか読み取れませんでした。残りを入力してください。",
      githubUnlinked: "GitHub リリースからの自動更新には、GitHub アカウントの連携が必要です。",
      githubUnlinkedAction: "GitHub を連携",
      yourRepos: "あなたのリポジトリ",
      yourReposLede: "1つ選べば残りは自動で入力します。最近更新した順です。",
      filter: "リポジトリを絞り込む",
      filterPlaceholder: "名前または言語で絞り込み",
      showMore: "もっと見る",
      noMatch: "その条件に合うリポジトリはありません。",
      readyOne: "公開できるリポジトリが1件あります",
      readyMany: "公開できるリポジトリが{n}件あります",
      readyLede: "crafter-ship トピック付きで、まだ Ship がありません。",
      hasShip: "Ship あり",
      orGithub: "または GitHub からインポート",
      owners: "GitHub アカウント",
      orgChip: "組織",
      orgPlaceholder: "組織名",
      orgGo: "リポジトリを表示",
      orgRepos: "{owner} のリポジトリ",
      ownerNotFound: "GitHub でそのアカウントが見つかりませんでした。",
      reposFailed: "リポジトリを読み込めませんでした。再試行するか、リンクを貼り付けてください。",
      retry: "再試行",
      noRepos: "公開リポジトリはありません。",
      noOrgs: "GitHub は組織を公開していません。名前を入力してください。",
      loadingRepos: "リポジトリを読み込み中...",
      multiHint: "複数のプロジェクト？リンクごとに Enter を押すか、まとめて貼り付けてください。",
      invalidLink:
        "リンクとして読み取れません：{value}。GitHub リポジトリかウェブサイトを使ってください。",
      removeLink: "{link} を削除",
      importMany: "{n} 件を確認",
    },
    details: {
      title: "詳細を確認",
      lede: "これが公開時の表示です。自由に編集できます。",
      name: "名前",
      namePlaceholder: "映画館の座席",
      slug: "アドレス",
      slugHint: "小文字、数字、ハイフン。3〜80文字。",
      tagline: "ひとこと説明",
      taglineHint: "何ができるかを短く一行で。キーワードの羅列は避けます。",
      taglinePlaceholder: "映画館を一つずつ見なくても、良い席の上映回が見つかる",
      description: "説明",
      descriptionPlaceholder: "何をするものか、誰向けか、なぜつくったか。",
      image: "カバー",
      imageHint: "任意。省略すると、公開時にサイトまたはリポジトリを自動で撮影します。",
      imageUpload: "画像をアップロード",
      imageReplace: "変更",
      imageRemove: "削除",
      imageError: "8 MB 以下の JPG、PNG、WebP、GIF 画像を使ってください。",
      repository: "リポジトリ",
      website: "ウェブサイト",
      urlPlaceholder: "https://",
      more: "SNS の投稿を追加",
      social: "SNS の投稿",
      socialHint: "プロジェクトについての LinkedIn、Instagram、X、YouTube、Substack の投稿。",
    },
    preview: {
      title: "プレビューと公開",
      lede: "一覧ではこのように表示されます。",
      cover: "公開時にサイトからカバーを撮影します。",
      by: "作成",
      reviewTitle: "最初の Ship はレビューされます",
      reviewBody:
        "レビューされるのは最初の一件だけです。スパムや悪用を防ぐためで、以降はすぐに公開されます。",
      publishTitle: "公開の準備ができました",
      publishBody: "公開するとすぐに一般公開されます。",
      draftNote: "まだ準備中？非公開の下書きとして保存して、あとで仕上げられます。",
      topicTip:
        "ヒント：リポジトリに GitHub トピック crafter-ship を付けると、リリースごとに更新が投稿されます。",
    },
    nav: {
      next: "続ける",
      back: "戻る",
      publish: "Ship を公開",
      review: "レビューに送る",
      saveDraft: "下書きを保存",
      publishing: "公開中...",
      reviewing: "送信中...",
      savingDraft: "保存中...",
      fixFields: "強調された項目を直してください。",
      sessionExpired: "セッションが切れました。もう一度サインインしてください。",
      saveFailed: "Ship を保存できませんでした。",
      draftSaved: "下書きを保存しました。",
    },
    done: {
      publishedTitle: "Ship を公開しました",
      publishedBody: "シェアしましょう。投票や更新のフォローができます。",
      view: "Ship を見る",
      pendingTitle: "レビューに送信しました",
      pendingBody:
        "Crafter Station の管理者がスパムや悪用がないか確認します。承認されると公開され、次の Ship からはそのまま公開されます。",
      all: "すべての Ship を見る",
      another: "もう一つ追加",
      topicTitle: "リリースを更新に変える",
      topicBody:
        "リポジトリの About の横にある歯車から crafter-ship トピックを追加してください。新しいリリースのたびに更新として投稿されます。",
      autoAction: "自動更新をオンにする",
      autoOn: "自動更新はオンです",
      autoOnBody: "このリポジトリの新しいリリースは、Ship の更新として投稿されます。",
    },
    batch: {
      selectToggle: "複数を選ぶ",
      selectCancel: "1つだけ選ぶ",
      selectLede:
        "まとめて公開したいプロジェクトにチェックを入れます。足りない項目は次の画面で補います。",
      selectAll: "{n} 件すべて選択",
      selected: "{n} 件選択中",
      review: "確認する",
      reviewTitle: "Ship を確認",
      reviewLede: "足りない項目を補い、準備できたものをまとめて公開します。",
      importing: "リポジトリを読み込み中...",
      ready: "準備完了",
      needs: "入力が必要",
      needsHint: "足りない項目を入力すると公開できます。",
      retry: "再試行",
      remove: "外す",
      showPreview: "プレビューを表示",
      hidePreview: "プレビューを閉じる",
      publishReady: "準備完了の {n} 件を公開",
      skipped: "{n} 件スキップ",
      back: "リポジトリ一覧に戻る",
      queued: "待機中",
      publishing: "公開中",
      published: "公開済み",
      inReview: "審査中",
      failed: "失敗",
      slugDuplicate: "このバッチ内の別の Ship が同じアドレスを使っています。",
      slugTaken: "このアドレスの Ship はすでにあります。別のものにしてください。",
      waiting: "{n} 秒後に再開",
      waitingNote: "Ship には1分あたりの上限があります。公開は自動で再開されます。",
      stop: "停止",
      doneTitle: "バッチが完了しました",
      countPublished: "公開 {n} 件",
      countReview: "審査中 {n} 件",
      countNotPublished: "未公開 {n} 件",
      publishRemaining: "残りを公開",
      view: "見る",
      topicTip:
        "{n} 件のリポジトリに crafter-ship トピックがありません。GitHub で追加すると、リリースごとに更新が投稿されます。",
      addSeveral: "複数を追加",
      empty: "リポジトリが残っていません。戻って選び直してください。",
    },
    agent: {
      title: "エージェントに任せる",
      body: "プロジェクトのフォルダで、これを Claude Code、Codex、または任意のコーディングエージェントに貼り付けてください。Crafter CLI で Ship の下書きを作り、公開前にあなたの確認を待ちます。",
      copy: "プロンプトをコピー",
      copied: "コピーしました",
    },
    errors: {
      nameRequired: "100文字以内で名前を入力してください。",
      slugInvalid: "3〜80文字の小文字、数字、途中のハイフンを使ってください。",
      taglineShort: "ひとこと説明は4文字以上必要です。",
      taglineLong: "ひとこと説明は180文字までです。",
      descriptionShort: "説明は20文字以上必要です。",
      descriptionLong: "説明は5000文字までです。",
      urlInvalid: "有効なウェブアドレスを入力してください。",
      imageInvalid: "カバーは有効なウェブアドレスにしてください。",
      invalidUrl: "github.com/あなた/プロジェクト のような有効なアドレスを貼り付けてください。",
      repoNotFound: "その公開 GitHub リポジトリが見つかりません。",
      rateLimited:
        "GitHub が現在リクエストを制限しています。1分後に再試行するか、手入力してください。",
      importFailed: "そのリンクを読み取れませんでした。手入力してください。",
      siteUnreachable: "そのサイトに接続できませんでした。リンクの綴りを確認してください。",
    },
    loading: "新しい Ship ページを読み込み中",
  },
}
