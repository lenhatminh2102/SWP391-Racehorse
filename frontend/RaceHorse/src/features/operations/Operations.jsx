import { useState } from 'react'
import Care, { Diets } from './Care.jsx'
import Races from './Races.jsx'
import Inventory from './Inventory.jsx'
import { Costs, Routine } from './Management.jsx'
import PackageFees from './Packages.jsx'
import GroomLeaves from '../groom/GroomLeaves.jsx'
import './operations.css'

const screens = {
  'diet-plans': ['Đề xuất khẩu phần', Diets],
  daily: ['Chăm sóc và dinh dưỡng', Care],
  care: ['Chăm sóc và dinh dưỡng', Care],
  races: ['Giải đua', Races],
  inventory: ['Kho vật tư', Inventory],
  finance: ['Chi phí theo ngựa', Costs],
  'package-fees': ['Phí gói và thanh toán', PackageFees],
  routine: ['Kế hoạch khám định kỳ', Routine],
  'groom-leaves': ['Groom nghỉ và trực thay', GroomLeaves],
}

export default function Operations({ page, ...props }) {
  const [title, Screen] = screens[page]
  const trainerCare = props.user?.role === 'HEAD_TRAINER' && page === 'care'
  const ownerPayments = props.user?.role === 'HORSE_OWNER' && page === 'package-fees'
  const ownerCosts = props.user?.role === 'HORSE_OWNER' && page === 'finance'
  const [notice, setNotice] = useState(null)
  function notify(message) {
    setNotice({ message })
  }
  return <section className={trainerCare ? 'ops trainer-care' : 'ops'}>
    <h1>{trainerCare ? 'Chăm sóc hằng ngày' : ownerPayments ? 'Thanh toán' : ownerCosts ? 'Khoản phải trả theo tháng' : title}</h1>
    {notice && <div role="status" className="op-success">{notice.message}
      <button type="button" onClick={() => setNotice(null)}>Đóng</button>
    </div>}
    <Screen {...props} notify={notify} />
  </section>
}
