// Coordinates follow the horse model. A shared location is displayed on either flank.
export const landmarks = {
  'Đầu': [-2.19, 2.95, .211],
  'Cổ': [-1.51, 2.73, .26],
  'Vai': [-1.06, 2.01, .48],
  'Ngực': [-1.407, 1.78, .25],
  'Lưng': [.05, 2.381, .19],
  'Bụng': [0, 1.56, .5],
  'Hông': [1.21, 2.03, .57],
  'Chân trước': [-1.12, 1.24, .35],
  'Chân sau': [1.18, 1.27, .38],
  'Chân trước bên trái': [-1.01, .91, .36],
  'Chân trước bên phải': [-1.27, .91, -.36],
  'Chân sau bên trái': [1.54, .81, .35],
  'Chân sau bên phải': [1.3, .81, -.35],
  'Móng': [-1.177, .106, .34],
  'Đuôi': [1.907, 1.3, .14],
}

const extraLabel = 'Vị trí chấn thương bổ sung: '
const routineLabel = 'Vị trí chấn thương: '

function splitLocations(text, label) {
  const line = text.slice(text.lastIndexOf('\n') + 1)
  const names = line.startsWith(label) ? line.slice(label.length).split(', ') : []
  if (!names.length || !names.every(name => Object.hasOwn(landmarks, name) || name === 'Khác')) {
    return { names: [], text }
  }
  return { names: [...new Set(names)], text: text.slice(0, -line.length).trimEnd() }
}

export function readInjuries(entry) {
  // Keep older records readable while migrating the original text suffixes on edit.
  const routine = entry.examType === 'ROUTINE'
  const { names, text } = splitLocations(routine ? entry.diagnosis ?? '' : entry.symptoms ?? '', routine ? routineLabel : extraLabel)
  const saved = entry.injuryLocations?.length ? entry.injuryLocations : [entry.injuryLocation].filter(Boolean)
  return {
    selected: [...new Set([...saved, ...names])],
    symptoms: routine ? entry.symptoms ?? '' : text,
    diagnosis: routine ? text : entry.diagnosis ?? '',
  }
}

export function injuryFields(selected, symptoms) {
  if (!selected.length) throw new Error('Chọn ít nhất một vị trí chấn thương.')
  return { injuryLocations: [...new Set(selected)], symptoms: symptoms?.trim() || null }
}
