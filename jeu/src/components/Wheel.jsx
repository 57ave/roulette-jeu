import React, { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Confetti from 'react-confetti'

// Wheel : roue fixe, bille animée, résultat au stop avec confettis
export default function Wheel({ available = [], spin = null, disabled, onSpin, onStop }) {
  const canvasRef = useRef(null)
  const [angle, setAngle] = useState(0)
  const [finalValue, setFinalValue] = useState(null)
  const [showConfetti, setShowConfetti] = useState(false)
  const [visible, setVisible] = useState(true)

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    const SIZE = 400
    const DPR = window.devicePixelRatio || 1

    canvas.width = SIZE * DPR
    canvas.height = SIZE * DPR
    canvas.style.width = `${SIZE}px`
    canvas.style.height = `${SIZE}px`
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0)

    let rafId
    const center = SIZE / 2
    const radius = 160

    function drawWheel() {
      ctx.clearRect(0, 0, SIZE, SIZE)
      const grad = ctx.createRadialGradient(center, center, 50, center, center, radius + 40)
      grad.addColorStop(0, '#1e293b')
      grad.addColorStop(1, '#0f172a')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(center, center, radius + 40, 0, Math.PI * 2)
      ctx.fill()

      const segments = Math.max(available.length, 1)
      const slice = (Math.PI * 2) / segments
      for (let i = 0; i < segments; i++) {
        const start = i * slice
        ctx.beginPath()
        ctx.moveTo(center, center)
        ctx.arc(center, center, radius, start, start + slice)
        ctx.closePath()
        ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#e2e8f0'
        ctx.fill()

        ctx.save()
        ctx.translate(center, center)
        ctx.rotate(start + slice / 2)
        ctx.fillStyle = '#0f172a'
        ctx.font = 'bold 16px Inter, Arial'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const val = available[i]?.value ?? '-'
        ctx.fillText(String(val), radius - 25, 0)
        ctx.restore()
      }
    }

    function drawBall(currentAngle) {
      ctx.beginPath()
      const bx = center + Math.cos(currentAngle) * (radius - 15)
      const by = center + Math.sin(currentAngle) * (radius - 15)
      ctx.fillStyle = '#ef4444'
      ctx.shadowColor = 'rgba(239,68,68,0.6)'
      ctx.shadowBlur = 10
      ctx.arc(bx, by, 12, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }

    function loop() {
      if (spin && spin.startedAt) {
        const elapsed = Date.now() - spin.startedAt
        const speed = spin.speedMsPerRevolution || 2000
        const revs = elapsed / speed
        const a = (revs * Math.PI * 2) % (2 * Math.PI)
        setAngle(a)
        drawWheel()
        drawBall(a)
      } else {
        drawWheel()
        drawBall(angle)
      }
      rafId = requestAnimationFrame(loop)
    }

    loop()
    return () => cancelAnimationFrame(rafId)
  }, [available, spin, angle])

  // Gestion de la visibilité
  useEffect(() => {
    if (!spin) return

    if (spin.stoppedAt) {
      // Dès que stop est cliqué, visible = true
      setVisible(true)
      return
    }

    // Masquer la roue après visibleDuration si le spin n'est pas stoppé
    const duration = spin.visibleDuration ?? 5000
    setVisible(true)
    const timer = setTimeout(() => setVisible(false), duration)
    return () => clearTimeout(timer)
  }, [spin])

  // Gestion du stop et affichage du résultat final
  useEffect(() => {
    if (spin?.stoppedAt && angle != null && !finalValue) {
      const segments = Math.max(available.length, 1)
      const slice = (Math.PI * 2) / segments
      const idx = Math.floor(((2 * Math.PI - angle) % (2 * Math.PI)) / slice)
      setFinalValue(available[idx]?.value ?? null)
      setVisible(true)
      setShowConfetti(true)
      setTimeout(() => setShowConfetti(false), 4000)
    }
  }, [spin?.stoppedAt, angle, available, finalValue])

  const showMask = !visible && !finalValue

  return (
    <div className="flex flex-col items-center relative">
      {showConfetti && <Confetti recycle={false} numberOfPieces={300} gravity={0.3} />}

      <div className="relative">
        <canvas ref={canvasRef} className="rounded-full shadow-xl border-4 border-slate-700" />

        <AnimatePresence>
          {showMask && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute inset-0 bg-white flex items-center justify-center rounded-full z-20"
            >
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="text-slate-700 font-semibold text-lg"
              >
                Roue masquée
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {finalValue && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0 bg-white/95 flex items-center justify-center rounded-full z-30"
            >
              <div className="text-3xl font-bold text-red-600 animate-pulse">{finalValue}</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pointeur fixe */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-40">
          <div className="w-0 h-0 border-l-[12px] border-r-[12px] border-b-[22px] border-l-transparent border-r-transparent border-b-red-600 drop-shadow" />
        </div>
      </div>

      <div className="mt-4 flex gap-3">
        <button className="px-5 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white shadow" onClick={onSpin} disabled={disabled}>Lancer</button>
        <button className="px-5 py-2 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white shadow" onClick={onStop} disabled={disabled}>Stop</button>
      </div>

      <div className="mt-3 text-sm text-slate-600">Segments restants: {available.map(a => a.value).join(', ')}</div>
    </div>
  )
}
