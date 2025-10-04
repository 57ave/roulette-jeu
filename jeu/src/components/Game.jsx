import React, { useEffect, useState } from 'react'
import Wheel from './Wheel'

export default function Game({ socket, room, me, game }){
  const [localGame, setLocalGame] = useState(game)
  useEffect(()=> setLocalGame(game),[game])

  if(!localGame) return <div>Chargement...</div>

  const mePlayer = localGame.players.find(p=>p.id===me.id)
  const opponent = localGame.players.find(p=>p.id!==me.id)

  const isMyTurn = localGame.currentPlayerId === me.id

  function playCard(cardKey, when){
    socket.emit('playCard', { code: room.code, playerId: me.id, cardKey, when }, res=>{ if(!res.ok) alert(res.error) })
  }

  function spin(){
    socket.emit('spinRequest', { code: room.code, playerId: me.id }, res=>{ if(!res.ok) alert(res.error) })
  }

  function stop(){
    socket.emit('stopRequest', { code: room.code, playerId: me.id }, res=>{ if(!res.ok) alert(res.error) })
  }

  return (
    <div className="grid md:grid-cols-3 gap-4">
      <div className="col-span-2 bg-white p-4 rounded-2xl shadow">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xl font-semibold">Room {room.code}</div>
            <div className="text-sm text-slate-600">Tour de: {localGame.players.find(p=>p.id===localGame.currentPlayerId)?.name}</div>
          </div>
          <div>
            <div className="text-sm">Votre score: <strong>{mePlayer?.score ?? 0}</strong></div>
            <div className="text-sm">Adversaire: <strong>{opponent?.score ?? 0}</strong></div>
          </div>
        </div>

        <Wheel
          available={localGame.available}
          spin={localGame.spin}
          disabled={!isMyTurn}
          onSpin={spin}
          onStop={stop}
        />

      </div>

      <aside className="bg-white p-4 rounded-2xl shadow">
        <h3 className="font-semibold mb-2">Cartes — {mePlayer?.name}</h3>
        <div className="space-y-2">
          {mePlayer?.cards.map(c=> (
            <div key={c.key} className={`p-2 border rounded flex justify-between items-center ${c.used ? 'opacity-40' : ''}`}>
              <div>{c.name}</div>
              <div>
                {!c.used && (
                  <>
                    <button className="btn mr-2 px-2 py-1 bg-slate-800 text-white rounded" onClick={()=>playCard(c.key, 'beforeOwnSpin')}>Jouer avant mon lancer</button>
                    <button className="btn px-2 py-1 bg-amber-500 rounded" onClick={()=>playCard(c.key, 'beforeOpponentSpin')}>Avant adversaire</button>
                    <button className="btn px-2 py-1 bg-rose-500 rounded" onClick={()=>playCard(c.key, 'afterOpponentSpin')}>Après adversaire</button>
                  </>
                )}
                {c.used && <span className="text-sm text-slate-500">Activée</span>}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4">
          <h4 className="font-medium">Historique</h4>
          <ul className="text-sm mt-2 max-h-48 overflow-auto">
            {localGame.history.slice().reverse().map((h, i) => (
              <li key={i}>{localGame.players.find(p=>p.id===h.playerId)?.name} a pris {h.segment} (+{h.gained})</li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}