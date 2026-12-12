export default function StallSelect({ stalls, value, onChange, disabled, placeholder, allowAuto = false }) {
  return (
    <label>Ô chuồng
      <select name="stallId" required={!allowAuto} disabled={disabled || (!allowAuto && !stalls.length)}
        value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="" disabled={!allowAuto}>
          {placeholder || (allowAuto ? 'Để hệ thống tự chọn ô' : stalls.length ? 'Chọn ô chuồng' : 'Không có ô trống')}
        </option>
        {stalls.map((stall) => (
          <option key={stall.id} value={stall.id}>
            {[stall.code, stall.area.name, stall.area.quarantine && 'Cách ly',
              stall.status === 'RESERVED' && 'Giữ cho hồ sơ này', stall.groomName].filter(Boolean).join(' · ')}
          </option>
        ))}
      </select>
    </label>
  )
}
