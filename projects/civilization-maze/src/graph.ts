import rawGraph from '../data/demo-graph.json'
import type { DemoGraph, DoorNode, GamePayload, PersonNode, SearchResult } from './types'

export const demoGraph = rawGraph as DemoGraph

const normalize = (value: string) => value.trim().replace(/[\s·•]/g, '').toLocaleLowerCase('zh-CN')

export function personById(id: string, graph: DemoGraph = demoGraph): PersonNode {
  const person = graph.people.find((item) => item.id === id)
  if (!person) throw new Error(`人物不存在：${id}`)
  return person
}

export function doorById(id: string, graph: DemoGraph = demoGraph): DoorNode {
  const door = graph.doors.find((item) => item.id === id)
  if (!door) throw new Error(`门不存在：${id}`)
  return door
}

export function findLocalPerson(value: string, graph: DemoGraph = demoGraph): PersonNode | undefined {
  const query = normalize(value)
  return graph.people.find((person) => [person.name, ...person.aliases].some((name) => normalize(name) === query))
}

export function searchLocalPeople(value: string, graph: DemoGraph = demoGraph): SearchResult[] {
  const query = normalize(value)
  return graph.people
    .filter((person) => !query || [person.name, ...person.aliases].some((name) => normalize(name).includes(query)))
    .slice(0, 8)
    .map((person) => ({
      id: person.id,
      name: person.name,
      years: person.years,
      uri: person.uri,
      source: 'cache',
    }))
}

export function doorsForPerson(personId: string, graph: DemoGraph = demoGraph): DoorNode[] {
  return graph.doors.filter((door) => door.connects.includes(personId))
}

export function exitsThroughDoor(doorId: string, fromPersonId: string, graph: DemoGraph = demoGraph): PersonNode[] {
  return doorById(doorId, graph).connects
    .filter((personId) => personId !== fromPersonId)
    .map((personId) => personById(personId, graph))
}

export function shortestPath(startId: string, targetId: string, graph: DemoGraph = demoGraph): string[] | null {
  if (startId === targetId) return [startId]

  const queue: Array<{ personId: string; path: string[] }> = [{ personId: startId, path: [startId] }]
  const visited = new Set([startId])

  while (queue.length) {
    const current = queue.shift()
    if (!current) break

    for (const door of doorsForPerson(current.personId, graph)) {
      for (const nextId of door.connects) {
        if (nextId === current.personId || visited.has(nextId)) continue
        const path = [...current.path, door.id, nextId]
        if (nextId === targetId) return path
        visited.add(nextId)
        queue.push({ personId: nextId, path })
      }
    }
  }

  return null
}

export function buildCachedGame(startValue: string, targetValue: string): GamePayload | null {
  const start = findLocalPerson(startValue)
  const target = findLocalPerson(targetValue)
  if (!start || !target) return null

  const path = shortestPath(start.id, target.id)
  if (!path) return null

  return {
    gameId: globalThis.crypto?.randomUUID?.() ?? `cache-${Date.now()}`,
    mode: 'verified-cache',
    start: start.id,
    target: target.id,
    shortestGraphSteps: Math.max(0, path.length - 1),
    maxGraphSteps: Math.max(demoGraph.maxGraphSteps, path.length - 1),
    path,
    generatedAt: new Date().toISOString(),
    graph: demoGraph,
  }
}

export function evidenceSparql(door: DoorNode, graph: DemoGraph = demoGraph): string {
  const people = door.connects.map((id) => `<${personById(id, graph).uri}>`).join(' ')
  return `SELECT ?person ?relation ?resource ?title ?creator\nWHERE {\n  VALUES ?person { ${people} }\n  VALUES ?resource { <${door.evidence.instanceUri}> }\n  GRAPH <http://mr.library.sh.cn/graph/person> {\n    ?person <http://www.library.sh.cn/ontology/creatorOf> ?resource .\n    BIND(<http://www.library.sh.cn/ontology/creatorOf> AS ?relation)\n  }\n  GRAPH <http://gj.library.sh.cn/graph/instance> {\n    ?resource <http://purl.org/dc/elements/1.1/title> ?title ;\n              <http://purl.org/dc/elements/1.1/creator> ?creator .\n  }\n}`
}

export function evidenceUrl(door: DoorNode, graph: DemoGraph = demoGraph): string {
  const url = new URL('https://data1.library.sh.cn/sparql/')
  url.searchParams.set('query', evidenceSparql(door, graph))
  url.searchParams.set('format', 'text/html')
  return url.toString()
}
