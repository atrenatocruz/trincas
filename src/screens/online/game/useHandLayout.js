import { useEffect, useState } from 'react'
import { loadHandLayout, saveHandLayout } from '../../../data/storage.js'
import { sortHand } from './cards.js'

const EMPTY = { order: null, groups: [], jokerEnds: {} }

/**
 * Arrumação da mão online, guardada neste aparelho por sala e ronda:
 * - `order`: ordem das cartas escolhida pelo jogador (arrastar ou ordenar);
 * - `groups`: grupos formados para abrir mais tarde (ficam fora da mão solta);
 * - `jokerEnds`: ponta do Joker de cada grupo (pela 1.ª carta do grupo).
 * Cartas novas entram à direita; cartas que saíram da mão desaparecem sozinhas.
 */
export function useHandLayout(roomCode, roundIndex, hand) {
  const key = `${roomCode}:${roundIndex}`
  const [state, setState] = useState(() => ({ key, layout: loadHandLayout(roomCode, roundIndex) ?? EMPTY }))
  // Mudou de ronda (ou de sala): carrega a arrumação dessa ronda.
  const layout = state.key === key ? state.layout : (loadHandLayout(roomCode, roundIndex) ?? EMPTY)

  useEffect(() => {
    if (state.key !== key) setState({ key, layout })
  }, [key, state.key, layout])

  function update(change) {
    setState((prev) => {
      const base = prev.key === key ? prev.layout : layout
      const next = { ...base, ...change(base) }
      saveHandLayout(roomCode, roundIndex, next)
      return { key, layout: next }
    })
  }

  const byId = new Map((hand ?? []).map((c) => [c.id, c]))
  const groups = layout.groups
    .map((ids) => ids.map((id) => byId.get(id)).filter(Boolean))
    .filter((g) => g.length > 0)
  const grouped = new Set(groups.flat().map((c) => c.id))
  const loose = (hand ?? []).filter((c) => !grouped.has(c.id))

  const known = layout.order ?? sortHand(loose, 'suit').map((c) => c.id)
  const inOrder = known.map((id) => byId.get(id)).filter((c) => c && !grouped.has(c.id))
  const fresh = loose.filter((c) => !known.includes(c.id))
  const looseOrdered = [...inOrder, ...fresh]

  return {
    loose: looseOrdered,
    groups,
    jokerEnds: layout.jokerEnds ?? {},
    /** Move a carta `cardId` para a posição `toIndex` da mão solta. */
    move(cardId, toIndex) {
      const ids = looseOrdered.map((c) => c.id).filter((id) => id !== cardId)
      ids.splice(toIndex, 0, cardId)
      update(() => ({ order: ids }))
    },
    sortBy(mode) {
      update(() => ({ order: sortHand(looseOrdered, mode).map((c) => c.id) }))
    },
    addGroup(cards) {
      update((base) => ({ groups: [...base.groups, cards.map((c) => c.id)] }))
    },
    removeGroup(index) {
      const ids = groups[index].map((c) => c.id)
      // As cartas voltam para o fim da mão, pela ordem do grupo.
      update((base) => ({
        groups: base.groups.filter((g) => !g.some((id) => ids.includes(id))),
        order: [...looseOrdered.map((c) => c.id), ...ids],
      }))
    },
    clearGroups() {
      update(() => ({ groups: [] }))
    },
    setJokerEnd(groupIndex, end) {
      const first = groups[groupIndex][0].id
      update((base) => ({ jokerEnds: { ...base.jokerEnds, [first]: end } }))
    },
  }
}
