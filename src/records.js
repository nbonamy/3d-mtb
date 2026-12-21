import { replay } from './ghost.js'

const board = 'copper-ridge-v4'
const $ = (selector) => document.querySelector(selector)
const dialog = $('#arcade')
const form = $('#submitRun')
const input = $('#initials')
const status = $('#boardStatus')
const list = $('#standings')
const saveStatus = $('#saveStatus')
let client,
  attempts = 0

function connect() {
  if (!client) {
    // A failed module import can be cached for the lifetime of the tab.
    const url = '/3d-games/api/client.js' + (attempts ? '?retry=' + attempts : '')
    client = import(/* @vite-ignore */ url)
      .then((module) => module.arcade('rift'))
      .catch((error) => {
        client = null
        attempts++
        throw error
      })
  }
  return client
}

function clock(ms) {
  return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0')
}

export function records(saveBest) {
  let metric = 'time',
    scope = 'all',
    run,
    rival,
    request = 0
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  if (local) $('#back').href = 'http://127.0.0.1:8787/3d-games/'

  function select(ghost) {
    rival = ghost
    const text = ghost ? 'Ghost  ·  ' + ghost.name + '  ' + clock(ghost.value) : ''
    $('#opponent').textContent = text
    $('#rival span').textContent = text
    $('#rival').hidden = !ghost
    $('#ghostGap').textContent = ''
  }
  $('#removeGhost').onclick = () => {
    select(null)
    refresh()
  }

  async function choose(score, button) {
    const id = ++request
    button.textContent = 'Loading…'
    status.textContent = ''
    try {
      const api = await connect()
      const { ghost } = await api.ghost(score.id)
      if (id !== request) return
      select({ name: score.name, id: score.id, value: score.value, at: replay(ghost, score.value) })
      dialog.close()
    } catch {
      if (id === request) status.textContent = 'Ghost unavailable. Try another run.'
    } finally {
      button.textContent = 'Race ghost'
    }
  }

  function row(score) {
    const item = document.createElement('li')
    if (score.mine) item.className = 'mine'
    const result = metric === 'time' ? clock(score.value) : score.value.toLocaleString() + ' pts'
    for (const text of [score.rank, score.name, result]) {
      const cell = document.createElement('span')
      cell.textContent = text
      item.append(cell)
    }
    if (metric === 'time' && score.hasGhost) {
      const button = document.createElement('button')
      button.disabled = rival?.id === score.id
      button.textContent = button.disabled ? 'Selected' : 'Race ghost'
      button.onclick = () => choose(score, button)
      item.append(button)
    }
    return item
  }

  function suggestName(api) {
    if (input.value || run?.edited || run?.name) return
    input.value = api.name
    if (document.activeElement === input) input.select()
  }

  async function refresh() {
    const id = ++request
    list.replaceChildren()
    $('#retry').hidden = true
    status.textContent = 'Loading records…'
    try {
      const api = await connect()
      if (id !== request) return
      suggestName(api)
      const { scores } = await api.list({ board, metric, scope, limit: scope === 'mine' ? 20 : 10 })
      if (id !== request) return
      list.replaceChildren(...scores.map(row))
      status.textContent = scores.length
        ? ''
        : scope === 'mine'
          ? 'No runs saved on this browser.'
          : 'No records yet.'
    } catch {
      if (id !== request) return
      status.textContent = 'Records unavailable. You can still ride offline.'
      $('#retry').hidden = false
    }
  }
  $('#retry').onclick = refresh
  for (const button of dialog.querySelectorAll('#filters button')) {
    button.onclick = () => {
      if (button.dataset.metric) metric = button.dataset.metric
      if (button.dataset.scope) scope = button.dataset.scope
      for (const sibling of button.parentElement.children)
        sibling.setAttribute('aria-pressed', String(sibling === button))
      refresh()
    }
  }

  function presentation(celebrate) {
    dialog.classList.toggle('celebrate', celebrate)
    dialog.setAttribute('aria-labelledby', celebrate ? 'winTitle' : 'boardTitle')
    $('#publish').textContent = run?.name ? 'Retry' : celebrate ? 'Save record' : 'Save run'
    dialog.scrollTop = 0
  }

  function show() {
    presentation(false)
    dialog.showModal()
    refresh()
  }
  $('#records').onclick = show
  $('#saveRun').onclick = () => {
    show()
    input.select()
  }
  function reset() {
    run = null
    form.hidden = $('#saveRun').hidden = true
    input.value = ''
    input.disabled = $('#publish').disabled = false
    $('#skip').textContent = 'Skip'
    saveStatus.textContent = ''
  }

  function discard() {
    if (!run || run.name) return
    reset()
    $('#record').textContent = 'Run discarded'
  }
  $('#closeBoard').onclick = () => dialog.close()
  $('#skip').onclick = () => {
    discard()
    dialog.close()
  }
  dialog.oncancel = () => {
    if (dialog.classList.contains('celebrate')) discard()
  }
  dialog.onclose = () => {
    request++
  }
  input.oninput = () => {
    run.edited = true
    input.value = input.value.replace(/[^a-z0-9]/gi, '').toUpperCase()
  }
  input.onclick = () => {
    if (!run.edited) input.select()
  }
  // A held pedal key can keep repeating after the finish takes focus.
  input.onkeydown = (event) => {
    if (event.repeat && event.key.length === 1) event.preventDefault()
  }

  form.onsubmit = async (e) => {
    e.preventDefault()
    const current = run
    if (!current || current.saving || !/^[A-Z0-9]{3}$/.test(input.value)) return
    if (!current.name) {
      current.name = input.value
      saveBest(current.name)
    }
    current.saving = true
    $('#skip').textContent = 'Close'
    input.disabled = $('#publish').disabled = true
    saveStatus.textContent = 'Saving…'
    try {
      const api = await connect()
      current.runId ??= crypto.randomUUID()
      const common = { board, runId: current.runId, name: current.name }
      const { splits, points, ghost } = current
      // Keep successful responses across retries if only one metric made it.
      current.timeResult ??= await api.save({
        ...common,
        metric: 'time',
        value: splits.at(-1),
        splits,
        ghost,
      })
      current.styleResult ??= await api.save({ ...common, metric: 'points', value: points })
      if (run !== current) return
      function rank(label, result) {
        if (result.rank) return label + ' #' + result.rank + ' all-time'
        if (result.personalRank) return label + ' #' + result.personalRank + ' on this browser'
        return label + ' outside your top 20'
      }
      saveStatus.textContent = rank('Time', current.timeResult) + '  ·  ' + rank('Style', current.styleResult)
      form.hidden = $('#saveRun').hidden = true
      if (dialog.open) {
        presentation(false)
        $('#closeBoard').focus()
        refresh()
      }
    } catch {
      if (run !== current) return
      $('#publish').disabled = false
      $('#publish').textContent = 'Retry'
      saveStatus.textContent = current.timeResult
        ? 'Time saved. Retry to save style.'
        : 'Could not confirm publication. Try again.'
    } finally {
      current.saving = false
    }
  }

  return {
    get open() {
      return dialog.open
    },
    get rival() {
      return rival
    },
    reset,
    finish(b, ghost, { time, style }) {
      if (b.time > 3600) return
      run = { splits: b.times.map((t) => Math.round(t * 1000)), points: b.style, ghost }
      form.hidden = $('#saveRun').hidden = false
      if (!time && !style) return
      $('#timeBest').hidden = !time
      $('#styleBest').hidden = !style
      $('#timeBest strong').textContent = clock(run.splits.at(-1))
      $('#styleBest strong').textContent = b.style.toLocaleString()
      presentation(true)
      dialog.showModal()
      input.focus({ preventScroll: true })
      // Prefill without sending the run or requesting a leaderboard session.
      const current = run
      connect()
        .then((api) => {
          if (run === current && dialog.open) suggestName(api)
        })
        .catch(() => {
          if (run === current && !current.name)
            saveStatus.textContent = 'Offline. Enter initials to save your best on this device.'
        })
    },
  }
}
