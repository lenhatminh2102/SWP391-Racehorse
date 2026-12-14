import { useEffect, useRef, useState } from 'react'
import { createRacecourse } from './trainingRacecourse.js'

export default function TrainingTrack({ horseName }) {
  const canvas = useRef(null)
  const course = useRef(null)
  const elapsed = useRef(0)
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [overview, setOverview] = useState(false)
  const [failed, setFailed] = useState(false)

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
    if (failed || !course.current) return
    const view = course.current
    let frame, previous
    function draw(now) {
      if (previous != null) elapsed.current += Math.min(now - previous, 100) / 1000
      previous = now
      view.render(elapsed.current, overview)
      if (!paused) frame = requestAnimationFrame(draw)
    }
    const observer = new ResizeObserver(() => {
      view.resize()
      if (paused) view.render(elapsed.current, overview)
    })
    observer.observe(canvas.current)
    view.resize()
    draw(performance.now())
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [paused, overview, failed])

  if (failed) return <p className="training-session-feedback">Trình duyệt không hiển thị được mô phỏng 3D. Buổi tập vẫn đang diễn ra.</p>
  return (
    <figure className="training-track">
      <canvas ref={canvas} aria-label={`Mô phỏng ${horseName} chạy quanh trường đua`}
        onWebGLContextLost={() => setFailed(true)} />
      <figcaption>
        <strong>Mô phỏng 3D</strong>
        <button type="button" onClick={() => setOverview(!overview)}>
          {overview ? 'Theo sát ngựa' : 'Toàn sân'}
        </button>
        <button type="button" onClick={() => setPaused(!paused)}>
          {paused ? 'Phát mô phỏng' : 'Tạm dừng mô phỏng'}
        </button>
      </figcaption>
    </figure>
  )
}
