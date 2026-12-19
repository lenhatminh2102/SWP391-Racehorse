import { createContext, useContext } from 'react'
import { defaultRules } from './trainingRules.js'

export const TrainingConfig = createContext(defaultRules)

export function useTrainingRules() {
  return useContext(TrainingConfig)
}
