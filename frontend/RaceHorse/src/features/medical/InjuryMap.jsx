import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import './InjuryMap.css'

const HorseScene = lazy(() => import('./HorseScene.jsx'))
const sideAngle = name => name?.endsWith('bên phải') ? 193 : 13

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed
      ? <p className="injury-fallback">Không tải được mô hình 3D. Dùng danh sách vị trí bên dưới.</p>
      : this.props.children
  }
}

export default function InjuryMap({ selected, locations = selected, onChange, routine = false }) {
  const frame = useRef(null)
  const [visible, setVisible] = useState(false)
  const [angle, setAngle] = useState(() => sideAngle(selected[0]))
  const [showPins, setShowPins] = useState(true)
  const left = Math.cos(angle * Math.PI / 180) >= 0
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '200px' })
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])

  function toggle(name) {
    setShowPins(true)
    if (selected.includes(name)) onChange(selected.filter(item => item !== name))
    else {
      if (name.includes(' bên ')) setAngle(sideAngle(name))
      onChange([...selected, name])
    }
  }

  return <div className="injury-map" ref={frame}>
    <div className="injury-top">
      <strong>Vị trí chấn thương</strong>
      <button type="button" className="injury-toggle" onClick={() => setShowPins(!showPins)}>
        {showPins ? 'Ẩn điểm' : 'Hiện điểm'}
      </button>
      <div role="group" aria-label="Góc nhìn">
        <button type="button" aria-pressed={left} onClick={() => setAngle(13)}>Bên trái</button>
        <button type="button" aria-pressed={!left} onClick={() => setAngle(193)}>Bên phải</button>
      </div>
    </div>
    <div className="injury-view">
      {visible && <SceneBoundary><Suspense fallback={<p className="injury-fallback">Đang tải mô hình…</p>}>
        <HorseScene angle={angle} onRotate={setAngle} selected={selected} locations={showPins ? locations : []}
          onToggle={onChange ? toggle : null} />
      </Suspense></SceneBoundary>}
      <span className="injury-hint">↔ Kéo để xoay 360°</span>
    </div>
    <div className="injury-info">
      {onChange && <p>Chọn dấu + hoặc tên vị trí. {routine ? 'Các vị trí đã chọn sẽ được lưu trong bệnh án.' : 'Điểm đầu tiên là vị trí chính.'}</p>}
      <div className="injury-list" aria-label="Vị trí trên cơ thể">
        {locations.map(name => {
          const index = selected.indexOf(name)
          const content = <>{index >= 0 && <b>{index + 1}</b>}{name}</>
          return onChange
            ? <button type="button" key={name} aria-pressed={index >= 0} onClick={() => toggle(name)}>{content}</button>
            : <span key={name}>{content}</span>
        })}
      </div>
      {selected.length > 1 && onChange && !routine && <p>Tất cả vị trí đã chọn sẽ được lưu trong cùng phiếu khám.</p>}
      {selected.includes('Khác') && <p>Vị trí “Khác” không có điểm tương ứng trên mô hình.</p>}
    </div>
  </div>
}
