import { clock, simulationMetrics } from './trainingTimeline.js'
import { dateNumber } from './sessionFormat.js'

const speed = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export default function SimulationSummary({ points }) {
  const { metres, seconds, average, peak, finalHeart } = simulationMetrics(points)
  if ([metres, seconds, peak, finalHeart].every(value => value == null)) return null
  return <section className="training-distance simulation-summary" aria-label="Kết quả mô phỏng đã lưu">
    <h3>Kết quả mô phỏng đã lưu</h3>
    <dl className="training-readings">
      {metres != null && <div><dt>Cự ly</dt><dd>{dateNumber.format(Math.round(metres))} m</dd></div>}
      {seconds != null && <div><dt>Thời gian</dt><dd>{clock(seconds)}</dd></div>}
      {average != null && <div><dt>Vận tốc trung bình</dt><dd>{speed.format(average)} km/h</dd></div>}
      {peak != null && <div><dt>Nhịp tim cao nhất</dt><dd>{Math.round(peak)} bpm</dd></div>}
      {finalHeart != null && <div><dt>Nhịp tim cuối lượt</dt><dd>{Math.round(finalHeart)} bpm</dd></div>}
    </dl>
    <small>Chỉ dùng để tham khảo. Phiếu sinh hiệu dùng số đo thực tế sau tập.</small>
  </section>
}
