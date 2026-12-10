import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Avatar } from '../account/Avatar.jsx'

/** Contas cujo @username começa pelo texto escrito. Só montado com sessão iniciada. */
export function AccountSuggestions({ prefix, excludeIds, onPick }) {
  const results = useQuery(api.users.searchByUsername, { prefix })
  if (results === undefined) {
    return <p className="px-4 py-3 font-body text-sm text-ink-soft">A procurar…</p>
  }
  const options = results.filter((u) => !excludeIds.includes(u._id))
  if (options.length === 0) {
    return <p className="px-4 py-3 font-body text-sm text-ink-soft">Nenhuma conta encontrada.</p>
  }
  return (
    <ul role="listbox">
      {options.map((u) => (
        <li key={u._id}>
          <button
            type="button"
            role="option"
            aria-selected="false"
            // onMouseDown evita perder o foco antes do clique no iOS/desktop.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(u)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-ink/5"
          >
            <Avatar name={u.name} imageUrl={u.imageUrl} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-body font-medium text-ink">{u.name}</span>
              <span className="block truncate font-body text-sm text-ink-soft">@{u.username}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
