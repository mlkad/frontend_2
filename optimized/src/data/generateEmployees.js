const FIRST_NAMES = ['Aigerim', 'Dias', 'Malika', 'Arman', 'Dana', 'Timur', 'Aruzhan', 'Nursultan', 'Kamila', 'Yerlan', 'Sofia', 'Daniyar', 'Amina', 'Alikhan', 'Zarina', 'Marat', 'Laura', 'Ruslan', 'Asel', 'Bekzat', 'Elena', 'Omar', 'Nina', 'Samuel', 'Leila', 'Ivan', 'Mia', 'Adil', 'Sara', 'Olzhas']
const LAST_NAMES = ['Abenov', 'Bekova', 'Serikov', 'Nurlanova', 'Kassymov', 'Omarova', 'Zhunusov', 'Tulegenova', 'Akhmetov', 'Ibraimova', 'Petrov', 'Smirnova', 'Johnson', 'Garcia', 'Muller', 'Kim', 'Lee', 'Novak', 'Rossi', 'Silva']
export const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'Finance', 'HR', 'Support', 'Legal', 'Operations', 'Product', 'Design']
const POSITIONS = ['Intern', 'Junior', 'Middle', 'Senior', 'Lead', 'Manager', 'Director']
const CITIES = ['Almaty', 'Astana', 'Shymkent', 'Karaganda', 'Aktobe', 'Taraz', 'Pavlodar', 'Remote']
export const STATUSES = ['Active', 'On leave', 'Probation', 'Terminated']

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function generateEmployees(count = 10000, seed = 42) {
  const rand = mulberry32(seed)
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const employees = new Array(count)
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST_NAMES)
    const last = pick(LAST_NAMES)
    const positionIndex = Math.floor(rand() * POSITIONS.length)
    const year = 2010 + Math.floor(rand() * 16)
    const month = 1 + Math.floor(rand() * 12)
    const day = 1 + Math.floor(rand() * 28)
    const statusRoll = rand()
    employees[i] = {
      id: i + 1,
      name: `${first} ${last}`,
      email: `${first}.${last}${i + 1}@staffpulse.io`.toLowerCase(),
      department: pick(DEPARTMENTS),
      position: POSITIONS[positionIndex],
      city: pick(CITIES),
      salary: Math.round(250000 + positionIndex * 180000 + rand() * 400000),
      performance: Math.round((1 + rand() * 4) * 10) / 10,
      hireDate: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      status: statusRoll < 0.78 ? 'Active' : statusRoll < 0.86 ? 'On leave' : statusRoll < 0.95 ? 'Probation' : 'Terminated',
      projects: Math.floor(rand() * 12),
    }
  }
  return employees
}
