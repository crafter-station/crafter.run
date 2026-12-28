import type { Locale } from "@/lib/i18n"

export type TeamMember = {
  username: string
  name: string
  role: string
  location?: string
  image: string
  bio: Record<Locale, string>
  skills: string[]
  github?: string
  linkedin?: string
  x?: string
  instagram?: string
  website?: string
  email?: string
  wechat?: string
  projects?: (string | { name: string; url: string })[]
  joinedYear?: number
  cal?: string
  listening?: {
    title: string
    artist: string
    cover?: string
    url?: string
  }
  timezone?: string
  alumni?: boolean
  hiddenFromRoster?: boolean
  clubs?: { icon: string; label: string }[]
  currently?: { label: string; value: string }[]
  stack?: { category: string; items: (string | { name: string; detail?: string })[] }[]
  software?: { category: string; items: (string | { name: string; detail?: string })[] }[]
  hardware?: { category: string; items: (string | { name: string; detail?: string })[] }[]
}

export const teamMembers: TeamMember[] = [
  {
    username: "shiara",
    alumni: true,
    name: "Shiara Arauzo",
    role: "Design Engineer",
    location: "Lima, Peru",
    timezone: "America/Lima",
    image: "/team/station-ink/shiara-cutout-v1.webp",
    bio: {
      en: "Name it and I'll learn it. Design engineer building across web, videogames and research. Building products where neuroscience meets user experience. Founder of Glitch Girls and organizer of #SheShips, empowering women across LATAM to build and ship.",
      es: "Nómbralo y lo aprenderé. Ingeniera de diseño construyendo en web, videojuegos e investigación. Construyendo productos donde la neurociencia se encuentra con la experiencia de usuario. Fundadora de Glitch Girls y organizadora de #SheShips, empoderando a mujeres en LATAM para construir y hacer ship.",
      pt: "Diga o nome e eu aprenderei. Engenheira de design construindo na web, videogames e pesquisa. Construindo produtos onde a neurociencia encontra a experiencia do usuario. Fundadora do Glitch Girls e organizadora do #SheShips, empoderando mulheres no LATAM para construir e fazer ship.",
      zh: "说出名字，我就能学会。设计工程师，横跨 Web、游戏和研究领域。打造让神经科学与用户体验相遇的产品。Glitch Girls 创始人、#SheShips 组织者，助力拉美女性去构建和 ship。",
      ja: "名前を挙げてくれれば、なんでも学びます。Web、ゲーム、リサーチを横断するデザインエンジニア。神経科学とユーザー体験が交わるプロダクトを作っています。Glitch Girls の創設者、#SheShips のオーガナイザーとして、LATAM の女性たちが作ってシップすることを後押ししています。",
    },
    skills: ["UI/UX Design", "React", "Figma", "TypeScript", "Astro", "Accessibility"],
    github: "https://github.com/shiarauzo",
    linkedin: "https://www.linkedin.com/in/shiara-arauzo/",
    x: "https://x.com/shiarauzo",
    instagram: "https://www.instagram.com/shiaraarauzo/",
    website: "https://shiara.design",
    projects: [
      { name: "essalud-cli", url: "https://www.npmjs.com/package/essalud-cli" },
      { name: "sheships", url: "https://sheships.org" },
      "Rubik Cube 3D",
      { name: "legalize-pe", url: "https://legalize-pe.crafter.ing/" },
      "Book Flip",
      "Halftone App",
      "Math Functions",
    ],
    cal: "https://cal.com/shiara-arauzo/30-min",
    joinedYear: 2024,
    listening: {
      title: "Sunflower",
      artist: "Post Malone, Swae Lee",
      cover: "/music/shiara.jpg",
      url: "https://www.youtube.com/watch?v=ApXoWvfEYVU&list=RDApXoWvfEYVU&start_radio=1",
    },
    clubs: [
      { icon: "🎮", label: "Gaming" },
      { icon: "🎨", label: "Design" },
      { icon: "🧠", label: "Neuroscience" },
      { icon: "🎵", label: "Music" },
      { icon: "☕", label: "Coffee" },
    ],
    currently: [
      { label: "building", value: "legalize-pe" },
      { label: "learning", value: "Arduino, C" },
      { label: "playing", value: "Spider-Man: Miles Morales" },
      { label: "obsessed with", value: "neuroscience + UX" },
    ],
    stack: [
      { category: "Languages", items: ["TypeScript", "JavaScript", "GDScript", "C"] },
      {
        category: "Frontend",
        items: ["React JS", "Next.js", "Tailwind", "HTML5", "CSS3", "Three.js", "WebGL"],
      },
      { category: "Backend", items: ["Clerk"] },
      { category: "AI", items: ["Claude Code", "v0"] },
      {
        category: "DevOps & Cloud",
        items: ["Vercel", "Supabase", "Trigger", "Neon", "Firecrawl", "GitHub Actions"],
      },
      { category: "Design", items: ["Figma", "Aseprite", "Blender", "Krita"] },
      { category: "Game", items: ["Godot", "Unity"] },
    ],
    software: [
      {
        category: "Editor & Terminal",
        items: [
          { name: "Zed", detail: "Code editor" },
          "Cursor",
          { name: "Claude", detail: "AI IDE" },
          { name: "Ghostty", detail: "Default terminal" },
          "Xcode",
        ],
      },
      {
        category: "Productivity",
        items: [
          "Granola",
          "Maca",
          "Linear",
          { name: "Obsidian", detail: "Second brain, notes & learning" },
          { name: "Übersicht", detail: "macOS desktop widgets" },
          "Google Calendar",
        ],
      },
      { category: "Media", items: ["DaVinci Resolve", "Screen Studio"] },
      { category: "Communication", items: ["Discord", "WhatsApp"] },
      { category: "Browser", items: ["DuckDuckGo", "Comet"] },
    ],
    hardware: [
      {
        category: "Computers",
        items: [
          { name: "MacBook Pro M4" },
          { name: "Redmi Note 13 Pro+", detail: "200MP camera" },
          { name: "Samsung Galaxy Tab S9 FE", detail: "SM-X510, Android 16" },
        ],
      },
      {
        category: "Audio & Video",
        items: [
          { name: "Meta Ray-Ban", detail: "Smart glasses, Classic Black" },
          { name: "AirPods Pro", detail: "Noise cancellation" },
        ],
      },
      {
        category: "Accessories",
        items: [
          { name: "Arduino UNO R3 WiFi", detail: "Robotics" },
          { name: "ESP32 DevKit", detail: "IoT microcontroller" },
        ],
      },
    ],
  },
  {
    username: "railly",
    name: "Railly Hugo",
    role: "Founder",
    location: "Buenos Aires, Argentina",
    timezone: "America/Argentina/Buenos_Aires",
    image: "/team/station-ink/railly-cutout-v1.webp",
    bio: {
      en: "Peruvian software engineer based in Buenos Aires. Software Engineer at Vercel Labs, founder of Crafter Station, principal creator of Petdex, and Codex Ambassador in Peru.",
      es: "Ingeniero de software peruano radicado en Buenos Aires. Software Engineer en Vercel Labs, fundador de Crafter Station, creador principal de Petdex y Codex Ambassador en Perú.",
      pt: "Engenheiro de software peruano baseado em Buenos Aires. Software Engineer na Vercel Labs, fundador da Crafter Station, principal criador do Petdex e Codex Ambassador no Peru.",
      zh: "常驻布宜诺斯艾利斯的秘鲁软件工程师。Vercel Labs 软件工程师、Crafter Station 创始人、Petdex 主要创作者，以及秘鲁的 Codex Ambassador。",
      ja: "ブエノスアイレス在住のペルー出身ソフトウェアエンジニア。Vercel Labs のソフトウェアエンジニア、Crafter Station の創設者、Petdex のメインクリエイター、そしてペルーの Codex Ambassador です。",
    },
    skills: ["Developer Tools", "Open Source", "AI", "TypeScript", "Community"],
    github: "https://github.com/Railly",
    linkedin: "https://linkedin.com/in/railly-hugo",
    x: "https://x.com/raillyhugo",
    website: "https://railly.dev",
    email: "hi@railly.dev",
    projects: [
      { name: "petdex", url: "https://github.com/crafter-station/petdex" },
      { name: "tinte", url: "https://www.tinte.dev" },
      "elements",
    ],
    cal: "https://cal.com/railly/30min",
    joinedYear: 2023,
    listening: {
      title: "Kilometros",
      artist: "Los Caligaris",
      cover: "/music/railly.webp",
      url: "https://www.youtube.com/watch?v=pW9MJdTnl5E&list=RDpW9MJdTnl5E&start_radio=1",
    },
    stack: [
      { category: "Languages", items: ["TypeScript"] },
      { category: "Frontend", items: ["Next.js 15", "Tailwind CSS"] },
      { category: "Backend", items: ["Bun", "Clerk", "Trigger.dev", "Resend"] },
      { category: "Database", items: ["Neon"] },
      { category: "AI", items: ["Claude Code", "Codex"] },
      { category: "DevOps & Cloud", items: ["Vercel"] },
      { category: "Tools", items: ["Cursor", "Biome"] },
    ],
    software: [
      { category: "Editor & Terminal", items: ["Ghostty"] },
      { category: "Design", items: ["Figma"] },
      {
        category: "Productivity",
        items: ["Obsidian", "Raycast", "Linear", "Toggl Track", "Notion Calendar"],
      },
      { category: "Media", items: ["Screen Studio"] },
      { category: "Communication", items: ["Discord & Slack"] },
      { category: "Browser", items: ["Comet"] },
    ],
    hardware: [
      {
        category: "Computers",
        items: [
          { name: "MacBook Pro M4 Pro", detail: '14", 24 GB RAM, 2025' },
          { name: "iPad Pro", detail: "M-series chip" },
          { name: "iPhone 15 Plus", detail: "Daily driver" },
          { name: "Apple Watch S10", detail: "Health tracking" },
        ],
      },
      {
        category: "Audio & Video",
        items: [
          { name: "AirPods Pro", detail: "Noise cancellation" },
          { name: "Shure MV7+", detail: "Podcast microphone + boom arm" },
          { name: "DJI Mic Mini", detail: "Wireless lavalier (2 TX + 1 RX)" },
          { name: "DJI Osmo Nano", detail: "Action camera, 128 GB" },
          { name: "Meta Ray-Ban", detail: "Smart glasses, Classic Black" },
        ],
      },
      {
        category: "Peripherals",
        items: [
          { name: "Keychron K2", detail: "Mechanical keyboard" },
          { name: "Cougar E-STAR 140", detail: "Electric standing desk" },
        ],
      },
      {
        category: "Accessories",
        items: [
          { name: "Anker 737 Power Bank", detail: "PowerCore 24K, portable charger" },
          { name: "Arduino UNO R4 WiFi", detail: "IoT projects" },
        ],
      },
    ],
  },
  {
    username: "cristianolivera1",
    name: "Cristian Olivera Chávez",
    role: "Software Engineer",
    location: "Lima, Peru",
    timezone: "America/Lima",
    image: "/team/station-ink/cristian-cutout-v1.webp",
    bio: {
      en: "Software engineer from Lima, Peru, building web products that make complex ideas easier to use. Focuses on frontend development with Angular and Next.js, and also works with Tailwind CSS, Laravel, and Spring Boot. Interested in clean, scalable software and thoughtful user experiences.",
      es: "Software engineer de Lima, Perú. Construye productos web —desde e-commerce hasta sistemas de gestión— que hacen más fáciles de usar ideas complejas. Se enfoca en desarrollo frontend con Angular y Next.js, y también trabaja con Tailwind CSS, Laravel y Spring Boot. Le interesan el código limpio, las soluciones escalables y las experiencias cuidadas.",
      pt: "Software engineer de Lima, Peru. Cria produtos web —de e-commerce a sistemas de gestão— que tornam ideias complexas mais fáceis de usar. Foca no desenvolvimento frontend com Angular e Next.js, e também trabalha com Tailwind CSS, Laravel e Spring Boot. Interessa-se por código limpo, soluções escaláveis e experiências bem pensadas.",
      zh: "来自秘鲁利马的软件工程师，致力于打造让复杂想法更易使用的 Web 产品，涵盖电商与管理系统。专注于使用 Angular 和 Next.js 进行前端开发，也使用 Tailwind CSS、Laravel 和 Spring Boot；关注整洁、可扩展的软件与贴心的用户体验。",
      ja: "ペルー・リマを拠点とするソフトウェアエンジニア。ECから管理システムまで、複雑なアイデアを使いやすくするWebプロダクトを開発しています。AngularとNext.jsを使ったフロントエンド開発を中心に、Tailwind CSS、Laravel、Spring Bootも扱います。クリーンで拡張性のあるソフトウェアと丁寧なユーザー体験を大切にしています。",
    },
    skills: [
      "Frontend Engineering",
      "Angular",
      "Next.js",
      "Tailwind CSS",
      "Laravel",
      "Spring Boot",
      "TypeScript",
      "JavaScript",
    ],
    github: "https://github.com/CristianOlivera1",
    linkedin: "https://linkedin.com/in/cristian-olivera-chavez",
    x: "https://x.com/CrisOliveraDev",
    website: "https://cristianolivera1.github.io",
    projects: [
      { name: "Openvid", url: "https://github.com/CristianOlivera1/openvid" },
      { name: "OpenHero", url: "https://github.com/CristianOlivera1/openhero" },
      { name: "Aura", url: "https://github.com/CristianOlivera1/Aura" },
      { name: "Mdverse", url: "https://github.com/CristianOlivera1/Mdverse" },
    ],
    joinedYear: 2026,
    listening: {
      title: "Your Love",
      artist: "The Outfield",
      cover: "/music/cristian.webp",
      url: "https://www.youtube.com/watch?v=4N1iwQxiHrs",
    },
    stack: [
      { category: "Languages", items: ["TypeScript", "JavaScript", "PHP", "Java", "Python"] },
      {
        category: "Frontend",
        items: [
          "Angular",
          "React",
          "Next.js",
          "Astro",
          "Tailwind CSS",
          "Radix UI",
          "shadcn/ui",
          "Three.js",
          "React Three Fiber",
          "Framer Motion",
          "GSAP",
        ],
      },
      {
        category: "Backend",
        items: ["Laravel", "Spring Boot", "Node.js", "Supabase", "REST APIs"],
      },
      { category: "Database", items: ["PostgreSQL", "MySQL"] },
      { category: "DevOps & Cloud", items: ["Cloudflare", "Vercel", "GitHub Actions"] },
    ],
    software: [
      {
        category: "Editor & Terminal",
        items: ["Visual Studio Code", "IntelliJ IDEA", "Cursor"],
      },
      {
        category: "AI & DevTools",
        items: ["GitHub Copilot", "Git", "GitHub Desktop", "Postman", "Docker Desktop"],
      },
      { category: "Database", items: ["DBeaver", "pgAdmin", "Supabase Studio"] },
      { category: "Design", items: ["Figma"] },
    ],
  },
  {
    username: "cuevaio",
    alumni: true,
    name: "Anthony Cueva",
    role: "Product Engineer",
    location: "Somewhere in the world",
    image: "/team/cueva.png",
    bio: {
      en: "Product engineer obsessed with shipping and building in public. Self-taught software engineer currently working at a crypto startup. Organizes IRL events to spread the shipping culture across LATAM and is on a mission to grow the Crafter Station community. Can help with career advice and shipping products.",
      es: "Ingeniero de producto obsesionado con shipear y construir en público. Ingeniero de software autodidacta trabajando actualmente en una startup de cripto. Organiza eventos IRL para difundir la cultura del shipeo en LATAM y tiene la misión de hacer crecer la comunidad de Crafter Station. Puede ayudar con consejos de carrera y shipeo de productos.",
      pt: "Engenheiro de produto obcecado em fazer ship e construir em publico. Engenheiro de software autodidata trabalhando atualmente em uma startup de cripto. Organiza eventos presenciais para espalhar a cultura do ship pelo LATAM e tem a missao de crescer a comunidade da Crafter Station. Pode ajudar com carreira e shipping de produtos.",
      zh: "痴迷于 ship 和公开构建的产品工程师。自学成才的软件工程师，目前在一家加密创业公司工作。组织线下活动在拉美传播 shipping 文化，并以壮大 Crafter Station 社区为使命。可以在职业建议和产品 ship 方面提供帮助。",
      ja: "シップすることと公開の場で開発することに夢中なプロダクトエンジニア。独学のソフトウェアエンジニアで、現在は暗号資産スタートアップで働いています。LATAM にシップの文化を広めるためオフラインイベントを主催し、Crafter Station コミュニティを育てることをミッションにしています。キャリア相談やプロダクトのシップの相談に乗れます。",
    },
    skills: [
      "Next.js",
      "TypeScript",
      "PostgreSQL",
      "Vercel",
      "React",
      "Astro",
      "Content Creation",
      "Career Advice",
    ],
    github: "https://github.com/cuevaio",
    linkedin: "https://linkedin.com/in/cuevaio",
    x: "https://x.com/cuevaio",
    instagram: "https://www.instagram.com/cueva.io",
    website: "https://www.cueva.io",
    projects: ["text0", "lupa"],
    cal: "https://cal.com/cuevaio/30min",
    joinedYear: 2023,
    listening: {
      title: "Call It Fate, Call It Karma",
      artist: "The Strokes",
      cover: "/music/cueva.jpeg",
      url: "https://music.youtube.com/watch?v=Txn5-dKLFHg",
    },
    stack: [
      { category: "Languages", items: ["TypeScript"] },
      { category: "Frontend", items: ["React", "ShadCN", "Next.js"] },
      {
        category: "Backend",
        items: [
          "BetterAuth",
          "Clerk",
          "Polar",
          "Stripe",
          "Unkey",
          "Kapso",
          "WasenderAPI",
          "Trigger.dev",
        ],
      },
      { category: "Database", items: ["Neon"] },
      { category: "AI", items: ["AI SDK", "AI Gateway"] },
      { category: "DevOps & Cloud", items: ["Cloudflare R2"] },
      { category: "Tools", items: ["Posthog"] },
    ],
    software: [
      { category: "Editor & Terminal", items: ["Ghostty", "OpenCode"] },
      { category: "Productivity", items: ["Google Calendar"] },
    ],
    hardware: [
      {
        category: "Computers",
        items: [
          { name: "MacBook Pro M4" },
          { name: "iPhone 15" },
          { name: "Apple Watch S10", detail: "Health tracking" },
        ],
      },
      {
        category: "Audio & Video",
        items: [
          { name: "Meta Ray-Ban", detail: "Smart glasses, Classic Black" },
          { name: "AirPods Pro", detail: "Noise cancellation" },
          { name: "Elgato Key Light", detail: "Studio light, 2800 lm, app-controlled" },
          { name: "DJI Mic Mini", detail: "Wireless mic, 2 TX + 1 RX" },
        ],
      },
      { category: "Accessories", items: [{ name: "Arduino UNO R3 WiFi" }] },
    ],
  },
  {
    username: "emmy",
    alumni: true,
    name: "Emmy Arias",
    role: "Growth & Marketing",
    location: "Bogota, Colombia",
    image: "/team/emmy.png",
    bio: {
      en: "Growth and marketing strategist with an anthropology background that shapes how she thinks about products: starting with people, not solutions. Expert in automation and AI workflows, she finds elegant ways to solve complex distribution challenges.",
      es: "Estratega de growth y marketing con formación en antropología que define cómo piensa sobre productos: empezando por las personas, no por las soluciones. Experta en automatización y flujos de IA, encuentra formas elegantes de resolver desafíos de distribución.",
      pt: "Estrategista de growth e marketing com formacao em antropologia que molda como pensa sobre produtos: comecando pelas pessoas, nao pelas solucoes. Especialista em automacao e fluxos de IA, encontra formas elegantes de resolver desafios de distribuicao.",
      zh: "拥有人类学背景的增长与营销策略师，这塑造了她思考产品的方式：从人出发，而不是从解决方案出发。她是自动化和 AI 工作流专家，善于用优雅的方式解决复杂的分发难题。",
      ja: "人類学のバックグラウンドを持つグロース・マーケティング戦略家。その視点が、ソリューションではなく人から考えるプロダクト観を形作っています。自動化と AI ワークフローのエキスパートとして、複雑なディストリビューションの課題をエレガントに解決します。",
    },
    skills: ["Growth", "Marketing", "n8n", "Automation", "AI Workflows", "Kapso"],
    github: "https://github.com/estparcae",
    linkedin: "https://www.linkedin.com/in/ed-pardo/",
    website: "https://emmy-pardo.vercel.app",
    cal: "https://cal.com/emms-pardo/30min",
    joinedYear: 2025,
    listening: {
      title: "Cemetery Drive",
      artist: "My Chemical Romance",
      cover: "/music/emmy.jpg",
      url: "https://www.youtube.com/watch?v=02W8DAnKvlA&list=RD02W8DAnKvlA&start_radio=1",
    },
  },
  {
    username: "cris",
    name: "Cristian Correa",
    role: "Data & Software Engineer",
    location: "Bogota, Colombia",
    timezone: "America/Bogota",
    image: "/team/station-ink/cris-cutout-v5.webp",
    bio: {
      en: "Software engineer and statistician with deep roots in big data engineering. Founder of Croma, an API for government data, and before that of Kebo, an open-source AI financial agent used by 100k+ people across LATAM. Eight years in tech: data foundations at Rappi, Platzi and Nubank, and real-time products taken from zero to one.",
      es: "Ingeniero de software y estadístico con raíces profundas en ingeniería de big data. Fundador de Croma, una API para datos gubernamentales, y antes de Kebo, un agente financiero de IA open source usado por más de 100k personas en LATAM. Ocho años en tech: infraestructura de datos en Rappi, Platzi y Nubank, y productos en tiempo real llevados de cero a uno.",
      pt: "Engenheiro de software e estatistico com raizes profundas em engenharia de big data. Fundador da Croma, uma API para dados governamentais, e antes disso da Kebo, um agente financeiro de IA open source usado por mais de 100 mil pessoas na LATAM. Oito anos em tech: infraestrutura de dados na Rappi, Platzi e Nubank, e produtos em tempo real levados do zero ao um.",
      zh: "深耕大数据工程的软件工程师兼统计学家。政府数据 API 平台 Croma 的创始人，此前创办 Kebo，一个在拉美被 10 万+ 人使用的开源 AI 财务助手。八年从业经历：在 Rappi、Platzi 和 Nubank 打造数据基础设施，并把实时产品从 0 做到 1。",
      ja: "ビッグデータエンジニアリングに深く根ざしたソフトウェアエンジニア兼統計家。政府データ API を提供する Croma の創業者で、その前は LATAM で 10 万人以上に使われるオープンソースの AI 家計エージェント Kebo を立ち上げました。テック業界 8 年、Rappi・Platzi・Nubank でデータ基盤を築き、リアルタイムプロダクトをゼロからイチへと届けています。",
    },
    skills: [
      "Data Engineering",
      "Machine Learning",
      "Real-time",
      "Python",
      "TypeScript",
      "dbt",
      "SQL",
    ],
    github: "https://github.com/camilocbarrera",
    linkedin: "https://www.linkedin.com/in/cristiancamilocorrea/",
    x: "https://x.com/camilocbarrera",
    instagram: "https://www.instagram.com/cristiancorrea.xyz/",
    website: "https://cris.fast",
    email: "cristian.correa.cs@gmail.com",
    projects: [
      { name: "croma", url: "https://usecroma.com" },
      { name: "kebo", url: "https://kebo.app" },
      { name: "hackathon.lat", url: "https://www.hackathon.lat" },
      { name: "maca", url: "https://maca.sh" },
      { name: "c3", url: "https://c3.crafter.run" },
      { name: "latex0", url: "https://latex0.crafter.run" },
      { name: "sql4all", url: "https://sql4all.org" },
      { name: "dag sketch", url: "https://dag.cris.fast" },
    ],
    cal: "https://cal.com/cristian-correa/30min",
    joinedYear: 2024,
    listening: {
      title: "Claude's Plan",
      artist: "Jeff Guo",
      url: "https://www.youtube.com/watch?v=9kT0oLBPiOw&list=RD9kT0oLBPiOw&start_radio=1",
    },
    stack: [
      { category: "Languages", items: ["Python", "TypeScript", "SQL"] },
      { category: "Frontend", items: ["React", "ShadCN", "Next.js"] },
      { category: "Backend", items: ["Clerk", "Polar", "Stripe"] },
      { category: "Database", items: ["Neon"] },
      { category: "Data", items: ["dbt", "BigQuery", "Redshift", "Airflow"] },
      { category: "AI", items: ["AI SDK", "AI Gateway"] },
      { category: "Tools", items: ["Posthog"] },
    ],
  },
  {
    username: "nicolas",
    name: "Nicolas Vargas",
    role: "AI Engineer",
    location: "Bogota, Colombia",
    image: "/team/station-ink/nicolas-cutout-v1.webp",
    bio: {
      en: "Backend developer focused on cloud and AI-driven solutions. Specializes in serverless technologies, cloud architecture, and building scalable, high-performance applications with clean abstractions.",
      es: "Desarrollador backend enfocado en soluciones cloud e impulsadas por IA. Especializado en serverless, arquitectura cloud y aplicaciones escalables con abstracciones limpias.",
      pt: "Desenvolvedor backend focado em solucoes cloud e orientadas por IA. Especializado em serverless, arquitetura cloud e aplicacoes escalaveis com abstracoes limpas.",
      zh: "专注于云和 AI 驱动解决方案的后端开发者。擅长 serverless 技术、云架构，以及构建抽象清晰、可扩展的高性能应用。",
      ja: "クラウドと AI 主導のソリューションに注力するバックエンド開発者。サーバーレス技術、クラウドアーキテクチャ、そしてクリーンな抽象化を備えたスケーラブルで高性能なアプリケーションの構築を得意としています。",
    },
    skills: ["Go", "TypeScript", "AWS", "SST", "Docker", "Kubernetes"],
    github: "https://github.com/MrUprizing",
    x: "https://x.com/MrUprizing",
    website: "https://uprizing.me/",
    cal: "https://cal.com/uprizing/30min",
    joinedYear: 2025,
    listening: {
      title: "Rosones",
      artist: "Fuerza Regida",
      url: "https://www.youtube.com/watch?v=9SsSl3qoOSw&list=RD9SsSl3qoOSw&start_radio=1",
    },
    stack: [
      { category: "Languages", items: ["TypeScript", "Go", "SQL"] },
      { category: "Frontend", items: ["Shadcn UI", "NextJs", "Svelte", "Tailwind"] },
      {
        category: "Backend",
        items: [
          "Hono ❤️",
          "ElysiaJs",
          "Echo",
          "Fiber",
          "Zod ❤️",
          "Better Auth ❤️",
          "Bun Js ❤️",
          "Turborepo",
          "Node Js",
          "Resend ❤️",
        ],
      },
      { category: "Database", items: ["PostgreSQL", "SQLite", "Redis", "DynamoDB"] },
      {
        category: "AI",
        items: [
          "Ai SDK ❤️",
          "Anthropic AI Api",
          "Mistral AI Api",
          "Firecrawl Api",
          "V0 & Api ❤️",
          "AWS Bedrock",
          "Claude Code",
          "Vercel AI Gateway",
        ],
      },
      {
        category: "DevOps & Cloud",
        items: [
          "Pulumi",
          "SST ❤️",
          "Docker",
          "GitHub Actions",
          "Kubernetes",
          "Aws ❤️",
          "Gcp",
          "Vercel ❤️",
          "Supabase",
          "Cloudinary",
          "Neon",
          "Upstash",
        ],
      },
      { category: "Design", items: ["Figma"] },
    ],
  },
  {
    username: "nacho",
    name: "Ignacio Velásquez",
    role: "Growth & Automation",
    location: "Arequipa, Peru",
    image: "/team/station-ink/nacho-cutout-v1.webp",
    bio: {
      en: "Growth and automation specialist focused on helping products reach the right people. Builds systems that scale distribution and community engagement across LATAM.",
      es: "Especialista en growth y automatización enfocado en ayudar a productos a llegar a las personas correctas. Construye sistemas que escalan distribución y comunidad en LATAM.",
      pt: "Especialista em growth e automacao focado em ajudar produtos a chegar nas pessoas certas. Constroi sistemas que escalam distribuicao e comunidade no LATAM.",
      zh: "专注于帮助产品触达对的人的增长与自动化专家。构建能在拉美规模化分发和社区互动的系统。",
      ja: "プロダクトを適切な人に届けることに注力する、グロースと自動化のスペシャリスト。LATAM 全体でディストリビューションとコミュニティエンゲージメントをスケールさせる仕組みを作っています。",
    },
    skills: ["Automation", "AI", "Notion", "Product Hunt", "Growth Hacking", "Content Marketing"],
    github: "https://github.com/TheVeller",
    linkedin: "https://www.linkedin.com/in/ignacio-vel%C3%A1squez-franco-3a5765204/",
    website: "https://theveller.dev/",
    cal: "https://cal.com/ignacio-velasquez-franco/30min",
    joinedYear: 2025,
  },
  {
    username: "ignacio",
    name: "Ignacio Rueda",
    role: "Backend Engineer",
    location: "Lima, Peru",
    image: "/team/station-ink/ignacio-cutout-v1.webp",
    bio: {
      en: "Backend engineer focused on building reliable, performant APIs and systems. Loves Go and distributed systems.",
      es: "Ingeniero backend enfocado en construir APIs y sistemas confiables y de alto rendimiento. Le apasiona Go y los sistemas distribuidos.",
      pt: "Engenheiro backend focado em construir APIs e sistemas confiaveis e performantes. Apaixonado por Go e sistemas distribuidos.",
      zh: "专注于构建可靠、高性能 API 和系统的后端工程师。热爱 Go 和分布式系统。",
      ja: "信頼性が高くパフォーマンスに優れた API とシステムの構築に注力するバックエンドエンジニア。Go と分散システムが大好きです。",
    },
    skills: ["Go", "Python", "PostgreSQL", "Docker", "REST APIs", "Distributed Systems"],
    github: "https://github.com/Jibaru",
    linkedin: "https://www.linkedin.com/in/ignacior97/",
    website: "https://jibaru.dev",
    cal: "https://cal.com/irueda/30min",
    joinedYear: 2024,
    software: [{ category: "Media", items: ["FFmpeg", "OBS", "Filmora"] }],
    hardware: [
      {
        category: "Computers",
        items: [
          { name: "MacBook Pro M4", detail: "14-inch, work" },
          { name: "Lenovo Legion", detail: "Windows — 3D & editing" },
          { name: "Lenovo ThinkPad", detail: "Linux" },
        ],
      },
      {
        category: "Audio & Video",
        items: [
          { name: "Razer Seiren Mini", detail: "Microphone" },
          { name: "GoPro 13 Black", detail: "Action camera" },
        ],
      },
    ],
  },
  {
    username: "liz",
    name: "Liz Riveros",
    role: "Project Manager",
    location: "Lima, Peru",
    image: "/team/station-ink/liz-cutout-v3.webp",
    bio: {
      en: "Project manager who keeps the team aligned, the roadmap honest, and the shipping cadence high. Brings structure to chaos without slowing things down.",
      es: "Project manager que mantiene al equipo alineado, el roadmap honesto y el ritmo de shipeo alto. Aporta estructura al caos sin frenar las cosas.",
      pt: "Project manager que mantem o time alinhado, o roadmap honesto e o ritmo de ship alto. Traz estrutura ao caos sem desacelerar as coisas.",
      zh: "让团队保持一致、路线图保持诚实、ship 节奏保持高频的项目经理。在不拖慢速度的前提下给混乱带来秩序。",
      ja: "チームの足並みを揃え、ロードマップを正直に保ち、シップのペースを高く維持するプロジェクトマネージャー。スピードを落とさずに、カオスに構造をもたらします。",
    },
    skills: ["Project Management", "Agile", "Scrum", "Leadership", "Communication", "Notion"],
    github: "https://github.com/LizethRiveros",
    linkedin: "https://www.linkedin.com/in/lizethriveros/",
    joinedYear: 2024,
  },
  {
    username: "gabriel",
    alumni: true,
    hiddenFromRoster: true,
    name: "Gabriel Antunes",
    role: "AI Engineer · Full-Stack",
    location: "Vila Velha, Brazil",
    image: "/team/gabriel.png",
    bio: {
      en: "Full-stack developer specializing in front-end development with solid experience in Docker and service scalability. Versatile across front-end and back-end environments and passionate about challenging projects.",
      es: "Full-stack developer especializado en frontend con experiencia sólida en Docker y escalabilidad de servicios. Versátil en frontend y backend, y apasionado por proyectos desafiantes.",
      pt: "Full-stack developer especializado em frontend com experiencia solida em Docker e escalabilidade de servicos. Versatil em frontend e backend, e apaixonado por projetos desafiantes.",
      zh: "专精前端开发的全栈开发者，在 Docker 和服务可扩展性方面经验扎实。能灵活穿梭于前后端环境，热爱有挑战的项目。",
      ja: "フロントエンドを専門とするフルスタック開発者。Docker とサービスのスケーラビリティに確かな経験があります。フロントエンドとバックエンドの両方を柔軟にこなし、挑戦しがいのあるプロジェクトに情熱を注いでいます。",
    },
    skills: [
      "Python",
      "Go",
      "TypeScript",
      "React",
      "Angular",
      "Node.js",
      "Docker",
      "LangChain",
      "PostgreSQL",
    ],
    github: "https://github.com/antunesgabriel",
    linkedin: "https://www.linkedin.com/in/gabriel-antunes/",
    joinedYear: 2026,
  },
  {
    username: "tarmeno",
    name: "Carlos Tarmeno",
    role: "Co-founder · Frontend Engineer",
    location: "Lima, Peru",
    image: "/team/station-ink/tarmeno-cutout-v1.webp",
    bio: {
      en: "Co-founder of Crafter Station and Frontend Developer at Kambista. Trained in Software Engineering at UNMSM, with four years building web and mobile apps for fintech and enterprise systems, and bringing AI tools into product development.",
      es: "Cofundador de Crafter Station y Frontend Developer en Kambista. Formado en Ingeniería de Software en la UNMSM, con cuatro años construyendo apps web y móviles para fintech y sistemas empresariales, e integrando herramientas de IA en el desarrollo de productos.",
      pt: "Cofundador da Crafter Station e Frontend Developer na Kambista. Formado em Engenharia de Software na UNMSM, com quatro anos construindo apps web e mobile para fintech e sistemas empresariais, e integrando ferramentas de IA no desenvolvimento de produtos.",
      zh: "Crafter Station 联合创始人，Kambista 前端开发者。毕业于圣马科斯国立大学（UNMSM）软件工程专业，四年来为金融科技和企业系统开发 Web 与移动应用，并将 AI 工具融入产品开发。",
      ja: "Crafter Station の共同創業者で、Kambista のフロントエンド開発者。サン・マルコス国立大学（UNMSM）でソフトウェア工学を学び、4年間フィンテックや業務システム向けの Web・モバイルアプリを開発。AI ツールをプロダクト開発に取り入れています。",
    },
    skills: ["React", "TypeScript", "Next.js", "CSS", "JavaScript", "Accessibility"],
    github: "https://github.com/carlosdtn",
    linkedin: "https://www.linkedin.com/in/carlos-tarmeno/",
    website: "https://www.carlostarmeno.com/",
    joinedYear: 2024,
  },
  {
    username: "juan",
    alumni: true,
    name: "Juan Ortega",
    role: "Software Engineer",
    location: "Bogotá, Colombia",
    image: "/team/juan.png",
    bio: {
      en: "Software engineer focused on shipping useful tools that solve real-world problems for Latin Americans abroad.",
      es: "Ingeniero de software enfocado en construir herramientas útiles que resuelven problemas reales para latinoamericanos en el exterior.",
      pt: "Engenheiro de software focado em criar ferramentas úteis que resolvem problemas reais para latino-americanos no exterior.",
      zh: "软件工程师，专注于构建能为海外拉美人解决真实问题的实用工具。",
      ja: "ソフトウェアエンジニア。海外にいるラテンアメリカの人々の現実の課題を解決する、便利なツールをつくることに注力しています。",
    },
    skills: ["TypeScript", "Next.js", "React", "Node.js", "PostgreSQL", "Product Engineering"],
    github: "https://github.com/juanortega10",
    linkedin: "https://www.linkedin.com/in/juanortegariveros/",
    joinedYear: 2026,
  },
  {
    username: "edward",
    name: "Edward Ramos",
    role: "Co-founder · Senior Frontend Engineer",
    location: "Lima, Peru",
    timezone: "America/Lima",
    image: "/team/station-ink/edward-cutout-v1.webp",
    bio: {
      en: "Co-founder of Crafter Station and Senior Frontend Developer at Atlantic City Casino & Sports. Software Engineering graduate from UNMSM with 4+ years in tech, leading web features for complex scenarios and keeping production software reliable.",
      es: "Cofundador de Crafter Station y Senior Frontend Developer en Atlantic City Casino & Sports. Egresado de Ingeniería de Software de la UNMSM, con más de cuatro años en la industria, lidera features web para escenarios complejos y cuida la confiabilidad del software en producción.",
      pt: "Cofundador da Crafter Station e Senior Frontend Developer na Atlantic City Casino & Sports. Formado em Engenharia de Software pela UNMSM, com mais de quatro anos na indústria, lidera features web para cenários complexos e cuida da confiabilidade do software em produção.",
      zh: "Crafter Station 联合创始人，Atlantic City Casino & Sports 高级前端开发者。毕业于圣马科斯国立大学（UNMSM）软件工程专业，拥有四年以上行业经验，负责复杂场景下的 Web 功能实现，并保障生产环境软件的质量与可靠性。",
      ja: "Crafter Station の共同創業者で、Atlantic City Casino & Sports のシニアフロントエンド開発者。サン・マルコス国立大学（UNMSM）ソフトウェア工学科卒、業界経験4年以上。複雑なシナリオの Web 機能の実装をリードし、本番環境のソフトウェアの品質と信頼性を守っています。",
    },
    skills: ["React", "TypeScript", "Next.js", "Tailwind CSS", "Design Systems", "Playwright"],
    github: "https://github.com/EdwardR0507",
    linkedin: "https://www.linkedin.com/in/edwardramosvillarreal/",
    x: "https://x.com/EdRamosV",
    website: "https://www.edwardr.dev/",
    projects: [
      { name: "meet.up", url: "https://meetup.crafter.run" },
      { name: "Pawboard", url: "https://www.pawboard.dev" },
      { name: "GitHunter", url: "https://www.githunter.dev" },
      "elements",
    ],
    joinedYear: 2024,
    listening: {
      title: "Ditto",
      artist: "NewJeans",
      cover: "/music/edward.jpg",
      url: "https://www.youtube.com/watch?v=-g9I2neQR7w",
    },
    stack: [
      { category: "Languages", items: ["JavaScript", "TypeScript", "Python", "Dart"] },
      {
        category: "Frontend",
        items: [
          "React",
          "Next.js",
          "Tailwind",
          "Bootstrap",
          "MUI",
          "Flutter",
          "ShadCN",
          "Zustand",
          "TanStack Query",
          "Astro",
        ],
      },
      { category: "Backend", items: ["Node.js", "Express", "Flask"] },
      { category: "Database", items: ["PostgreSQL", "SQLite", "Redis"] },
      { category: "AI", items: ["Cursor", "v0"] },
      { category: "DevOps & Cloud", items: ["Vercel"] },
    ],
    software: [
      { category: "Editor & Terminal", items: ["Cursor", "VS Code", "Ghostty"] },
      {
        category: "Productivity",
        items: ["Obsidian", "Notion", "Linear", "Raycast", "Google Calendar"],
      },
      { category: "Communication", items: ["Discord", "Slack", "WhatsApp"] },
      { category: "Browser", items: ["Brave", "Comet"] },
    ],
    hardware: [
      {
        category: "Computers",
        items: [
          { name: "MacBook Pro M5 Pro" },
          { name: "iPhone 16e" },
          { name: "Apple Watch S11", detail: "Health tracking" },
        ],
      },
    ],
  },
  {
    username: "henryjing",
    name: "Henry Jing",
    role: "China Community Lead",
    location: "Beijing, China",
    timezone: "Asia/Shanghai",
    image: "/team/station-ink/henryjing-cutout-v1.webp",
    bio: {
      en: "China Community Lead at Crafter Station, connecting developers, open-source projects, and technology teams across China and Latin America. Focused on AI, developer tools, and global innovation, he uses content, events, and community collaboration to help products, experience, and opportunities move between both regions.",
      es: "Líder de la comunidad de Crafter Station en China, conectando a developers, proyectos open source y equipos de tecnología de China y Latinoamérica. Enfocado en IA, herramientas para developers e innovación global, usa contenido, eventos y colaboración comunitaria para que productos, aprendizajes y oportunidades circulen entre ambas regiones.",
      pt: "Líder da comunidade da Crafter Station na China, conectando developers, projetos open source e equipes de tecnologia da China e da América Latina. Com foco em IA, ferramentas para developers e inovação global, usa conteúdo, eventos e colaboração comunitária para aproximar produtos, aprendizados e oportunidades das duas regiões.",
      zh: "Crafter Station 中国社区负责人，致力于连接中国与拉美的开发者、开源项目和技术团队。关注 AI、开发者工具与全球创新，通过内容、活动和社区合作，让两地的产品、经验与机会更容易被彼此看见和使用。",
      ja: "Crafter Station の中国コミュニティリードとして、中国とラテンアメリカの開発者、オープンソースプロジェクト、テクノロジーチームをつないでいます。AI、開発者ツール、グローバルなイノベーションに注目し、コンテンツ、イベント、コミュニティ連携を通じて、両地域のプロダクト、知見、機会が互いに届きやすくなるよう取り組んでいます。",
    },
    skills: [
      "China–LatAm",
      "Community Building",
      "Developer Relations",
      "Events",
      "Content",
      "AI & DevTools",
    ],
    github: "https://github.com/henryjing96",
    linkedin: "https://www.linkedin.com/in/henryjing96/",
    email: "henryking0126@gmail.com",
    wechat: "henrywantswlb",
    joinedYear: 2026,
    listening: {
      title: "San Juan Sunset",
      artist: "Deodato",
      cover: "/music/henryjing.jpg",
      url: "https://open.spotify.com/track/0Pq0mOdgFXTezl6mMt8a39",
    },
    software: [
      { category: "Productivity", items: ["Obsidian", "Linear"] },
      {
        category: "Communication",
        items: ["WeChat", "Feishu", "WhatsApp"],
      },
    ],
  },
]

export const activeTeamMembers = teamMembers.filter(
  (member) => !member.alumni && !member.hiddenFromRoster,
)

export const alumniTeamMembers = teamMembers.filter(
  (member) => member.alumni && !member.hiddenFromRoster,
)

export const featuredTeamMembers = ["railly", "ignacio", "liz", "edward"].flatMap((username) => {
  const member = activeTeamMembers.find((person) => person.username === username)
  return member ? [member] : []
})

export const teamAreas = ["engineering", "design", "growth", "community"] as const

export type TeamArea = (typeof teamAreas)[number]

const areaPatterns: Record<TeamArea, RegExp> = {
  engineering: /engineer|developer|full-stack/i,
  design: /design/i,
  growth: /growth|marketing|automation/i,
  community: /community|project manager|founder/i,
}

export function memberAreas(member: TeamMember): TeamArea[] {
  return teamAreas.filter((area) => areaPatterns[area].test(member.role))
}

export function countryCount(members: TeamMember[]) {
  const countries = members.flatMap((member) => {
    const country = member.location?.split(",").at(-1)?.trim()
    return country ? [country] : []
  })
  return new Set(countries).size
}

export function primaryLink(member: TeamMember) {
  return member.linkedin ?? member.github ?? member.website ?? member.x
}

export function getTeamMember(username: string) {
  return teamMembers.find((member) => member.username === username)
}
