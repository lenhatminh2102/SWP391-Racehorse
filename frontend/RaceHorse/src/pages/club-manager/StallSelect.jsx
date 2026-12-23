export default function StallSelect({ stalls, value, onChange, disabled, placeholder, label = 'Ô chuồng', allowAuto = false, unavailable = false }) {
  return (
    <label>{label}
      <select name="stallId" required={!allowAuto} disabled={disabled || (!allowAuto && !stalls.length)}
        value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled={!allowAuto}>
          {placeholder || (allowAuto ? 'Để hệ thống tự chọn ô' : stalls.length ? 'Chọn ô chuồng' : 'Không có ô trống')}
        </option>
        {unavailable && <option value={value} disabled>Ô đã chọn không còn trống. Vui lòng chọn lại.</option>}
        {stalls.map((stall) => (
          <option key={stall.id} value={stall.id}>
            {[stall.code, stall.area?.name ?? stall.areaName, stall.area?.quarantine && 'Cách ly',
              stall.status === 'RESERVED' && 'Giữ cho hồ sơ này', stall.groomName].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
    </label>
  )
}
