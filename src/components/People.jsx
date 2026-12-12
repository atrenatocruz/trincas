import { useEffect, useState } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Avatar } from '../account/Avatar.jsx'

/** Uma pessoa: foto, nome, @username e, à direita, uma ação. `dark`: em cima do pano verde. */
export function PersonRow({ person, action, dark = false }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar name={person.name} imageUrl={person.imageUrl} size="md" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-body text-base font-semibold ${dark ? 'text-paper' : 'text-ink'}`}>
          {person.name}
        </span>
        {person.username && (
          <span className={`block truncate font-body text-sm ${dark ? 'text-paper/60' : 'text-ink-soft'}`}>
            @{person.username}
          </span>
        )}
      </span>
      {action}
    </li>
  )
}

/** Botão pequeno de uma linha de pessoa. `variant`: primary (cheio), quiet (texto), done (feito). */
export function RowButton({ children, onClick, variant = 'primary', disabled }) {
  const styles = {
    primary: 'bg-garnet text-paper shadow-card',
    quiet: 'text-ink-soft',
    done: 'bg-ink/5 text-ink-soft',
  }
  return (
    <button
      type="button"
      disabled={disabled || variant === 'done'}
      onClick={onClick}
      className={`shrink-0 rounded-full px-4 py-2 font-display text-sm font-semibold transition-transform active:scale-95 disabled:active:scale-100 ${styles[variant]}`}
    >
      {children}
    </button>
  )
}

function useDebounced(value, ms) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return debounced
}

/** Pesquisa de pessoas por nome ou @username. `renderAction(pessoa)` dá o botão de cada resultado. */
export function PeopleSearch({ renderAction, autoFocus = false }) {
  const [text, setText] = useState('')
  const query = useDebounced(text.trim(), 250)
  const results = useQuery(api.friends.searchPeople, query.length >= 2 ? { text: query } : 'skip')

  return (
    <div>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          type="search"
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nome ou @username"
          aria-label="Procurar pessoas"
          className="w-full rounded-xl border border-ink/15 bg-white py-3 pl-11 pr-4 font-body text-base text-ink placeholder:text-ink-soft/60 focus:border-garnet focus:outline-none"
        />
      </div>
      {query.length >= 2 && (
        <div className="mt-2">
          {results === undefined ? (
            <p className="py-3 font-body text-sm text-ink-soft">A procurar…</p>
          ) : results.length === 0 ? (
            <p className="py-3 font-body text-sm text-ink-soft">Ninguém encontrado com “{query}”.</p>
          ) : (
            <ul className="divide-y divide-ink/10">
              {results.map((person) => (
                <PersonRow key={person._id} person={person} action={renderAction(person)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
