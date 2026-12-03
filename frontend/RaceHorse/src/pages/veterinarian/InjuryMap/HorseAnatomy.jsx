import { useLayoutEffect, useRef, useState } from 'react'
import { VetIcon } from '../../../components/ui/VetControls.jsx'
import { drawHorse, horseCanvasSize, injuryRegions, projectHorsePoint } from './horseAnatomy.js'

export default function HorseAnatomy({ injuries, onMark }) {
  const [mode, setMode] = useState('muscle')
  const [angle, setAngle] = useState(-18)
  const [selectedRegion, setSelectedRegion] = useState('')
  const canvasRef = useRef(null)
  const yaw = angle * Math.PI / 180
  const nearSide = Math.cos(yaw) >= 0 ? 'left' : 'right'

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const context = canvas.getContext('2d')
    if (!context) return
    const color = getComputedStyle(canvas).getPropertyValue(`--vet-model-${mode}`).trim().split(/\s+/).map(Number)
    drawHorse(context, mode, yaw, color)
  }, [mode, yaw])

  return (
    <div className="vet-anatomy">
      <div className="vet-anatomy-toolbar">
        <span>Mô hình giải phẫu 3D minh họa</span>
        <div className="vet-actions" role="group" aria-label="Lớp giải phẫu">
          <button type="button" className="vet-button" aria-pressed={mode === 'muscle'} onClick={() => setMode('muscle')}>Lớp cơ</button>
          <button type="button" className="vet-button" aria-pressed={mode === 'skeleton'} onClick={() => setMode('skeleton')}>Lớp xương</button>
        </div>
      </div>
      <div className="vet-anatomy-stage">
        <canvas ref={canvasRef} width={horseCanvasSize.width} height={horseCanvasSize.height} role="img" aria-label={mode === 'muscle' ? 'Mô hình cơ của ngựa' : 'Mô hình xương của ngựa'} />
        {Object.entries(injuryRegions).map(([id, region]) => {
          if (region.side && region.side !== nearSide) return null
          const point = projectHorsePoint(region.position, yaw)
          const marked = injuries.some((injury) => injury.region === id)
          return (
            <button
              key={id}
              type="button"
              className="vet-anatomy-pin"
              data-marked={marked}
              aria-label={`Ghi nhận chấn thương: ${region.label}${marked ? ' (đã có ghi nhận)' : ''}`}
              title={region.label}
              style={{ left: `${point.x / horseCanvasSize.width * 100}%`, top: `${point.y / horseCanvasSize.height * 100}%` }}
              onClick={() => onMark(id)}
            >
              <span aria-hidden="true"><VetIcon name={marked ? 'check' : 'plus'} /></span>
            </button>
          )
        })}
      </div>
      <label className="vet-anatomy-rotate">
        <span>Xoay mô hình</span>
        <input type="range" min="-180" max="180" step="1" value={angle} onChange={(event) => setAngle(Number(event.target.value))} aria-valuetext={`${angle} độ`} />
        <span aria-hidden="true">{angle}°</span>
      </label>
      <div className="vet-anatomy-position">
        <label className="vet-field">
          <span>Vị trí chấn thương</span>
          <select value={selectedRegion} onChange={(event) => setSelectedRegion(event.target.value)}>
            <option value="">Chọn vị trí</option>
            {Object.entries(injuryRegions).map(([id, region]) => <option value={id} key={id}>{region.label}</option>)}
          </select>
        </label>
        <button type="button" className="vet-button" disabled={!selectedRegion} onClick={() => onMark(selectedRegion)}>Ghi nhận vị trí</button>
      </div>
    </div>
  )
}
