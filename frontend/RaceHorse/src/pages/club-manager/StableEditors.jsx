import { listActiveGrooms, saveStableArea, saveStall } from '../../../client-api/stableManagementService.js'
import { Action, Field, Select, Text } from '../../features/operations/Controls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { QueryFeedback } from './ManagerPanels.jsx'
import '../../features/operations/operations.css'

export function StableAreaEditor({ token, area, disabled, onSaved }) {
  const label = area ? 'Sửa khu chuồng' : 'Thêm khu chuồng'

  function submit(fields) {
    return saveStableArea({
      token,
      id: area?.id,
      body: {
        name: fields.get('name').trim(),
        description: fields.get('description').trim() || null,
        quarantine: fields.has('quarantine'),
      },
    })
  }

  return <div className="ops op-inline">
    <Action label={label} confirm="Lưu khu chuồng"
      disabled={disabled} submit={submit} onSaved={onSaved}>
      <Field label="Tên khu chuồng" name="name" maxLength={100} defaultValue={area?.name ?? ''} />
      <Text label="Mô tả" name="description" maxLength={255} defaultValue={area?.description ?? ''} />
      <label className="op-check"><input type="checkbox" name="quarantine" defaultChecked={area?.quarantine ?? false} />Khu cách ly</label>
    </Action>
  </div>
}

function GroomSelect({ token, stall }) {
  const grooms = useApiQuery(listActiveGrooms, token)
  const options = (grooms.data ?? []).map(({ id, fullName }) => [id, fullName])
  if (stall?.groomId != null && !options.some(([id]) => id === stall.groomId)) {
    const name = stall.groomName || 'Groom hiện tại'
    options.unshift([stall.groomId, grooms.data ? `${name} (không có trong danh sách đang hoạt động)` : name])
  }

  return <>
    <Select label="Groom của ô chuồng" aria-label="Groom của ô chuồng" name="groomId" placeholder="Chưa phân công" required={false}
      options={options} defaultValue={stall?.groomId ?? ''} disabled={!grooms.data} />
    <QueryFeedback query={grooms} loadingLabel="Đang tải danh sách Groom…" />
  </>
}

export function StableStallEditor({ token, stall, areas, defaultAreaId, disabled, onSaved }) {
  const label = stall ? 'Sửa ô chuồng' : 'Thêm ô chuồng'
  const lockedArea = Boolean(stall?.horse) || ['OCCUPIED', 'RESERVED', 'UNAVAILABLE'].includes(stall?.status)

  function submit(fields) {
    const groomId = fields.get('groomId')
    return saveStall({
      token,
      id: stall?.id,
      body: {
        code: fields.get('code').trim(),
        areaId: lockedArea ? stall.area.id : Number(fields.get('areaId')),
        groomId: groomId == null ? stall?.groomId ?? null : Number(groomId) || null,
      },
    })
  }

  return <div className="ops op-inline">
    <Action label={label} title={stall ? `Sửa ô ${stall.code}` : label} confirm="Lưu ô chuồng"
      primary={!stall} disabled={disabled || !areas.length} submit={submit} onSaved={onSaved}>
      <Field label="Mã ô chuồng" name="code" maxLength={20} defaultValue={stall?.code ?? ''} />
      {lockedArea
        ? <Field label="Khu chuồng" value={stall.area.name} readOnly />
        : <Select label="Khu chuồng" aria-label="Khu chuồng" name="areaId" placeholder="Chọn khu chuồng"
          options={areas.map(({ id, name }) => [id, name])} defaultValue={stall?.area.id ?? defaultAreaId} />}
      <GroomSelect token={token} stall={stall} />
    </Action>
  </div>
}
