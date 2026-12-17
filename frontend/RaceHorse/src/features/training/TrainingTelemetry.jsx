import { clock } from './trainingTimeline.js'

const metrics = [
  { key: 'heart', label: 'Nhịp tim', unit: 'bpm', color: '#c94643',
    icon: 'M12 21 3 12C-2 5 7 1 12 7C17 1 26 5 21 12Z M3 12H8L10 9L13 15L15 12H21' },
  { key: 'speed', label: 'Vận tốc', unit: 'km/h', color: '#127c71',
    icon: 'M3 18A10 10 0 1 1 21 18Z M12 16L17 9' },
  { key: 'distance', label: 'Quãng đường', unit: 'm', color: '#b86c17',
    icon: 'M8 18H18A3 3 0 0 0 18 12H6A3 3 0 0 1 6 6H16 M8 18A3 3 0 1 1 2 18A3 3 0 1 1 8 18 M22 6A3 3 0 1 1 16 6A3 3 0 1 1 22 6' },
]

function Line({ values, limit, color, times, duration }) {
  const min = limit ? 0 : Math.min(...values)
  const range = limit || Math.max(.1, Math.max(...values) - min)
  const points = values.map((v, i) => [limit ? 100 * times[i].elapsedMs / duration : 100 * i / Math.max(1, values.length - 1), 100 - (v-min)*100/range])
  const [x,y] = points.at(-1)
  return <div className="track-line" style={{ color }}>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points.join(' ')} fill="none" stroke="currentColor" strokeWidth={limit ? 2.5 : 2}
        strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
    {limit && <i style={{ left: x+'%', top: y+'%' }} />}
  </div>
}

export function TrainingTelemetry({ samples, index }) {
  const data = samples.slice(0, index+1)
  const current = samples[index]
  const duration = Math.max(1, samples.at(-1).elapsedMs)
  const series = metrics.slice(0, 2).map(metric => {
    const peak = samples.reduce((max, sample) => Math.max(max, sample[metric.key]), 1)
    return { ...metric, max: Math.ceil(peak / 4) * 4 }
  })
  return <>
    <div className="track-stats">
      {metrics.map(({ key, label, unit, color, icon }) => <div className="track-stat" key={key}>
        <div>
          <div className="track-label">
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={icon}/></svg>
            {label}
          </div>
          <strong>{current[key].toFixed(key === 'speed' ? 1 : 0)}</strong> <small>{unit}</small>
        </div>
        <div className="track-spark"><Line values={data.slice(-40).map(d => d[key])} color={color}/></div>
      </div>)}
    </div>
    <div className="track-history">
      <div className="track-legend">
        <strong>Diễn biến buổi tập</strong>
        {series.map(m => <span key={m.key} style={{ '--line': m.color }}>{m.label} ({m.unit})</span>)}
      </div>
      <div className="track-plot" role="img" aria-label={`Diễn biến nhịp tim và vận tốc đến ${clock(current.elapsedMs / 1000)}`}>
        {[0,1,2,3,4].map(i => <div className="track-gridline" key={i} style={{ bottom: i*25+'%' }}>
          <span style={{ color: metrics[0].color }}>{series[0].max * i / 4}</span>
          <span style={{ color: metrics[1].color }}>{series[1].max * i / 4}</span>
        </div>)}
        {series.map(m => <Line key={m.key} values={data.map(d => d[m.key])} limit={m.max} times={data} duration={duration} color={m.color}/>)}
        {[0,1,2,3,4].map(i => <span key={i} className="track-tick" style={{ left: i * 25 + '%' }}>{clock(duration * i / 4000)}</span>)}
      </div>
    </div>
  </>
}
