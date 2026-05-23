'use client'

import 'reactflow/dist/style.css'

import { CheckCircle2, Lock, PlayCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo } from 'react'
import ReactFlow, {
  Background,
  Controls,
  Edge,
  Handle,
  MarkerType,
  Node,
  NodeProps,
  Position,
  ReactFlowProvider,
} from 'reactflow'

import { cn } from '@/lib/cn'

export interface GraphTopic {
  id: string
  title: string
  summary?: string
  prerequisites: string[]
  estMinutes?: number
  locked: boolean
  ready: boolean
  completed: boolean
}

function TopicNode({ data }: NodeProps<GraphTopic & { trackId: string }>) {
  const router = useRouter()
  const { locked, ready, completed } = data
  return (
    <div
      className={cn(
        'w-[220px] rounded-xl border bg-white shadow-sm transition-colors text-left',
        completed && 'border-emerald-300 bg-emerald-50/50',
        ready && !completed && 'border-primary-300 bg-primary-50/40',
        locked && 'border-gray-200 bg-gray-50 opacity-80',
      )}
    >
      <Handle type="target" position={Position.Top} className="!bg-gray-400" />
      <button
        className="w-full px-3 py-2.5 text-left"
        onClick={() => router.push(`/topics/${data.id}`)}
      >
        <div className="flex items-center gap-1.5 mb-1">
          {completed ? (
            <span className="badge-success !py-0.5">
              <CheckCircle2 className="w-3 h-3" />
              пройдено
            </span>
          ) : ready ? (
            <span className="badge-primary !py-0.5">
              <PlayCircle className="w-3 h-3" />
              доступно
            </span>
          ) : (
            <span className="badge-neutral !py-0.5">
              <Lock className="w-3 h-3" />
              заблокировано
            </span>
          )}
          {data.estMinutes != null && (
            <span className="text-[11px] text-gray-500">{data.estMinutes} мин</span>
          )}
        </div>
        <div className="font-medium text-[13px] text-gray-900 leading-snug">{data.title}</div>
        {data.summary && (
          <div className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">{data.summary}</div>
        )}
      </button>
      <Handle type="source" position={Position.Bottom} className="!bg-gray-400" />
    </div>
  )
}

const nodeTypes = { topic: TopicNode }

interface Props {
  topics: GraphTopic[]
  trackId: string
}

export function TopicGraph({ topics, trackId }: Props) {
  const { nodes, edges } = useMemo(() => layout(topics, trackId), [topics, trackId])
  return (
    <div className="card-flat p-0 overflow-hidden" style={{ height: 540 }}>
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable={false}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} color="#e5e7eb" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  )
}

/**
 * Layered topological layout. Nodes at the same "depth" share a horizontal row.
 */
function layout(topics: GraphTopic[], trackId: string): { nodes: Node[]; edges: Edge[] } {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const depth = new Map<string, number>()
  function d(id: string): number {
    if (depth.has(id)) return depth.get(id)!
    const t = byId.get(id)
    if (!t) return 0
    if (!t.prerequisites || t.prerequisites.length === 0) {
      depth.set(id, 0)
      return 0
    }
    const max = Math.max(...t.prerequisites.map((p) => (byId.has(p) ? d(p) + 1 : 0)))
    depth.set(id, max)
    return max
  }
  topics.forEach((t) => d(t.id))
  const rows = new Map<number, string[]>()
  topics.forEach((t) => {
    const lvl = depth.get(t.id) ?? 0
    const arr = rows.get(lvl) ?? []
    arr.push(t.id)
    rows.set(lvl, arr)
  })
  const nodes: Node[] = []
  const colW = 260
  const rowH = 150
  const sortedLevels = [...rows.keys()].sort((a, b) => a - b)
  for (const lvl of sortedLevels) {
    const ids = rows.get(lvl) ?? []
    const total = ids.length
    ids.forEach((id, idx) => {
      const t = byId.get(id)!
      nodes.push({
        id,
        type: 'topic',
        position: { x: (idx - (total - 1) / 2) * colW, y: lvl * rowH },
        data: { ...t, trackId },
        draggable: false,
      })
    })
  }
  const edges: Edge[] = []
  topics.forEach((t) => {
    t.prerequisites.forEach((p) => {
      if (byId.has(p)) {
        edges.push({
          id: `${p}->${t.id}`,
          source: p,
          target: t.id,
          type: 'smoothstep',
          animated: !t.completed && !t.locked,
          style: { stroke: t.locked ? '#d1d5db' : '#9ca3af' },
          markerEnd: { type: MarkerType.ArrowClosed, color: t.locked ? '#d1d5db' : '#6b7280' },
        })
      }
    })
  })
  return { nodes, edges }
}
