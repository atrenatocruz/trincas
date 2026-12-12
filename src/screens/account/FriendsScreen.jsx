import { useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { BackButton } from '../../components/BackButton.jsx'
import { MoreButton, PersonSheet } from '../../components/PersonSheet.jsx'
import { PeopleSearch, PersonRow, RowButton } from '../../components/People.jsx'

/** Amigos: procurar e adicionar, pedidos recebidos e a lista de amigos. */
export function FriendsScreen({ onBack }) {
  const data = useQuery(api.friends.myFriends, {})
  const requestFriend = useMutation(api.friends.requestFriend)
  const respondFriend = useMutation(api.friends.respondFriend)
  const unblockUser = useMutation(api.friends.unblockUser)
  const blocked = useQuery(api.friends.myBlocked, {})
  const [sheet, setSheet] = useState(null)

  const actionFor = (person) => {
    if (person.relation === 'friend') return <RowButton variant="done">Amigos ✓</RowButton>
    if (person.relation === 'outgoing') return <RowButton variant="done">Pedido enviado</RowButton>
    if (person.relation === 'incoming')
      return (
        <RowButton onClick={() => respondFriend({ userId: person._id, accept: true })}>Aceitar</RowButton>
      )
    return <RowButton onClick={() => requestFriend({ userId: person._id })}>Adicionar</RowButton>
  }

  return (
    <div className="mx-auto min-h-screen-safe max-w-md px-5 py-6">
      <BackButton onClick={onBack}>Perfil</BackButton>
      <h1 className="mt-6 font-display text-3xl font-bold text-paper">Amigos</h1>

      <section className="mt-5 rounded-card bg-paper p-4 shadow-stack">
        <h2 className="mb-3 font-display text-lg font-bold text-ink">Adicionar amigos</h2>
        <PeopleSearch renderAction={actionFor} />
      </section>

      {data?.incoming.length > 0 && (
        <section className="mt-6 rounded-card bg-paper px-4 py-2 shadow-card">
          <h2 className="pt-2 font-display text-lg font-bold text-ink">Pedidos de amizade</h2>
          <ul className="divide-y divide-ink/10">
            {data.incoming.map((person) => (
              <PersonRow
                key={person._id}
                person={person}
                action={
                  <span className="flex items-center gap-1">
                    <RowButton
                      variant="quiet"
                      onClick={() => respondFriend({ userId: person._id, accept: false })}
                    >
                      Recusar
                    </RowButton>
                    <RowButton onClick={() => respondFriend({ userId: person._id, accept: true })}>
                      Aceitar
                    </RowButton>
                    <MoreButton
                      label={`Opções de ${person.name}`}
                      onClick={() => setSheet({ ...person, userId: person._id, isFriend: false })}
                    />
                  </span>
                }
              />
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="px-1 font-display text-sm font-semibold uppercase tracking-[0.2em] text-gold-light">
          Os teus amigos {data ? `· ${data.friends.length}` : ''}
        </h2>
        {data === undefined ? (
          <p className="mt-3 px-1 font-body text-paper/70">A carregar…</p>
        ) : data.friends.length === 0 ? (
          <p className="mt-3 px-1 font-body text-paper/70">
            Ainda não tens amigos. Procura alguém acima pelo nome ou @username.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-paper/10 rounded-card bg-paper/[0.07] px-4 ring-1 ring-paper/10">
            {data.friends.map((person) => (
              <PersonRow
                key={person._id}
                dark
                person={person}
                action={
                  <MoreButton
                    dark
                    label={`Opções de ${person.name}`}
                    onClick={() => setSheet({ ...person, userId: person._id, isFriend: true })}
                  />
                }
              />
            ))}
          </ul>
        )}
      </section>

      {blocked?.length > 0 && (
        <section className="mt-8">
          <h2 className="px-1 font-display text-sm font-semibold uppercase tracking-[0.2em] text-paper/50">
            Bloqueados
          </h2>
          <ul className="mt-2 divide-y divide-paper/10 rounded-card bg-paper/[0.05] px-4 ring-1 ring-paper/10">
            {blocked.map((person) => (
              <PersonRow
                key={person._id}
                dark
                person={person}
                action={
                  <button
                    type="button"
                    onClick={() => unblockUser({ userId: person._id })}
                    className="shrink-0 px-2 py-2 font-body text-sm font-medium text-paper/60 active:text-paper"
                  >
                    Desbloquear
                  </button>
                }
              />
            ))}
          </ul>
        </section>
      )}

      {sheet && <PersonSheet person={sheet} isFriend={sheet.isFriend} onClose={() => setSheet(null)} />}
    </div>
  )
}
