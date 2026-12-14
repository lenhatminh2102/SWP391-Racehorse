import { useEffect, useRef, useState } from 'react'
import { createRacecourse } from './trainingRacecourse.js'
import { TrainingTelemetry } from './TrainingTelemetry.jsx'
import { buildTimeline, clock, duration, frequency } from './trainingTimeline.js'
import './TrainingTrack.css'

const samples = buildTimeline()

export default function TrainingTrack({ horseName }) {
  const canvas = useRef(null)
  const course = useRef(null)
  const elapsed = useRef(0)
  const camera = useRef({ orbit: 0, zoom: 1 })
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [angle, setAngle] = useState('Góc ngang')
  const [failed, setFailed] = useState(false)
  const time = index / frequency
  const finished = time >= duration
  const stage = finished ? 'Kết thúc mô phỏng' : time < 20 ? 'Khởi động' : time < 50 ? 'Tăng tốc' : time < 90 ? 'Duy trì' : 'Giảm tốc'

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
      const pos = elapsed.current * frequency
      const i = Math.floor(pos)
      const a = samples[i].distance
      const b = samples[i+1]?.distance ?? a
      view?.render(a + (b-a)*(pos-i), angle, camera.current.orbit, camera.current.zoom)
    }
    function draw(now) {
      if (previous != null && !document.hidden) {
        const before = Math.floor(elapsed.current * frequency)
        elapsed.current = Math.min(duration, elapsed.current + (now-previous)/1000)
        const next = Math.floor(elapsed.current * frequency)
        if (before !== next) setIndex(next)
      }
      previous = document.hidden ? null : now
      paint()
      if (!paused && elapsed.current < duration) frame = requestAnimationFrame(draw)
    }
    function visibility() { previous = null }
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
    const observer = new ResizeObserver(() => { view?.resize(); paint() })
    if (element) {
      observer.observe(element)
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
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', visibility)
      element?.removeEventListener('pointerdown', drag)
      element?.removeEventListener('pointermove', drag)
      element?.removeEventListener('wheel', wheel)
    }
  }, [paused, angle, failed, finished])

  function chooseAngle(name) {
    camera.current = { orbit: 0, zoom: 1 }
    setAngle(name)
    course.current?.render(samples[index].distance, name, 0, 1)
  }

  function restart() {
    elapsed.current = 0
    setIndex(0)
    setPaused(false)
  }

  return (
    <section className="training-track" aria-label={`Mô phỏng buổi tập của ${horseName}`}>
      <div className="track-controls">
        <strong>Mô phỏng 3D</strong>
        <span>Dữ liệu mô phỏng</span>
        <button type="button" onClick={restart}>↻ Làm lại</button>
        <button type="button" className="track-play" onClick={finished ? restart : () => setPaused(!paused)}>
          {finished ? '▶ Phát lại' : paused ? '▶ Tiếp tục' : 'Ⅱ Tạm dừng'}
        </button>
      </div>
      <div className="track-stage">
        {failed ? <p>Không thể hiển thị cảnh 3D. Các thông số mô phỏng vẫn hoạt động.</p> :
          <canvas ref={canvas} aria-label={`Người cưỡi ${horseName} chạy quanh trường đua. Kéo để xoay, cuộn để thu phóng.`}
            onWebGLContextLost={() => setFailed(true)} />}
        <span className="track-phase">{stage}</span>
        <span className="track-time">{clock(time)} / {clock(duration)}</span>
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
