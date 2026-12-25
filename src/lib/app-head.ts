/** Head tags for signed-in pages: private, so never indexed. */
export function appHead(title: string, description: string) {
  const full = `${title} — CBC NEXUS`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
