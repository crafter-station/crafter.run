const host = "https://hotreload.crafter.run"
const locale = "/:lang(en|es|pt|zh|ja)"
const recap = ":slug(hot-reload-01-recap|hot-reload-02-recap)"
const old = "/events/hot-reload"

export const hotReloadRedirects = [
  [`${locale}${old}/:path*`, "/:lang/:path*"],
  [old, "/"],
  ["/api/hot-reload/badge/:edition/:number/:side", "/api/hot-reload/badge/:edition/:number/:side"],
  [`${old}/gallery`, "/gallery"],
  [`${old}/:folder(01|02)/recap/:asset+`, `${old}/:folder/recap/:asset+`],
  [`${old}/:edition(\\d+)/:path*`, "/:edition/:path*"],
  [`${old}/espresso/:asset+`, `${old}/espresso/:asset+`],
  ...["01.json", "02.json", "portrait.png"].map((file) => [
    `${old}/badge/${file}`,
    `${old}/badge/${file}`,
  ]),
  ...[
    "01.avif",
    "02.webp",
    "01-social.png",
    "02-social.png",
    "hand-1.webp",
    "hand-2.webp",
    "edge-left.svg",
    "edge-right.svg",
  ].map((file) => [`${old}/${file}`, `${old}/${file}`]),
  ["/events/stamps/hot-reload.webp", "/events/stamps/hot-reload.webp"],
  ["/og/art/hot-reload.svg", "/og/art/hot-reload.svg"],
  [`${locale}/blog/${recap}`, "/:lang/blog/:slug"],
  [`${locale}/blog/${recap}.md`, "/:lang/blog/:slug.md"],
  [`${locale}/blog/md/${recap}`, "/:lang/blog/:slug.md"],
  [`/blog/${recap}`, "/blog/:slug"],
  [`/blog/${recap}.md`, "/en/blog/:slug.md"],
  [`/blog/${recap}/:asset+`, "/blog/:slug/:asset+"],
  [`${locale}/admin/hot-reload/:path*`, "/:lang/admin/:path*"],
  [`${locale}/admin/events/hot-reload-:edition(\\d+)`, "/:lang/admin/:edition"],
].map(([source, destination]) => ({
  source,
  destination: `${host}${destination}`,
  permanent: true,
}))
