import { useEffect, useState } from 'react'
import type { AnyLevel } from '../ai/client.ts'
import type { Level } from '../ai/engine.ts'
import type { EngineInfo, KataLevel } from '../engineProtocol.ts'
import { getConfig } from '../ogs/auth.ts'
import { Choice } from './SetupFields.tsx'

const BUILT_IN: { value: Level; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]
const HUMAN_STYLE: { value: KataLevel; label: string }[] = [
  { value: 'casual', label: 'Casual' },
  { value: 'club', label: 'Club' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'expert', label: 'Expert' },
]
const FULL: { value: KataLevel; label: string }[] = [{ value: 'katago', label: 'Full strength' }]

/** Whether the server has KataGo. Undefined until known, and null when it has none. */
export function useEngineCheck(): EngineInfo | undefined {
  const [engine, setEngine] = useState<EngineInfo>()
  useEffect(() => {
    let live = true
    // Without a server the built-in computer player still works.
    getConfig().then((c) => live && setEngine(c.engine), () => live && setEngine(null))
    return () => { live = false }
  }, [])
  return engine
}
export const useEngine = (): EngineInfo => useEngineCheck() ?? null

interface Props {
  engine: EngineInfo
  value: AnyLevel
  onChange: (level: AnyLevel) => void
}

export function LevelField({ engine, value, onChange }: Props) {
  return (
    <>
      <Choice legend={engine ? 'Built-in computer' : 'Computer level'} value={value} options={BUILT_IN} onChange={onChange} />
      {engine && (
        <Choice
          legend={engine.human ? 'KataGo: four human-style levels, or full strength' : 'KataGo'}
          value={value} options={engine.human ? [...HUMAN_STYLE, ...FULL] : FULL} onChange={onChange}
        />
      )}
    </>
  )
}
