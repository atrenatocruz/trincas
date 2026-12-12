import { ConvexError } from 'convex/values'

/**
 * Mensagem legível em PT. Em produção o Convex esconde as mensagens de erros
 * que não sejam ConvexError, por isso há sempre um fallback.
 */
export function friendlyError(err, fallback = 'Algo correu mal. Verifica a ligação e tenta outra vez.') {
  if (err instanceof ConvexError) return String(err.data)
  const message = String(err?.message ?? '')
  if (/InvalidSecret|InvalidAccountId/i.test(message)) return 'Email ou palavra-passe errados. Se é a primeira vez, cria uma conta nova.'
  if (/already exists/i.test(message)) return 'Já existe uma conta com esse email.'
  if (/Invalid password/i.test(message)) return 'A palavra-passe tem de ter pelo menos 8 caracteres.'
  if (/TooManyFailedAttempts/i.test(message)) return 'Demasiadas tentativas. Tenta mais tarde.'
  return fallback
}
