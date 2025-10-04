import React, { useState, useEffect, useRef } from 'react'
import io from 'socket.io-client'
import Lobby from './components/Lobby'
import Game from './components/Game'

const SERVER = import.meta.env.VITE_SERVER_URL || 'http://192.168.1.10:3000'
const socket = io(SERVER)

export default function App(){
  const [view, setView] = useState('lobby')
  const [room, setRoom] = useState(null)
  const [game, setGame] = useState(null)
  const [me, setMe] = useState({ id: null, name: null })

  useEffect(()=>{
    socket.on('connect', ()=>{
      setMe(m => ({ ...m, id: socket.id }))
    })
    socket.on('roomUpdate', r => setRoom(r))
    socket.on('gameStarted', g => { setGame(g); setView('game') })
    socket.on('gameUpdate', g => setGame(g))
    socket.on('spinStarted', spin => setGame(g => ({ ...g, spin })))
    socket.on('spinResult', ({ game: g }) => setGame(g))

    return ()=> socket.off()
  },[])

  return (
    <div className="w-full max-w-6xl mx-auto p-4">
      {view === 'lobby' && <Lobby socket={socket} setRoom={setRoom} room={room} me={me} setMe={setMe} />}
      {view === 'game' && <Game socket={socket} room={room} me={me} game={game} />}
    </div>
  )
}