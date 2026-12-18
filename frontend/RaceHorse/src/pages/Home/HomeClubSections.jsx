import { horseBreeds, horseSexes } from '../../../api/horseService.js'
import { useEffect, useRef } from 'react'
import { hasPackagePrices } from '../../../api/packageCatalogUpdates.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import ServicePackageBadge from '../../components/ui/ServicePackageBadge.jsx'
import useServicePackageCatalog from '../../hooks/useServicePackageCatalog.js'
import HorsePortrait from '../horse-owner/HorsePortrait.jsx'
import './HomeClubSections.css'

const careServices = [
  {
    icon: 'clipboard',
    title: 'Chuồng trại và dinh dưỡng',
    description: 'Theo dõi khẩu phần từng bữa, công việc vệ sinh chuồng và nhật ký chăm sóc của từng ngựa.',
  },
  {
    icon: 'cross',
    title: 'Theo dõi sức khỏe',
    description: 'Lưu lịch khám, lịch tiêm phòng và báo cho bác sĩ thú y khi Groom phát hiện dấu hiệu bất thường.',
  },
  {
    icon: 'calendar',
    title: 'Huấn luyện theo giáo án',
    description: 'Theo dõi lịch tập theo ca, bài tập được phân công và đánh giá của huấn luyện viên sau buổi tập.',
  },
]

// The horse API requires authentication. Only these selected display fields are published on the homepage.
const featuredHorses = [
  {
    name: 'Ô truy', breed: 'STANDARDBRED', sex: 'MALE',
    photo: 'https://res.cloudinary.com/kkksh9mt/image/upload/v1797320828/rtms/horses/photos/g1vjbh3rczebkgwxtrz4.jpg',
  },
  {
    name: 'Mây Trắng', breed: 'THOROUGHBRED', sex: 'FEMALE',
    photo: 'https://images.pexels.com/photos/52500/horse-herd-fog-nature-52500.jpeg?auto=compress&w=800',
    source: 'https://www.pexels.com/photo/52500/', credit: 'Pexels',
  },
  {
    name: 'Gió Bấc', breed: 'THOROUGHBRED', sex: 'MALE',
    photo: 'https://upload.wikimedia.org/wikipedia/commons/d/de/Nokota_Horses_cropped.jpg',
    source: 'https://commons.wikimedia.org/wiki/File:Nokota_Horses_cropped.jpg',
    credit: 'François Marchal, cắt ảnh bởi Dana boomer',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
]

const formatPrice = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })
const packageIntroductions = {
  BASIC: { title: 'Chăm sóc và tập luyện đều đặn', text: 'Chuồng ở, chăm sóc hằng ngày và lịch tập cho ngựa.' },
  ADVANCED: { title: 'Theo sát từng buổi tập', text: 'Giáo án đa dạng hơn, kèm video và báo cáo tuần để bạn theo dõi tiến độ.' },
}
const pricingLoginPath = '/login?' + new URLSearchParams({ next: '/#bang-gia' })

function PricingPackageBadge({ code, label }) {
  if (code === 'ADVANCED') return <ServicePackageBadge code={code} label="Advanced" full />
  return <ServicePackageBadge code={code} label={label} />
}

function PackageBenefits({ benefits }) {
  if (!benefits.length) return null

  return <ul className="home-price-benefits">
    {benefits.map(benefit => <li key={benefit}><VetIcon name="check" /><span>{benefit}</span></li>)}
  </ul>
}

export default function HomeClubSections({ workspacePath, token }) {
  const catalog = useServicePackageCatalog(token, true, { guest: true })
  const pricingSection = useRef(null)
  useEffect(() => {
    if (window.location.hash === '#bang-gia') pricingSection.current?.scrollIntoView()
  }, [])
  const pricing = hasPackagePrices(catalog.data) ? catalog.data : null
  const displayedPackages = ['BASIC', 'ADVANCED']
    .map(code => pricing?.packages.find(plan => plan?.code === code))
    .filter(Boolean)
    .map(plan => ({ ...plan, features: Array.isArray(plan.features) ? plan.features : [] }))
  const [basic, advanced] = displayedPackages
  const sharedBenefits = basic?.features.filter(benefit => advanced?.features.includes(benefit)) ?? []
  return <>
    <section id="dich-vu-cham-soc" className="home-club-section home-club-care" aria-labelledby="home-care-title">
      <div className="wrap home-shell">
        <div className="home-club-heading">
          <h2 id="home-care-title">Dịch vụ chăm sóc</h2>
          <a className="home-club-link" href="#bang-gia">Xem bảng giá <VetIcon name="arrowRight" /></a>
        </div>
        <ul className="home-care-grid">
          {careServices.map(({ icon, title, description }) => <li key={title}>
            <VetIcon name={icon} />
            <h3>{title}</h3>
            <p>{description}</p>
          </li>)}
        </ul>
      </div>
    </section>

    <section ref={pricingSection} id="bang-gia" className="home-club-section home-club-pricing" aria-labelledby="home-pricing-title">
      <div className="wrap home-shell home-pricing-inner">
        <header className="home-pricing-heading">
          <h2 id="home-pricing-title">{token || pricing ? 'Bảng giá chăm sóc ngựa' : 'Chọn gói chăm sóc cho ngựa của bạn'}</h2>
          <p>{pricing ? 'Chi phí tính theo số ngày ngựa ở trung tâm và thanh toán theo tháng.'
            : catalog.loading ? 'Đang tải bảng giá…'
              : token ? 'Chưa tải được bảng giá.' : 'Từ chăm sóc hằng ngày đến huấn luyện theo giáo án, chọn gói phù hợp với nhịp tập của ngựa.'}</p>
        </header>
        {!token && !pricing && <ul className="home-price-list home-price-preview">
          {Object.entries(packageIntroductions).map(([code, { title, text }]) => <li key={code} data-package={code}>
            <h3><PricingPackageBadge code={code} /></h3>
            <strong>{title}</strong>
            <p>{text}</p>
          </li>)}
        </ul>}
        {displayedPackages.length > 0 && <ul className="home-price-list">
          {displayedPackages.map(({ code, label, monthlyFee, features }) => <li key={code} data-package={code}>
            <div className="home-price-card-header">
              <h3><PricingPackageBadge code={code} label={label} /></h3>
              <p className="home-price-amount"><strong>{formatPrice.format(Number(monthlyFee))}</strong> <span>/ ngựa / tháng</span></p>
            </div>
            <PackageBenefits benefits={features.filter(benefit => !sharedBenefits.includes(benefit))} />
          </li>)}
        </ul>}
        {sharedBenefits.length > 0 && <details className="home-price-shared">
          <summary>Quyền lợi chung của hai gói</summary>
          <PackageBenefits benefits={sharedBenefits} />
        </details>}
        {!token && <div className="home-price-actions">
          <a className="home-action" href={pricing ? '/register' : pricingLoginPath}>
            {pricing ? 'Đăng ký chủ ngựa' : 'Đăng nhập để xem giá'}
          </a>
          <a className="home-price-register" href={pricing ? pricingLoginPath : '/register'}>
            {pricing ? 'Đã có tài khoản? Đăng nhập' : 'Tạo tài khoản chủ ngựa'}
          </a>
        </div>}
        {token && !pricing && !catalog.loading &&
          <button className="home-action" type="button" onClick={catalog.reload}>Tải lại bảng giá</button>}
        {pricing && workspacePath && <a className="home-action" href={workspacePath}>Mở khu vực của tôi <VetIcon name="arrowRight" /></a>}
      </div>
    </section>

    <section id="ngua-trong-clb" className="home-club-section home-club-horses" aria-labelledby="home-horses-title">
      <div className="wrap home-shell">
        <div className="home-club-heading"><h2 id="home-horses-title">Ngựa trong CLB</h2></div>
        <ul className="home-horse-grid">
          {featuredHorses.map(({ name, breed, sex, photo, source, credit }) => <li key={name}>
            {source ? (
              <a href={source} title={credit} aria-label={`Nguồn ảnh ${name} · ${credit}`} target="_blank" rel="noreferrer">
                <HorsePortrait photo={photo} className="home-horse-photo" />
              </a>
            ) : <HorsePortrait photo={photo} name={name} className="home-horse-photo" />}
            <div className="home-horse-info">
              <h3>{name}</h3>
              <p>{horseBreeds[breed]} · {horseSexes[sex]}</p>
            </div>
          </li>)}
        </ul>
        <details className="home-horse-credits">
          <summary>Nguồn ảnh</summary>
          {featuredHorses.filter(({ license }) => license).map(({ name, source, credit, license }) => (
            <small key={name}><a href={source}>{credit}</a>{' · '}<a href={license}>CC BY-SA 3.0</a></small>
          ))}
        </details>
      </div>
    </section>
  </>
}
