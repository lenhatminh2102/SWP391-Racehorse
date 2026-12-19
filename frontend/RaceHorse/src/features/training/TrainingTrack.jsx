import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { createRacecourse } from './trainingRacecourse.js'
import { TrainingTelemetry } from './TrainingTelemetry.jsx'
import { clock } from './trainingTimeline.js'
import './TrainingTrack.css'

export default function TrainingTrack({ ref, horseName, samples, initialIndex = 0, recording, stopped, onProgress, onPause }) {
  const canvas = useRef(null)
  const course = useRef(null)
  const elapsed = useRef(samples[initialIndex].elapsedMs)
  const current = useRef(initialIndex)
  const camera = useRef({ orbit: 0, zoom: 1 })
  const [index, setIndex] = useState(initialIndex)
  const [speed, setSpeed] = useState(1)
  const [manualPause, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [angle, setAngle] = useState('Góc ngang')
  const [failed, setFailed] = useState(false)
  useImperativeHandle(ref, () => ({ resume() { setPaused(false) } }), [])
  const paused = manualPause || stopped
  const duration = samples.at(-1).elapsedMs
  const time = samples[index].elapsedMs
  const finished = time >= duration
  const stage = samples[index].stage

  useEffect(() => {
    if (failed) return
    try {
      course.current = createRacecourse(canvas.current)
    } catch {
      const fallback = requestAnimationFrame(() => setFailed(true))
      return () => cancelAnimationFrame(fallback)
    }
    return () => {
      course.current.dispose()
      course.current = null
    }
  }, [failed])

  useEffect(() => {
    const view = course.current
    const element = canvas.current
    let frame, previous, pointer
    function paint() {
      const a = samples[current.current]
      const b = samples[current.current + 1]
      const fraction = b ? (elapsed.current - a.elapsedMs) / (b.elapsedMs - a.elapsedMs) : 0
      view?.render(a.distance + ((b?.distance ?? a.distance) - a.distance) * fraction, angle, camera.current.orbit, camera.current.zoom)
    }
    function draw(now) {
      if (previous != null && !document.hidden) {
        elapsed.current = Math.min(duration, elapsed.current + (now - previous) * speed)
        let next = current.current
        while (samples[next + 1]?.elapsedMs <= elapsed.current) next++
        if (next !== current.current) {
          current.current = next
          setIndex(next)
          onProgress?.(next)
        }
      }
      previous = document.hidden ? null : now
      paint()
      if (!paused && elapsed.current < duration) frame = requestAnimationFrame(draw)
    }
    function visibility() {
      previous = null
      if (document.hidden) onPause?.()
    }
    function drag(event) {
      if (event.type === 'pointerdown') {
        element.setPointerCapture(event.pointerId)
        pointer = event.clientX
      } else if (element.hasPointerCapture(event.pointerId)) {
        camera.current.orbit += (event.clientX - pointer)*.009
        pointer = event.clientX
        paint()
      }
    }
    function wheel(event) {
      event.preventDefault()
      camera.current.zoom = Math.min(1.45, Math.max(.7, camera.current.zoom * Math.exp(-event.deltaY*.001)))
      paint()
    }
    const contextLost = () => setFailed(true)
    const observer = new ResizeObserver(() => { view?.resize(); paint() })
    if (element) {
      observer.observe(element)
      element.addEventListener('webglcontextlost', contextLost)
      element.addEventListener('pointerdown', drag)
      element.addEventListener('pointermove', drag)
      element.addEventListener('wheel', wheel, { passive: false })
      view?.resize()
    }
    document.addEventListener('visibilitychange', visibility)
    paint()
    if (!paused && !finished) frame = requestAnimationFrame(draw)
    return () => {
      observer.disconnect()
      element?.removeEventListener('webglcontextlost', contextLost)
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visibility)
      element?.removeEventListener('pointerdown', drag)
      element?.removeEventListener('pointermove', drag)
      element?.removeEventListener('wheel', wheel)
    }
  }, [paused, speed, angle, failed, finished, duration, samples, onProgress, onPause])

  function chooseAngle(name) {
    camera.current = { orbit: 0, zoom: 1 }
    setAngle(name)
    course.current?.render(samples[index].distance, name, 0, 1)
  }

  function restart() {
    elapsed.current = samples[0].elapsedMs
    current.current = 0
    setIndex(0)
    setPaused(false)
  }

  return (
    <section className="training-track" aria-label={`Mô phỏng buổi tập của ${horseName}`}>
      <div className="track-controls">
        <strong>Mô phỏng 3D</strong>
        <span>Dữ liệu mô phỏng</span>
        {!(finished && recording) && <div className="track-speed" role="group" aria-label="Tốc độ mô phỏng">
          {[1, 2, 4, 8].map(rate => (
            <button type="button" key={rate} aria-pressed={speed === rate} onClick={() => setSpeed(rate)}>{rate}×</button>
          ))}
        </div>}
        {!recording && !finished && <button type="button" onClick={restart}>↻ Xem từ đầu</button>}
        {!(finished && recording) && <button type="button" className="track-play" disabled={stopped} onClick={() => {
          if (finished) return restart()
          if (!paused) onPause?.()
          setPaused(!paused)
        }}>
          {finished ? '▶ Phát lại' : paused ? '▶ Tiếp tục' : 'Ⅱ Tạm dừng'}
        </button>}
      </div>
      <div className="track-stage">
        {failed ? <p>Không thể hiển thị cảnh 3D. Các thông số mô phỏng vẫn hoạt động.</p> :
          <canvas ref={canvas} aria-label={`Người cưỡi ${horseName} chạy quanh trường đua. Kéo để xoay, cuộn để thu phóng.`} />}
        <span className="track-phase">{stage}</span>
        <span className="track-time">{clock(time / 1000)} / {clock(duration / 1000)}</span>
        {!failed && <div className="track-angles" role="group" aria-label="Góc nhìn">
          {['Góc ngang','Phía sau','Trên cao'].map(name =>
            <button type="button" key={name} aria-pressed={angle === name} onClick={() => chooseAngle(name)}>{name}</button>)}
        </div>}
      </div>
      <TrainingTelemetry samples={samples} index={index}/>
      {!failed && <small>Kéo để xoay góc nhìn · Cuộn để thu phóng</small>}
    </section>
  )
}
