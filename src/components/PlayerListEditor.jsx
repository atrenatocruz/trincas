import { Avatar } from '../account/Avatar.jsx'
import { AccountSuggestions } from './AccountSuggestions.jsx'

/**
 * @typedef {{ name: string, userId?: string, username?: string, imageUrl?: string|null }} PlayerDraft
 *
 * `lockedPlayer`: o dono da sessão, sempre a jogar e não removível.
 * `canSearch`: escrever "@..." procura contas para ligar ao jogador.
 */
export function PlayerListEditor({
  players,
  onChange,
  lockedPlayer = null,
  canSearch = false,
  minPlayers = 2,
}) {
  const total = players.length + (lockedPlayer ? 1 : 0)
  const linkedIds = [lockedPlayer?.userId, ...players.map((p) => p.userId)].filter(Boolean)

  function update(index, value) {
    const next = [...players]
    next[index] = value
    onChange(next)
  }

  function addPlayer() {
    onChange([...players, { name: '' }])
  }

  function removePlayer(index) {
    onChange(players.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      {lockedPlayer && (
        <div className="flex items-center gap-3 rounded-lg border border-ink/10 bg-paper-dark/60 px-4 py-2.5">
          <Avatar name={lockedPlayer.name} imageUrl={lockedPlayer.imageUrl} size="sm" />
          <span className="min-w-0 flex-1 truncate font-body font-medium text-ink">{lockedPlayer.name}</span>
          <span className="font-body text-xs font-medium uppercase tracking-wide text-ink-soft">Tu</span>
        </div>
      )}

      {players.map((player, i) => {
        const label = player.name || `jogador ${i + 1 + (lockedPlayer ? 1 : 0)}`
        const removable = total > minPlayers
        const query = player.name.trim()
        const searching = canSearch && !player.userId && query.startsWith('@') && query.length >= 3

        return (
          <div key={i}>
            <div className="flex items-center gap-2">
              {player.userId ? (
                <div className="flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-garnet/40 bg-white px-4 py-2.5">
                  <Avatar name={player.name} imageUrl={player.imageUrl} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-body font-medium text-ink">{player.name}</span>
                    <span className="block truncate font-body text-xs text-ink-soft">@{player.username}</span>
                  </span>
                </div>
              ) : (
                <input
                  type="text"
                  value={player.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                  placeholder={canSearch ? 'Nome ou @username' : `Jogador ${i + 1}`}
                  autoCapitalize={query.startsWith('@') ? 'none' : 'words'}
                  autoCorrect="off"
                  className="min-w-0 flex-1 rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-base text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none"
                />
              )}
              {(removable || player.userId) && (
                <button
                  type="button"
                  onClick={() => (player.userId ? update(i, { name: '' }) : removePlayer(i))}
                  aria-label={player.userId ? `Desligar conta de ${player.name}` : `Remover ${label}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-soft active:text-garnet"
                >
                  ✕
                </button>
              )}
            </div>
            {searching && (
              <div className="mt-1 overflow-hidden rounded-lg border border-ink/10 bg-white shadow-card">
                <AccountSuggestions
                  prefix={query}
                  excludeIds={linkedIds}
                  onPick={(u) =>
                    update(i, {
                      name: u.name ?? u.username,
                      userId: u._id,
                      username: u.username,
                      imageUrl: u.imageUrl,
                    })
                  }
                />
              </div>
            )}
          </div>
        )
      })}

      <button
        type="button"
        onClick={addPlayer}
        className="w-full rounded-lg border border-dashed border-ink/25 py-3 font-display font-semibold text-ink-soft active:border-garnet active:text-garnet"
      >
        + Adicionar jogador
      </button>
      {canSearch && (
        <p className="font-body text-xs text-ink-soft">
          Escreve <span className="font-semibold">@</span> e o username para juntar um amigo com conta.
        </p>
      )}
    </div>
  )
}
