import test from 'node:test'
import assert from 'node:assert/strict'
import {isDag, computeTopicStates} from '../app/src/lib/graph.ts'

test('missing prerequisites stay locked unless completed elsewhere', () => {
  const topics = [{id:'b', prerequisites:['a']}]
  assert.equal(computeTopicStates(topics, new Set()).b.locked, true)
  assert.equal(computeTopicStates(topics, new Set(['a'])).b.ready, true)
})
test('reject duplicate identifiers and cycles', () => {
  const a = {id:'a', prerequisites:['b']}
  assert.equal(isDag([a, a]), false)
  assert.equal(isDag([a, {id:'b', prerequisites:['a']}]), false)
  assert.equal(isDag([a, {id:'b', prerequisites:[]}]), true)
})
