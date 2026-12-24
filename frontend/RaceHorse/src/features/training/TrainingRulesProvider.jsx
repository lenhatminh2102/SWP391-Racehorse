import { getTrainingRules } from '../../../client-api/trainingService.js'
import { useApiQuery } from '../../hooks/useApiQuery.js'
import { TrainingConfig } from './trainingConfig.js'
import { QueryFeedback } from './SessionFeedback.jsx'

export default function TrainingRulesProvider({ token, children }) {
  const query = useApiQuery(getTrainingRules, token)
  if (!query.data) return <QueryFeedback query={query} loadingText="Đang tải quy định huấn luyện…" />
  return <TrainingConfig value={query.data}>{children}</TrainingConfig>
}
