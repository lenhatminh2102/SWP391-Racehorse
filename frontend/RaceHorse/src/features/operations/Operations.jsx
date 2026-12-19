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
  const ownerPayments = props.user?.role === 'HORSE_OWNER' && (page === 'finance' || page === 'package-fees')
  const [notice, setNotice] = useState(null)
  function notify(message) {
    setNotice({ message })
  }
  return <section className="ops">
    <h1>{ownerPayments ? 'Thanh toán' : title}</h1>
    {ownerPayments && <nav className="op-tabs op-payment-tabs" aria-label="Nội dung thanh toán">
      <a href="/owner/package-fees" aria-current={page === 'package-fees' ? 'page' : undefined}>Phí gói</a>
      <a href="/owner/finance" aria-current={page === 'finance' ? 'page' : undefined}>Chi phí theo ngựa</a>
    </nav>}
    {notice && <div role="status" className="op-success">{notice.message}
      <button type="button" onClick={() => setNotice(null)}>Đóng</button>
    </div>}
    <Screen {...props} notify={notify} />
  </section>
}
