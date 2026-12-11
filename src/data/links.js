/** Página pública da política de privacidade (na app iOS aponta para o site). */
export function privacyUrl() {
  const origin = import.meta.env.VITE_SHARE_ORIGIN ?? window.location.origin
  const base = import.meta.env.VITE_SHARE_BASE ?? import.meta.env.BASE_URL
  return `${origin}${base}privacy.html`
}
