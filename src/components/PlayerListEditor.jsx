export function PlayerListEditor({ names, onChange }) {
  function updateName(index, value) {
    const next = [...names]
    next[index] = value
    onChange(next)
  }

  function addPlayer() {
    onChange([...names, ''])
  }

  function removePlayer(index) {
    onChange(names.filter((_, i) => i !== index))
  }

  return (
    <div className="space-y-3">
      {names.map((name, i) => (
        <div key={i} className="flex items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => updateName(i, e.target.value)}
            placeholder={`Jogador ${i + 1}`}
            className="flex-1 rounded-lg border border-ink/15 bg-white px-4 py-3 font-body text-ink placeholder:text-ink-soft/50 focus:border-garnet focus:outline-none"
          />
          {names.length > 2 && (
            <button
              type="button"
              onClick={() => removePlayer(i)}
              aria-label={`Remover ${name || `jogador ${i + 1}`}`}
              className="rounded-full p-2 text-ink-soft hover:text-garnet"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={addPlayer}
        className="w-full rounded-lg border border-dashed border-ink/25 py-3 font-display font-semibold text-ink-soft hover:border-garnet hover:text-garnet"
      >
        + Adicionar jogador
      </button>
    </div>
  )
}
