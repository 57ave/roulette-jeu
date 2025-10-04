import React, { useState } from 'react'
import { nanoid } from 'nanoid'

export default function Lobby({ socket, setRoom, room, me, setMe }){
  const [name, setName] = useState('')
  const [code, setCode] = useState('')

  function create() {
    const n = name || `Player-${nanoid(4)}`
    socket.emit('createRoom', (res)=>{
      if(res.ok){
        socket.emit('joinRoom',{ code: res.code, name: n }, (r)=>{
          if(r.ok){ setRoom(r.room); setMe({ id: socket.id, name: n }) }
        })
      }
    })
  }

  function join(){
    const n = name || `Player-${nanoid(4)}`
    socket.emit('joinRoom',{ code, name: n }, (r)=>{
      if(r.ok){ setRoom(r.room); setMe({ id: socket.id, name: n }) }
      else alert(r.error)
    })
  }

  function start(){
    if(!room) return
    socket.emit('startGame', { code: room.code }, res=>{ if(!res.ok) alert(res.error) })
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Créer une partie</h2>
        <input className="w-full p-2 border rounded mb-2" placeholder="Ton pseudo" value={name} onChange={e=>setName(e.target.value)} />
        <button className="w-full py-2 rounded bg-slate-800 text-white" onClick={create}>Créer une room</button>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-sm">
        <h2 className="text-xl font-semibold mb-4">Rejoindre</h2>
        <input className="w-full p-2 border rounded mb-2" placeholder="Code de room" value={code} onChange={e=>setCode(e.target.value.toUpperCase())} />
        <input className="w-full p-2 border rounded mb-2" placeholder="Ton pseudo" value={name} onChange={e=>setName(e.target.value)} />
        <button className="w-full py-2 rounded bg-indigo-600 text-white" onClick={join}>Rejoindre</button>
        {room && (
          <div className="mt-4 p-3 border rounded">
            <div className="text-sm text-slate-600">Room: <strong>{room.code}</strong></div>
            <div className="mt-2">Joueurs:</div>
            <ul className="list-disc ml-6">
              {room.players.map(p => <li key={p.id}>{p.name}</li>)}
            </ul>
            {room.players.length === 2 && <button className="mt-3 w-full py-2 bg-emerald-600 text-white rounded" onClick={start}>Démarrer la partie</button>}
          </div>
        )}
      </div>
    </div>
  )
}