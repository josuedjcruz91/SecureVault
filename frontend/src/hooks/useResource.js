import { useEffect, useState } from 'react'
import { api } from '../services/api.js'

export function useResource(path) {
  const [state, setState] = useState({ path: null, loading: true })
  const [sequence, setSequence] = useState(0)
  useEffect(() => {
    if (!path) return
    let current = true
    api(path).then(
      (data) => { if (current) setState({ path, sequence, data, loading: false }) },
      (error) => { if (current) setState({ path, sequence, error, loading: false }) },
    )
    return () => { current = false }
  }, [path, sequence])
  return {
    ...(state.path === path && state.sequence === sequence ? state : { loading: Boolean(path) }),
    reload: () => setSequence((value) => value + 1),
  }
}
