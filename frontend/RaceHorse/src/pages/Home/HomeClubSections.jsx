import { horseBreeds, horseSexes } from '../../../api/horseService.js'
import { catalogPackages, servicePackages } from '../../../api/packageFields.js'
import { readOperations } from '../../../api/operationsService.js'
import { VetIcon } from '../../components/ui/VetControls.jsx'
import { useApiQuery } from '../../hooks/useApiQuery.js'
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

export default function HomeClubSections({ workspacePath, token }) {
  const catalog = useApiQuery(readOperations, token, { id: 'packages', enabled: Boolean(token) })
  const prices = catalogPackages(catalog.data)
  const hasLivePrices = Object.values(prices).every((plan) => Number(plan.monthlyFee) > 0 && Number.isFinite(plan.price))
  const displayedPackages = hasLivePrices ? prices : servicePackages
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

    <section id="bang-gia" className="home-club-section home-club-pricing" aria-labelledby="home-pricing-title">
      <div className="wrap home-shell home-pricing-inner">
        <div className="home-club-heading">
          <h2 id="home-pricing-title">Bảng giá</h2>
          <p>{hasLivePrices ? 'Chi phí tính theo số ngày ngựa ở trung tâm và thanh toán theo tháng.'
            : 'Mức phí tham khảo. Xem giá hiện hành trong mục Phí gói dịch vụ sau khi đăng nhập.'}</p>
          <a className="home-action" href={workspacePath || '/register'}>
            {workspacePath ? 'Mở khu vực của tôi' : 'Đăng ký chủ ngựa'}
          </a>
        </div>
        <ul className="home-price-list">
          {Object.entries(displayedPackages).map(([code, plan]) => <li key={code}>
            <h3>{plan.label}</h3>
            <p className="home-price-amount"><strong>{formatPrice.format(plan.price)}</strong> <span>/ ngựa / tháng</span></p>
            <p>{hasLivePrices && code === 'BASIC'
              ? `Ô chuồng, chăm sóc hằng ngày, huấn luyện Nhẹ hoặc Vừa tối đa ${plan.maxSessionsPerWeek} buổi mỗi tuần và đăng ký tối đa ${plan.maxRacesPerMonth} giải đua mỗi tháng.`
              : plan.summary}</p>
          </li>)}
        </ul>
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
